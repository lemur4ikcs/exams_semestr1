import officialQuestions from '@/data/calculus-exam-questions.json';
import { officialCalculusUrl, parseOfficialCalculus } from '@/lib/calculusOfficialRoute';
import { OFFICIAL_RATINGS_CHANGED, OFFICIAL_RATINGS_KEY, readOfficialRatings, writeOfficialRatings, type OfficialRating, type OfficialRatings } from '@/lib/calculusOfficialProgress';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Context,
} from 'react';
import {
  GEOMETRY_DATA,
  PHYSICS_DATA,
  SUBJECT_MAP,
  TOTAL_TICKETS_COUNT,
} from '@/lib/datasets';
import { examAuth, type ExamSession } from '@/lib/examAuth';
import {
  DEFAULT_SCHEDULE_PLAN,
  recordTicketLearnedToday,
  sanitizeDailyLog,
  sanitizeSchedulePlan,
  type DailyStudyLog,
  type StudySchedulePlan,
} from '@/lib/studySchedule';
import { createStudySync, type FieldValues, type SyncStatus } from '@/lib/studySync';
import { progressKeysFor, trainerKey, trainerResultsFrom, type CalculusIndex, type TrainerResult, type TrainerResults } from '@/lib/studyFields';
import type { SubjectId, ThemePreference } from '@/types/study';

declare const __CALCULUS_PROGRESS_INDEX__: CalculusIndex;
const calculusIndex = __CALCULUS_PROGRESS_INDEX__;

declare global {
  interface Window {
    trackExamPage?: (hash: string) => void;
  }
}

// Legacy localStorage keys preserved 1-to-1 so existing student progress never resets
const LS_PHYSICS_LEARNED = 'physics_exam_1sem_all58_learned_v1';
const LS_PHYSICS_REPEAT = 'physics_exam_1sem_all58_repeat_v1';
const LS_PHYSICS_FORMULAS = 'physics_exam_1sem_all58_formula_v1';
const LS_PHYSICS_ACTIVE = 'physics_exam_1sem_all58_active_v1';
const LS_GEOMETRY = 'ag_b26_complete_74_v3';
const LS_GEOMETRY_FALLBACK = 'ag_b26_fixed_v2';
const LS_CALCULUS = 'matan_mifi_v1';
const LS_CALCULUS_OFFICIAL_ACTIVE = 'exam_calculus_official95_active_v1';

// App shell preferences
const LS_THEME = 'exam_prep_theme_v1';
const LS_FONT_SIZE = 'exam_prep_font_size_v1';
const LS_LAST_VISIT = 'exam_prep_last_visit_v1';
const LS_SCHEDULE_PLAN = 'exam_prep_schedule_v1';
const LS_SCHEDULE_DAILY = 'exam_prep_daily_log_v1';

const LS_TRAINER_RESULTS = 'exam_prep_trainer_results_v1';

const guestKeys = new Set([
  LS_TRAINER_RESULTS,
  LS_PHYSICS_LEARNED, LS_PHYSICS_REPEAT, LS_PHYSICS_FORMULAS, LS_PHYSICS_ACTIVE,
  LS_GEOMETRY, LS_GEOMETRY_FALLBACK, LS_CALCULUS, OFFICIAL_RATINGS_KEY,
  LS_CALCULUS_OFFICIAL_ACTIVE, LS_THEME, LS_FONT_SIZE, LS_LAST_VISIT, LS_SCHEDULE_PLAN, LS_SCHEDULE_DAILY,
]);

export type GeometryStatus = 'learned' | 'repeat';

export interface CalculusProgress {
  studiedTickets: number[];
  knownCards: string[];
  repeatCards: string[];
  solvedProofs: string[];
  completedCloze: string[];
  repeatCloze: string[];
  selectedTicketId: number;
}

export interface ReviewItem {
  key: string;
  subject: SubjectId;
  subjectShort: string;
  ticketId: number;
  title: string;
  reason: string;
  targetMode: string;
}

export interface LastVisit {
  subject: SubjectId;
  ticketId: number;
  mode: string;
}

export interface RouteState {
  /** Separate namespace: never used as a progress/sync ticket ID. */
  officialQuestion?: number;
  officialRecall?: boolean;
  officialLegacySource?: number;
  view: 'hub' | SubjectId;
  ticketId: number;
  mode: string;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota / private mode
  }
}

function loadBoolMap(key: string): Record<number, boolean> {
  try {
    const raw = safeGet(key);
    const parsed = raw ? JSON.parse(raw) : {};
    const out: Record<number, boolean> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (v) out[Number(k)] = true;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function loadNumberList(key: string): number[] {
  try {
    const raw = safeGet(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

function loadPhysicsActive(): number {
  const n = Number(safeGet(LS_PHYSICS_ACTIVE));
  return n >= 1 && n <= PHYSICS_DATA.tickets.length ? n : 1;
}

function loadGeometryStore(): { statuses: Record<number, GeometryStatus>; activeId: number } {
  try {
    const raw = safeGet(LS_GEOMETRY) || safeGet(LS_GEOMETRY_FALLBACK);
    const parsed = raw ? JSON.parse(raw) : null;
    const statuses: Record<number, GeometryStatus> = {};
    if (parsed?.statuses && typeof parsed.statuses === 'object') {
      for (const [k, v] of Object.entries(parsed.statuses)) {
        if (v === 'learned' || v === 'repeat') statuses[Number(k)] = v;
      }
    }
    const activeId =
      typeof parsed?.activeId === 'number' &&
      parsed.activeId >= 1 &&
      parsed.activeId <= GEOMETRY_DATA.questions.length
        ? parsed.activeId
        : 1;
    return { statuses, activeId };
  } catch {
    return { statuses: {}, activeId: 1 };
  }
}

function loadCalculusStore(): CalculusProgress {
  const empty: CalculusProgress = {
    studiedTickets: [],
    knownCards: [],
    repeatCards: [],
    solvedProofs: [],
    completedCloze: [],
    repeatCloze: [],
    selectedTicketId: 1,
  };
  try {
    const raw = safeGet(LS_CALCULUS);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const sel = Number(parsed.selectedTicketId);
    return {
      studiedTickets: Array.isArray(parsed.studiedTickets) ? parsed.studiedTickets.map(Number) : [],
      knownCards: Array.isArray(parsed.knownCards) ? parsed.knownCards.map(String) : [],
      repeatCards: Array.isArray(parsed.repeatCards) ? parsed.repeatCards.map(String) : [],
      solvedProofs: Array.isArray(parsed.solvedProofs) ? parsed.solvedProofs.map(String) : [],
      completedCloze: Array.isArray(parsed.completedCloze) ? parsed.completedCloze.map(String) : [],
      repeatCloze: Array.isArray(parsed.repeatCloze) ? parsed.repeatCloze.map(String) : [],
      selectedTicketId: sel >= 1 && sel <= calculusIndex.tickets.length ? sel : 1,
    };
  } catch {
    return empty;
  }
}

function loadLastVisit(): LastVisit {
  try {
    const raw = safeGet(LS_LAST_VISIT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.subject in SUBJECT_MAP) {
        return {
          subject: parsed.subject,
          ticketId: Number(parsed.ticketId) || 1,
          mode: String(parsed.mode || SUBJECT_MAP[parsed.subject as SubjectId].defaultMode),
        };
      }
    }
  } catch {
    // fallback below
  }
  return { subject: 'physics', ticketId: loadPhysicsActive(), mode: 'notes' };
}

const progressKeys = progressKeysFor(calculusIndex);

function clampFontSize(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 14 && n <= 22 ? Math.round(n * 2) / 2 : 16.5;
}

function loadSiteSyncV2Seed(): FieldValues {
  const values: FieldValues = {};
  const official = readOfficialRatings();
  for (const {id} of officialQuestions) {
    const rating = official[id];
    if (rating === 'known' || rating === 'repeat') values[`calculus:official:${id}`] = rating;
  }
  const activeRaw = safeGet(LS_CALCULUS_OFFICIAL_ACTIVE);
  if (activeRaw !== null) {
    const n = Number(activeRaw);
    if (Number.isInteger(n) && n >= 1 && n <= officialQuestions.length) {
      values['active:calculus-official'] = n;
    }
  }
  const themeRaw = safeGet(LS_THEME);
  if (themeRaw === 'light' || themeRaw === 'dark' || themeRaw === 'system') {
    values['pref:theme'] = themeRaw;
  }
  const fontRaw = safeGet(LS_FONT_SIZE);
  if (fontRaw !== null) {
    const n = Number(fontRaw);
    if (Number.isFinite(n) && n >= 14 && n <= 22) {
      values['pref:font-size'] = Math.round(n * 2) / 2;
    }
  }
  return values;
}

function loadScheduleSeed(): FieldValues {
  const values: FieldValues = {};
  const planRaw = safeGet(LS_SCHEDULE_PLAN);
  if (planRaw) {
    try {
      values['schedule:plan'] = sanitizeSchedulePlan(JSON.parse(planRaw));
    } catch { /* ignore invalid local schedule */ }
  }
  const dailyRaw = safeGet(LS_SCHEDULE_DAILY);
  if (dailyRaw) {
    try {
      values['schedule:daily'] = sanitizeDailyLog(JSON.parse(dailyRaw));
    } catch { /* ignore invalid local daily log */ }
  }
  return values;
}

function loadTrainerResults(): TrainerResults {
  try {
    return trainerResultsFrom(JSON.parse(safeGet(LS_TRAINER_RESULTS) ?? '{}'));
  } catch { return {}; }
}

function loadGuestFields(): FieldValues {
  const values: FieldValues = loadTrainerResults();
  const learned = loadBoolMap(LS_PHYSICS_LEARNED);
  const repeat = loadBoolMap(LS_PHYSICS_REPEAT);
  const formulas = new Set(loadNumberList(LS_PHYSICS_FORMULAS));
  const geo = loadGeometryStore();
  const c = loadCalculusStore();
  for (const {id} of PHYSICS_DATA.tickets) {
    if (learned[id] || repeat[id]) values[`physics:ticket:${id}`] =
      learned[id] && repeat[id] ? 'both' : learned[id] ? 'learned' : 'repeat';
    if (formulas.has(id)) values[`physics:formula:${id}`] = true;
  }
  for (const {id} of GEOMETRY_DATA.questions) if (geo.statuses[id]) values[`geometry:ticket:${id}`] = geo.statuses[id];
  for (const {id} of calculusIndex.tickets) if (c.studiedTickets.includes(id)) values[`calculus:ticket:${id}`] = true;
  for (const {id} of calculusIndex.cardItems) {
    if (c.knownCards.includes(id)) values[`calculus:card:${id}`] = 'known';
    else if (c.repeatCards.includes(id)) values[`calculus:card:${id}`] = 'repeat';
  }
  for (const {id} of calculusIndex.clozeItems) {
    if (c.completedCloze.includes(id)) values[`calculus:cloze:${id}`] = 'done';
    else if (c.repeatCloze.includes(id)) values[`calculus:cloze:${id}`] = 'repeat';
  }
  for (const {id} of calculusIndex.proofItems) if (c.solvedProofs.includes(id)) values[`calculus:proof:${id}`] = true;
  Object.assign(values, loadSiteSyncV2Seed(), loadScheduleSeed());

  if (safeGet(LS_PHYSICS_ACTIVE)) values['active:physics'] = loadPhysicsActive();
  if (safeGet(LS_GEOMETRY) || safeGet(LS_GEOMETRY_FALLBACK)) values['active:analytic-geometry'] = geo.activeId;
  if (safeGet(LS_CALCULUS)) values['active:calculus'] = c.selectedTicketId;
  if (safeGet(LS_LAST_VISIT)) {
    const visit = loadLastVisit();
    const meta = Object.prototype.hasOwnProperty.call(SUBJECT_MAP, visit.subject) && SUBJECT_MAP[visit.subject];
    if (meta && Number.isInteger(visit.ticketId) && visit.ticketId >= 1 && visit.ticketId <= meta.total &&
        meta.modes.some(mode => mode.value === visit.mode)) values['visit:last'] = visit;
  }
  return values;
}

function readFields(fields: FieldValues) {
  function ticketFor(subject: SubjectId, n: unknown) {
    return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= SUBJECT_MAP[subject].total ? n : 1;
  }
  function legacyCalculusTicket(n: unknown) {
    return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= calculusIndex.tickets.length ? n : 1;
  }
  const physicsLearned: Record<number, boolean> = {};
  const physicsRepeat: Record<number, boolean> = {};
  const geometryStatuses: Record<number, GeometryStatus> = {};
  const officialRatings: OfficialRatings = {};
  for (const {id} of PHYSICS_DATA.tickets) {
    const v = fields[`physics:ticket:${id}`];
    if (v === 'learned' || v === 'both') physicsLearned[id] = true;
    if (v === 'repeat' || v === 'both') physicsRepeat[id] = true;
  }
  for (const {id} of GEOMETRY_DATA.questions) {
    const v = fields[`geometry:ticket:${id}`];
    if (v === 'learned' || v === 'repeat') geometryStatuses[id] = v;
  }
  for (const {id} of officialQuestions) {
    const v = fields[`calculus:official:${id}`];
    if (v === 'known' || v === 'repeat') officialRatings[id] = v;
  }
  const physicsActive = ticketFor('physics', fields['active:physics']);
  const geometryActive = ticketFor('analytic-geometry', fields['active:analytic-geometry']);
  const calculusOfficialActive = ticketFor('calculus', fields['active:calculus-official']);
  const rawTheme = fields['pref:theme'];
  const themePref: ThemePreference = rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system' ? rawTheme : 'system';
  const fontSize = clampFontSize(fields['pref:font-size']);
  const schedulePlan = fields['schedule:plan']
    ? sanitizeSchedulePlan(fields['schedule:plan'])
    : DEFAULT_SCHEDULE_PLAN;
  const dailyStudyLog = sanitizeDailyLog(fields['schedule:daily']);
  const raw = fields['visit:last'] as Partial<LastVisit> | undefined;
  const subject = raw?.subject && Object.prototype.hasOwnProperty.call(SUBJECT_MAP, raw.subject) ? raw.subject : 'physics';
  const meta = SUBJECT_MAP[subject];
  const lastVisit = {
    subject,
    ticketId: ticketFor(subject, raw?.ticketId ?? physicsActive),
    mode: meta.modes.some(m => m.value === raw?.mode) ? raw!.mode! : meta.defaultMode,
  };
  return {
    physicsLearned, physicsRepeat, geometryStatuses, officialRatings,
    physicsActive, geometryActive, calculusOfficialActive, themePref, fontSize,
    schedulePlan, dailyStudyLog, lastVisit,
    physicsFormulasDone: PHYSICS_DATA.tickets.filter(({id}) => fields[`physics:formula:${id}`] === true).map(({id}) => id),
    calculus: {
      selectedTicketId: legacyCalculusTicket(fields['active:calculus']),
      studiedTickets: calculusIndex.tickets.filter(({id}) => fields[`calculus:ticket:${id}`] === true).map(({id}) => id),
      knownCards: calculusIndex.cardItems.filter(({id}) => fields[`calculus:card:${id}`] === 'known').map(({id}) => id),
      repeatCards: calculusIndex.cardItems.filter(({id}) => fields[`calculus:card:${id}`] === 'repeat').map(({id}) => id),
      completedCloze: calculusIndex.clozeItems.filter(({id}) => fields[`calculus:cloze:${id}`] === 'done').map(({id}) => id),
      repeatCloze: calculusIndex.clozeItems.filter(({id}) => fields[`calculus:cloze:${id}`] === 'repeat').map(({id}) => id),
      solvedProofs: calculusIndex.proofItems.filter(({id}) => fields[`calculus:proof:${id}`] === true).map(({id}) => id),
    } satisfies CalculusProgress,
  };
}

function saveGuestFields(fields: FieldValues, changes: FieldValues) {
  const keys = Object.keys(changes);
  const hasPrefix = (prefix: string) => keys.some(key => key.startsWith(prefix));
  const has = (key: string) => Object.prototype.hasOwnProperty.call(changes, key);
  // Navigation is the common path: save just the route, not every subject or its marks.
  if (hasPrefix('result:')) safeSet(LS_TRAINER_RESULTS, JSON.stringify(trainerResultsFrom(fields)));
  if (has('active:physics')) safeSet(LS_PHYSICS_ACTIVE, String(fields['active:physics']));
  if (has('active:calculus-official')) safeSet(LS_CALCULUS_OFFICIAL_ACTIVE, String(fields['active:calculus-official']));
  if (has('pref:theme')) safeSet(LS_THEME, String(fields['pref:theme']));
  if (has('pref:font-size')) safeSet(LS_FONT_SIZE, String(fields['pref:font-size']));
  if (has('schedule:plan')) safeSet(LS_SCHEDULE_PLAN, JSON.stringify(fields['schedule:plan']));
  if (has('schedule:daily')) safeSet(LS_SCHEDULE_DAILY, JSON.stringify(fields['schedule:daily']));
  if (has('visit:last')) safeSet(LS_LAST_VISIT, JSON.stringify(fields['visit:last']));
  const merge = (key: string, value: object, fallback?: string) => {
    let old: object = {};
    try {
      const raw = JSON.parse(safeGet(key) ?? (fallback ? safeGet(fallback) : null) ?? '{}');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) old = raw;
    } catch { /* Invalid legacy extras can be ignored. */ }
    safeSet(key, JSON.stringify({ ...old, ...value }));
  };
  if (has('active:analytic-geometry')) merge(LS_GEOMETRY, { activeId: fields['active:analytic-geometry'] }, LS_GEOMETRY_FALLBACK);
  if (has('active:calculus')) merge(LS_CALCULUS, { selectedTicketId: fields['active:calculus'] });
  const physTicket = hasPrefix('physics:ticket:');
  const physFormula = hasPrefix('physics:formula:');
  const geometry = hasPrefix('geometry:');
  const calculusOfficial = hasPrefix('calculus:official:');
  const calculusLegacy = keys.some(key => key.startsWith('calculus:') && !key.startsWith('calculus:official:'));
  if (!physTicket && !physFormula && !geometry && !calculusOfficial && !calculusLegacy) return;
  const guest = readFields(fields);
  if (physTicket) {
    safeSet(LS_PHYSICS_LEARNED, JSON.stringify(guest.physicsLearned));
    safeSet(LS_PHYSICS_REPEAT, JSON.stringify(guest.physicsRepeat));
  }
  if (physFormula) safeSet(LS_PHYSICS_FORMULAS, JSON.stringify(guest.physicsFormulasDone));
  if (geometry) merge(LS_GEOMETRY, { statuses: guest.geometryStatuses, activeId: guest.geometryActive }, LS_GEOMETRY_FALLBACK);
  if (calculusOfficial) writeOfficialRatings(guest.officialRatings);
  if (calculusLegacy) merge(LS_CALCULUS, guest.calculus);
}

function parseHashRoute(fallbackActive: Record<SubjectId, number>): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw === 'home') {
    return { view: 'hub', ticketId: 1, mode: 'notes' };
  }
  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const maybeSubject = segs[0] as SubjectId;
  if (!Object.prototype.hasOwnProperty.call(SUBJECT_MAP, maybeSubject)) {
    return { view: 'hub', ticketId: 1, mode: 'notes' };
  }
  const meta = SUBJECT_MAP[maybeSubject];
  if (maybeSubject === 'calculus') {
    const official = parseOfficialCalculus(segs, queryPart ?? '', officialQuestions);
    const fallbackQuestion = !official.recall && official.legacySource === undefined && official.questionId === undefined
      ? fallbackActive.calculus
      : undefined;
    const officialQuestion = official.questionId ?? fallbackQuestion;
    const ticketId = officialQuestion && officialQuestion > 0 && officialQuestion <= meta.total
      ? officialQuestion : 1;
    return { view: 'calculus', ticketId, mode: official.notes ? 'gaps' : official.cheat ? 'cheat' : official.recall ? 'trainers' : 'theory', officialQuestion,
      officialRecall: official.recall, officialLegacySource: official.legacySource };
  }
  const parsedTicket = segs[1] ? Number(segs[1]) : fallbackActive[maybeSubject];
  const ticketId =
    Number.isInteger(parsedTicket) && parsedTicket >= 1 && parsedTicket <= meta.total
      ? parsedTicket
      : fallbackActive[maybeSubject];
  const params = new URLSearchParams(queryPart ?? '');
  const reqMode = params.get('mode') ?? meta.defaultMode;
  const validMode = meta.modes.some((m) => m.value === reqMode) ? reqMode : meta.defaultMode;
  return { view: maybeSubject, ticketId, mode: validMode };
}

function routeHash(route: RouteState): string {
  return route.view === 'hub'
      ? '#/'
      : route.view === 'calculus'
      ? officialCalculusUrl(route.officialQuestion, route.officialRecall, route.officialLegacySource, route.mode === 'gaps', route.mode === 'cheat')
      : `#/${route.view}/${route.ticketId}${
          route.mode !== SUBJECT_MAP[route.view].defaultMode ? `?mode=${route.mode}` : ''
        }`;
}

function writeHashRoute(route: RouteState): void {
  const nextHash = routeHash(route);
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  }
}

interface StudyContextValue {
  route: RouteState;
  navigateHub: () => void;
  navigateSubject: (subject: SubjectId, ticketId?: number, mode?: string) => void;
  setMode: (mode: string) => void;
  selectTicket: (ticketId: number) => void;
  lastVisit: LastVisit;
  syncStatus: SyncStatus;
  refreshSync: () => void;

  // Theme & Appearance
  themePref: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setThemePref: (pref: ThemePreference) => void;
  fontSize: number;
  setFontSize: (px: number) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;

  // Physics
  physicsLearned: Record<number, boolean>;
  physicsRepeat: Record<number, boolean>;
  physicsFormulasDone: number[];
  togglePhysicsLearned: (id: number, value?: boolean) => void;
  togglePhysicsRepeat: (id: number, value?: boolean) => void;
  markPhysicsFormulaDone: (ticketId: number, done?: boolean) => void;
  resetPhysicsProgress: () => void;

  // Geometry
  geometryStatuses: Record<number, GeometryStatus>;
  setGeometryStatus: (id: number, status: GeometryStatus | null) => void;
  resetGeometryProgress: () => void;

  // Calculus
  calculus: CalculusProgress;
  officialRatings: OfficialRatings;
  setOfficialRating: (id: number, rating: OfficialRating | null) => void;
  toggleCalculusStudied: (id: number, value?: boolean) => void;
  markCalculusCard: (cardId: string, status: 'known' | 'repeat' | 'clear') => void;
  markCalculusCloze: (clozeId: string, status: 'done' | 'repeat' | 'clear') => void;
  toggleCalculusProofSolved: (proofId: string, solved?: boolean) => void;
  resetCalculusProgress: () => boolean;

  trainerResults: TrainerResults;
  setTrainerResult: (subject: SubjectId, kind: string, id: string | number, result: TrainerResult | null) => void;

  // Schedule & Daily Reminder
  schedulePlan: StudySchedulePlan;
  dailyStudyLog: DailyStudyLog;
  setSchedulePlan: (plan: StudySchedulePlan) => void;

  // Aggregates & Review Queue
  subjectProgress: Record<SubjectId, { done: number; total: number; pct: number }>;
  totalDone: number;
  totalCount: number;
  reviewItems: ReviewItem[];

  // Lightbox for SVG diagrams
  lightboxSvg: { svgHtml: string; caption?: string } | null;
  openLightbox: (svgHtml: string, caption?: string) => void;
  closeLightbox: () => void;
}

type NavigationValue = Pick<StudyContextValue, 'route' | 'navigateHub' | 'navigateSubject' |
  'selectTicket' | 'setMode' | 'sidebarOpen' | 'setSidebarOpen'>;
type AppearanceValue = Pick<StudyContextValue, 'route' | 'themePref' | 'setThemePref' |
  'fontSize' | 'setFontSize' | 'resetPhysicsProgress' | 'resetGeometryProgress' | 'resetCalculusProgress'>;
type SyncValue = Pick<StudyContextValue, 'syncStatus' | 'refreshSync'> & {
  accountEmail: string | null;
  authResolved: boolean;
};
type LightboxActions = Pick<StudyContextValue, 'openLightbox' | 'closeLightbox'>;
type LightboxValue = LightboxActions & Pick<StudyContextValue, 'lightboxSvg'>;
type ProgressValue = Omit<StudyContextValue,
  'syncStatus' | 'refreshSync' | 'lightboxSvg' | 'openLightbox' | 'closeLightbox'>;
const StudyContext = createContext<ProgressValue | null>(null);
const NavigationContext = createContext<NavigationValue | null>(null);
const ChooseSubjectContext = createContext<Pick<StudyContextValue, 'navigateSubject'> | null>(null);
const AppearanceContext = createContext<AppearanceValue | null>(null);
const SyncContext = createContext<SyncValue | null>(null);
const LightboxContext = createContext<LightboxValue | null>(null);
const LightboxActionsContext = createContext<LightboxActions | null>(null);

// Resolve immediately to a ticket ID without scanning up to 309 records per review mark.


export function StudyProvider({ children }: { children: ReactNode }) {
  const [fields, setFields] = useState<FieldValues>(loadGuestFields);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authResolved, setAuthResolved] = useState<boolean>(() => !examAuth.studyScope());
  const currentFields = useRef(fields);
  const cloud = useRef<ReturnType<typeof createStudySync> | null>(null);
  const publish = useCallback((next: FieldValues) => {
    currentFields.current = next;
    setFields(next);
  }, []);
  const refreshSync = useCallback(() => cloud.current?.refresh(), []);
  const edit = useCallback((changes: FieldValues) => {
    const next = Object.fromEntries(Object.entries(changes).filter(([key, value]) =>
      // A clear is meaningful even if the cached cloud state is not here yet.
      value === null ? cloud.current || currentFields.current[key] != null
        : JSON.stringify(currentFields.current[key]) !== JSON.stringify(value),
    ));
    if (Object.keys(next).length === 0) return;
    if (cloud.current) {
      cloud.current.edit(next);
    } else {
      const merged = { ...currentFields.current, ...next };
      publish(merged);
      saveGuestFields(merged, next);
    }
  }, [publish]);

  useEffect(() => {
    const scope = examAuth.studyScope();
    if (!scope) {
      setAuthResolved(true);
      return;
    }
    let live = true;
    let activeUser: string | null = null;
    let handled = false;
    const claimKey = `${scope}:legacy-study-owner`;
    const applySession = (session: ExamSession | null) => {
      if (!live) return;
      handled = true;
      setAccountEmail(session?.user.email ?? null);
      setAuthResolved(true);
      const id = session?.user.id ?? null;
      if (id === activeUser) return;
      cloud.current?.stop();
      cloud.current = null;
      activeUser = id;
      if (!id) {
        publish(loadGuestFields());
        setSyncStatus('local');
        return;
      }
      const claim = safeGet(claimKey);
      let seed: FieldValues | undefined;
      if (claim === id || !claim) {
        // Claim only once per browser and only for this account; never restore removed marks.
        seed = loadGuestFields();
        if (!claim) safeSet(claimKey, id);
      }
      const sync = createStudySync({
        userId: id,
        scope,
        rpc: examAuth.syncStudy,
        onValues: publish,
        onStatus: setSyncStatus,
      });
      cloud.current = sync;
      sync.start(seed);
      if (claim === id || !claim) {
        sync.seedOnce('site-v2', loadSiteSyncV2Seed());
        sync.seedOnce('site-v3-schedule', loadScheduleSeed());
        sync.seedOnce('trainer-results', loadTrainerResults());
      }
    };
    const unsubscribe = examAuth.subscribe(applySession);
    void examAuth.getSession().then((session) => {
      if (!handled) applySession(session);
    }).catch(() => {
      if (live && !handled) setAuthResolved(true);
    });
    return () => {
      live = false;
      unsubscribe();
      cloud.current?.stop();
      cloud.current = null;
    };
  }, [publish]);

  const {
    physicsLearned,
    physicsRepeat,
    physicsFormulasDone,
    physicsActive,
    geometryStatuses,
    geometryActive,
    officialRatings,
    calculus,
    calculusOfficialActive,
    themePref,
    fontSize,
    schedulePlan,
    dailyStudyLog,
    lastVisit,
  } = useMemo(() => readFields(fields), [fields]);

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [lightboxSvg, setLightboxSvg] = useState<{ svgHtml: string; caption?: string } | null>(
    null,
  );

  const activeBySubject = useMemo(
    () => ({
      physics: physicsActive,
      'analytic-geometry': geometryActive,
      calculus: calculusOfficialActive,
    }),
    [physicsActive, geometryActive, calculusOfficialActive],
  );

  const [route, setRoute] = useState<RouteState>(() => parseHashRoute(activeBySubject));

  useEffect(() => {
    const refreshGuest = () => {
      if (!cloud.current) publish(loadGuestFields());
    };
    const fromOtherTab = (event: StorageEvent) => {
      if (event.key === null || guestKeys.has(event.key)) {
        refreshGuest();
      }
    };
    window.addEventListener(OFFICIAL_RATINGS_CHANGED, refreshGuest);
    window.addEventListener('storage', fromOtherTab);
    return () => {
      window.removeEventListener(OFFICIAL_RATINGS_CHANGED, refreshGuest);
      window.removeEventListener('storage', fromOtherTab);
    };
  }, [publish]);

  // Sync system dark media query
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    themePref === 'system' ? (systemDark ? 'dark' : 'light') : themePref;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    document.documentElement.dataset.theme = resolvedTheme;
    // Update theme-color meta tags dynamically so phone status bar matches theme
    const color = resolvedTheme === 'dark' ? '#08090d' : '#f3f5fa';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', color);
    });
  }, [resolvedTheme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--reading-font-size', `${fontSize}px`);
  }, [fontSize]);

  // Entering a reader starts with its TOC open. A ticket change (including
  // Back/Forward) inside that reader keeps the student's visibility choice.
  useEffect(() => {
    if (route.view !== 'hub' && (route.mode === 'notes' || route.mode === 'theory')) setSidebarOpen(true);
  }, [route.view, route.mode]);

  // Listen to browser hashchange (back/forward buttons)
  useEffect(() => {
    const onHash = () => {
      const parsed = parseHashRoute(activeBySubject);
      setLightboxSvg(null);
      // Back/Forward and direct links from the trainers also change the
      // current ticket. Exclude course lists without a selected question.
      if (parsed.view !== 'hub' && (parsed.view !== 'calculus' || parsed.officialQuestion !== undefined)) {
        const subject = parsed.view;
        edit({
          [subject === 'calculus' ? 'active:calculus-official' : `active:${subject}`]: parsed.ticketId,
          'visit:last': { subject, ticketId: parsed.ticketId, mode: parsed.mode },
        });
      }
      setRoute((prev) =>
        prev.view === parsed.view && prev.ticketId === parsed.ticketId && prev.mode === parsed.mode && prev.officialQuestion === parsed.officialQuestion && prev.officialRecall === parsed.officialRecall && prev.officialLegacySource === parsed.officialLegacySource
          ? prev
          : parsed,
      );
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [activeBySubject, edit]);

  useEffect(() => {
    if (route.view !== 'calculus' || /^#\/?calculus\/exam(?:[/?]|$)/.test(window.location.hash)) return;
    if (!/^#\/?calculus(?:[/?]|$)/.test(window.location.hash)) return;
    // Keep old bookmarks usable without inserting an extra Back step.
    window.history.replaceState(window.history.state, '', officialCalculusUrl(route.officialQuestion, route.officialRecall, route.officialLegacySource, route.mode === 'gaps', route.mode === 'cheat'));
  }, [route]);

  // Only report the normalized study route, never arbitrary URL parameters.
  useEffect(() => {
    if (route.view === 'hub') {
      document.title = 'Экзамены, первый семестр';
    } else if (route.view === 'calculus') {
      document.title = `Математический анализ · ${route.mode === 'gaps' ? 'Дополнения и пробелы' : route.mode === 'cheat' ? 'Шпаргалка' : route.mode === 'trainers' ? 'Тренажёр' : route.officialQuestion && route.officialQuestion > 0 ? 'Вопрос ' + route.officialQuestion : 'Вопросы экзамена'}`;
    } else {
      const meta = SUBJECT_MAP[route.view];
      document.title = `${meta.title} · Билет ${route.ticketId} — Экзамены, первый семестр`;
    }
    window.trackExamPage?.(routeHash(route));
  }, [route]);

  const recordVisit = useCallback((subject: SubjectId, ticketId: number, mode: string) => {
    edit({ ['active:' + subject]: ticketId, 'visit:last': { subject, ticketId, mode } });
  }, [edit]);

  const navigateHub = useCallback(() => {
    const next: RouteState = { view: 'hub', ticketId: 1, mode: 'notes' };
    setRoute(next);
    writeHashRoute(next);
  }, []);

  const navigateSubject = useCallback(
    (subject: SubjectId, ticketId?: number, mode?: string) => {
      if (subject === 'calculus') {
        const recall = mode === 'recall' || mode === 'trainers';
        const notes = mode === 'gaps';
        const cheat = mode === 'cheat';
        const nextMode = notes ? 'gaps' : cheat ? 'cheat' : recall ? 'trainers' : 'theory';
        const saved = currentFields.current['active:calculus-official'];
        const fallback = typeof saved === 'number' && Number.isInteger(saved) ? saved : 1;
        const clampedSaved = Math.max(1, Math.min(SUBJECT_MAP.calculus.total, fallback));
        const question =
          ticketId !== undefined
            ? Math.max(1, Math.min(SUBJECT_MAP.calculus.total, ticketId))
            : recall
              ? undefined
              : clampedSaved;
        const next: RouteState = {
          view: 'calculus',
          ticketId: question ?? clampedSaved,
          mode: nextMode,
          officialQuestion: question,
          officialRecall: recall,
        };
        setRoute(next);
        writeHashRoute(next);
        if (question !== undefined) {
          edit({
            'active:calculus-official': question,
            'visit:last': { subject: 'calculus', ticketId: question, mode: nextMode },
          });
        }
        return;
      }
      const meta = SUBJECT_MAP[subject];
      const saved = currentFields.current[`active:${subject}`];
      const nextTicket = ticketId ?? (typeof saved === 'number' && Number.isInteger(saved) ? saved : 1);
      const clampedTicket = Math.max(1, Math.min(meta.total, nextTicket));
      const nextMode =
        mode && meta.modes.some((m) => m.value === mode) ? mode : meta.defaultMode;
      const next: RouteState = { view: subject, ticketId: clampedTicket, mode: nextMode };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(subject, clampedTicket, nextMode);
    },
    [edit, recordVisit],
  );

  const setMode = useCallback(
    (mode: string) => {
      if (route.view === 'hub') return;
      if (route.view === 'calculus') {
        if (mode !== 'theory' && mode !== 'trainers' && mode !== 'cheat' && mode !== 'gaps') return;
        const recall = mode === 'trainers';
        const next = { ...route, mode, officialRecall: recall };
        setRoute(next);
        writeHashRoute(next);
        if (route.officialQuestion !== undefined) {
          edit({
            'active:calculus-official': route.officialQuestion,
            'visit:last': { subject: 'calculus', ticketId: route.officialQuestion, mode },
          });
        }
        return;
      }
      const meta = SUBJECT_MAP[route.view];
      if (!meta.modes.some((m) => m.value === mode)) return;
      const next: RouteState = { ...route, mode };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(route.view, route.ticketId, mode);
    },
    [route, edit, recordVisit],
  );

  const selectTicket = useCallback(
    (ticketId: number) => {
      if (route.view === 'hub') return;
      if (route.view === 'calculus') {
        const officialQuestion = Math.max(1, Math.min(SUBJECT_MAP.calculus.total, ticketId));
        const next = { ...route, ticketId: officialQuestion, officialQuestion, officialLegacySource: undefined };
        setRoute(next);
        writeHashRoute(next);
        edit({
          'active:calculus-official': officialQuestion,
          'visit:last': { subject: 'calculus', ticketId: officialQuestion, mode: route.mode },
        });
        return;
      }
      const meta = SUBJECT_MAP[route.view];
      const clamped = Math.max(1, Math.min(meta.total, ticketId));
      const next: RouteState = { ...route, ticketId: clamped };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(route.view, clamped, route.mode);
    },
    [route, edit, recordVisit],
  );

  const setThemePref = useCallback((pref: ThemePreference) => {
    edit({ 'pref:theme': pref });
  }, [edit]);

  const setFontSize = useCallback((px: number) => {
    const clamped = Math.max(14, Math.min(22, Math.round(px * 2) / 2));
    edit({ 'pref:font-size': clamped });
  }, [edit]);

  const withDailyLearned = useCallback((changes: FieldValues, subject: SubjectId, ticketId: number) => {
    const currentLog = sanitizeDailyLog(currentFields.current['schedule:daily']);
    const nextLog = recordTicketLearnedToday(currentLog, subject, ticketId);
    edit({ ...changes, 'schedule:daily': nextLog });
  }, [edit]);

  const setSchedulePlan = useCallback((plan: StudySchedulePlan) => {
    edit({ 'schedule:plan': sanitizeSchedulePlan(plan) });
  }, [edit]);

  const togglePhysicsLearned = useCallback((id: number, value?: boolean) => {
    const key = `physics:ticket:${id}`;
    const v = currentFields.current[key];
    const wasLearned = v === 'learned' || v === 'both';
    const set = value === undefined ? !wasLearned : value;
    const remaining = v === 'repeat' || v === 'both' ? 'repeat' : null;
    const changes: FieldValues = { [key]: set ? 'learned' : remaining };
    if (set && !wasLearned) withDailyLearned(changes, 'physics', id);
    else edit(changes);
  }, [edit, withDailyLearned]);

  const togglePhysicsRepeat = useCallback((id: number, value?: boolean) => {
    const key = `physics:ticket:${id}`;
    const v = currentFields.current[key];
    const set = value === undefined ? v !== 'repeat' && v !== 'both' : value;
    const remaining = v === 'learned' || v === 'both' ? 'learned' : null;
    edit({ [key]: set ? 'repeat' : remaining });
  }, [edit]);

  const markPhysicsFormulaDone = useCallback((ticketId: number, done = true) => {
    edit({ [`physics:formula:${ticketId}`]: done ? true : null });
  }, [edit]);

  const trainerResults = useMemo(() => trainerResultsFrom(fields), [fields]);
  const setTrainerResult = useCallback<StudyContextValue['setTrainerResult']>((subject, kind, id, result) => {
    edit({ [trainerKey(subject, kind, id)]: result });
  }, [edit]);

  const reset = useCallback((subject: SubjectId) => {
    const results = Object.keys(currentFields.current).filter(k => k.startsWith(`result:${subject}:`));
    const keys = subject === 'calculus' ? progressKeys.calculusOfficial : progressKeys[subject];
    edit(Object.fromEntries([...keys, ...results].map(key => [key, null])));
  }, [edit]);
  const resetPhysicsProgress = useCallback(() => reset('physics'), [reset]);
  const resetGeometryProgress = useCallback(() => reset('analytic-geometry'), [reset]);
  const setOfficialRating = useCallback((id: number, rating: OfficialRating | null) => {
    if (!Number.isInteger(id) || id < 1 || id > officialQuestions.length) return;
    const key = `calculus:official:${id}`;
    const wasKnown = currentFields.current[key] === 'known';
    const changes: FieldValues = { [key]: rating };
    if (rating === 'known' && !wasKnown) withDailyLearned(changes, 'calculus', id);
    else edit(changes);
  }, [edit, withDailyLearned]);
  const resetCalculusProgress = useCallback(() => {
    reset('calculus');
    return true;
  }, [reset]);

  const setGeometryStatus = useCallback((id: number, status: GeometryStatus | null) => {
    const key = `geometry:ticket:${id}`;
    const wasLearned = currentFields.current[key] === 'learned';
    const changes: FieldValues = { [key]: status };
    if (status === 'learned' && !wasLearned) withDailyLearned(changes, 'analytic-geometry', id);
    else edit(changes);
  }, [edit, withDailyLearned]);

  const toggleCalculusStudied = useCallback((id: number, value?: boolean) => {
    const key = `calculus:ticket:${id}`;
    edit({ [key]: (value ?? currentFields.current[key] !== true) ? true : null });
  }, [edit]);

  const markCalculusCard = useCallback((cardId: string, status: 'known' | 'repeat' | 'clear') => {
    edit({ [`calculus:card:${cardId}`]: status === 'clear' ? null : status });
  }, [edit]);

  const markCalculusCloze = useCallback((clozeId: string, status: 'done' | 'repeat' | 'clear') => {
    edit({ [`calculus:cloze:${clozeId}`]: status === 'clear' ? null : status });
  }, [edit]);

  const toggleCalculusProofSolved = useCallback((proofId: string, solved?: boolean) => {
    const key = `calculus:proof:${proofId}`;
    edit({ [key]: (solved ?? currentFields.current[key] !== true) ? true : null });
  }, [edit]);

  const subjectProgress = useMemo(() => {
    const pDone = Object.values(physicsLearned).filter(Boolean).length;
    const gDone = Object.values(geometryStatuses).filter((s) => s === 'learned').length;
    const cDone = officialQuestions.filter(q => officialRatings[q.id] === 'known').length;
    const pTot = PHYSICS_DATA.tickets.length;
    const gTot = GEOMETRY_DATA.questions.length;
    const cTot = officialQuestions.length;
    return {
      physics: { done: pDone, total: pTot, pct: Math.round((pDone / pTot) * 100) },
      'analytic-geometry': { done: gDone, total: gTot, pct: Math.round((gDone / gTot) * 100) },
      calculus: { done: cDone, total: cTot, pct: Math.round((cDone / cTot) * 100) },
    };
  }, [physicsLearned, geometryStatuses, officialRatings]);

  const totalDone =
    subjectProgress.physics.done +
    subjectProgress['analytic-geometry'].done +
    subjectProgress.calculus.done;

  // Unified "Требует повторения" queue across all 3 subjects
  const reviewItems = useMemo<ReviewItem[]>(() => {
    const list: ReviewItem[] = [];

    // Physics repeat tickets
    for (const t of PHYSICS_DATA.tickets) {
      if (physicsRepeat[t.id]) {
        list.push({
          key: `phys-${t.id}`,
          subject: 'physics',
          subjectShort: 'Физика',
          ticketId: t.id,
          title: t.title,
          reason: 'Отмечено на повторение',
          targetMode: 'notes',
        });
      }
    }

    // Geometry repeat questions
    for (const q of GEOMETRY_DATA.questions) {
      if (geometryStatuses[q.id] === 'repeat') {
        list.push({
          key: `geo-${q.id}`,
          subject: 'analytic-geometry',
          subjectShort: 'Ангем',
          ticketId: q.id,
          title: q.title,
          reason: 'Требует повторения',
          targetMode: 'theory',
        });
      }
    }

    for (const q of officialQuestions) {
      if (officialRatings[q.id] === 'repeat') {
        list.push({
          key: `calc-exam-${q.id}`, subject: 'calculus', subjectShort: 'Матан',
          ticketId: q.id, title: q.title, reason: 'Отмечено на повторение', targetMode: 'recall',
        });
      }
    }

    return list;
  }, [physicsRepeat, geometryStatuses, officialRatings]);

  const openLightbox = useCallback((svgHtml: string, caption?: string) => {
    setLightboxSvg({ svgHtml, caption });
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxSvg(null);
  }, []);

  const value = useMemo<ProgressValue>(
    () => ({
      route,
      navigateHub,
      navigateSubject,
      setMode,
      selectTicket,
      lastVisit,
      themePref,
      resolvedTheme,
      setThemePref,
      fontSize,
      setFontSize,
      sidebarOpen,
      setSidebarOpen,
      physicsLearned,
      physicsRepeat,
      physicsFormulasDone,
      togglePhysicsLearned,
      togglePhysicsRepeat,
      markPhysicsFormulaDone,
      resetPhysicsProgress,
      geometryStatuses,
      setGeometryStatus,
      resetGeometryProgress,
      calculus,
      officialRatings,
      setOfficialRating,
      toggleCalculusStudied,
      markCalculusCard,
      markCalculusCloze,
      toggleCalculusProofSolved,
      resetCalculusProgress,
      trainerResults,
      setTrainerResult,
      schedulePlan,
      dailyStudyLog,
      setSchedulePlan,
      subjectProgress,
      totalDone,
      totalCount: TOTAL_TICKETS_COUNT,
      reviewItems,
    }),
    [
      route,
      navigateHub,
      navigateSubject,
      setMode,
      selectTicket,
      lastVisit,
      themePref,
      resolvedTheme,
      setThemePref,
      fontSize,
      setFontSize,
      sidebarOpen,
      physicsLearned,
      physicsRepeat,
      physicsFormulasDone,
      togglePhysicsLearned,
      togglePhysicsRepeat,
      markPhysicsFormulaDone,
      resetPhysicsProgress,
      geometryStatuses,
      setGeometryStatus,
      resetGeometryProgress,
      calculus,
      officialRatings,
      setOfficialRating,
      toggleCalculusStudied,
      markCalculusCard,
      markCalculusCloze,
      toggleCalculusProofSolved,
      resetCalculusProgress,
      trainerResults,
      setTrainerResult,
      schedulePlan,
      dailyStudyLog,
      setSchedulePlan,
      subjectProgress,
      totalDone,
      reviewItems,
    ],
  );

  // Keep status polling, a diagram lightbox and progress edits from invalidating the
  // navigation/glass tree. Math blocks only need a stable open-lightbox action.
  const navigation = useMemo<NavigationValue>(() => ({
    route, navigateHub, navigateSubject, selectTicket, setMode, sidebarOpen, setSidebarOpen,
  }), [route, navigateHub, navigateSubject, selectTicket, setMode, sidebarOpen]);
  const chooseSubject = useMemo(() => ({ navigateSubject }), [navigateSubject]);
  const appearance = useMemo<AppearanceValue>(() => ({
    route, themePref, setThemePref, fontSize, setFontSize,
    resetPhysicsProgress, resetGeometryProgress, resetCalculusProgress,
  }), [route, themePref, setThemePref, fontSize, setFontSize,
    resetPhysicsProgress, resetGeometryProgress, resetCalculusProgress]);
  const sync = useMemo(
    () => ({ syncStatus, refreshSync, accountEmail, authResolved }),
    [syncStatus, refreshSync, accountEmail, authResolved],
  );
  const lightboxActions = useMemo(() => ({ openLightbox, closeLightbox }), [openLightbox, closeLightbox]);
  const lightbox = useMemo(() => ({ ...lightboxActions, lightboxSvg }), [lightboxActions, lightboxSvg]);

  return (
    <StudyContext.Provider value={value}>
      <NavigationContext.Provider value={navigation}>
        <ChooseSubjectContext.Provider value={chooseSubject}>
          <AppearanceContext.Provider value={appearance}>
            <SyncContext.Provider value={sync}>
              <LightboxActionsContext.Provider value={lightboxActions}>
                <LightboxContext.Provider value={lightbox}>{children}</LightboxContext.Provider>
              </LightboxActionsContext.Provider>
            </SyncContext.Provider>
          </AppearanceContext.Provider>
        </ChooseSubjectContext.Provider>
      </NavigationContext.Provider>
    </StudyContext.Provider>
  );
}

function useStudyContext<T>(context: Context<T | null>): T {
  const value = useContext(context);
  if (!value) throw new Error('useStudy must be used within StudyProvider');
  return value;
}

export const useStudy = () => useStudyContext(StudyContext);
export const useStudyNavigation = () => useStudyContext(NavigationContext);
export const useChooseStudySubject = () => useStudyContext(ChooseSubjectContext);
export const useStudyAppearance = () => useStudyContext(AppearanceContext);
export const useStudySyncStatus = () => useStudyContext(SyncContext);
export const useStudyLightbox = () => useStudyContext(LightboxContext);
export const useStudyLightboxActions = () => useStudyContext(LightboxActionsContext);
