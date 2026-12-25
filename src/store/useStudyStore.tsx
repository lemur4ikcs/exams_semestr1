import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  CALCULUS_DATA,
  GEOMETRY_DATA,
  PHYSICS_DATA,
  SUBJECT_MAP,
  TOTAL_TICKETS_COUNT,
} from '@/lib/datasets';
import type { SubjectId, ThemePreference } from '@/types/study';

// Legacy localStorage keys preserved 1-to-1 so existing student progress never resets
const LS_PHYSICS_LEARNED = 'physics_exam_1sem_all58_learned_v1';
const LS_PHYSICS_REPEAT = 'physics_exam_1sem_all58_repeat_v1';
const LS_PHYSICS_FORMULAS = 'physics_exam_1sem_all58_formula_v1';
const LS_PHYSICS_ACTIVE = 'physics_exam_1sem_all58_active_v1';
const LS_GEOMETRY = 'ag_b26_complete_74_v3';
const LS_GEOMETRY_FALLBACK = 'ag_b26_fixed_v2';
const LS_CALCULUS = 'matan_mifi_v1';

// App shell preferences
const LS_THEME = 'exam_prep_theme_v1';
const LS_FONT_SIZE = 'exam_prep_font_size_v1';
const LS_LAST_VISIT = 'exam_prep_last_visit_v1';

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
      selectedTicketId: sel >= 1 && sel <= CALCULUS_DATA.tickets.length ? sel : 1,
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

function parseHashRoute(fallbackActive: Record<SubjectId, number>): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw === 'home') {
    return { view: 'hub', ticketId: 1, mode: 'notes' };
  }
  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const maybeSubject = segs[0] as SubjectId;
  if (!(maybeSubject in SUBJECT_MAP)) {
    return { view: 'hub', ticketId: 1, mode: 'notes' };
  }
  const meta = SUBJECT_MAP[maybeSubject];
  const parsedTicket = segs[1] ? Number(segs[1]) : fallbackActive[maybeSubject];
  const ticketId =
    Number.isFinite(parsedTicket) && parsedTicket >= 1 && parsedTicket <= meta.total
      ? parsedTicket
      : fallbackActive[maybeSubject];
  const params = new URLSearchParams(queryPart ?? '');
  const reqMode = params.get('mode') ?? meta.defaultMode;
  const validMode = meta.modes.some((m) => m.value === reqMode) ? reqMode : meta.defaultMode;
  return { view: maybeSubject, ticketId, mode: validMode };
}

function writeHashRoute(route: RouteState): void {
  const nextHash =
    route.view === 'hub'
      ? '#/'
      : `#/${route.view}/${route.ticketId}${
          route.mode !== SUBJECT_MAP[route.view].defaultMode ? `?mode=${route.mode}` : ''
        }`;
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
  toggleCalculusStudied: (id: number, value?: boolean) => void;
  markCalculusCard: (cardId: string, status: 'known' | 'repeat' | 'clear') => void;
  markCalculusCloze: (clozeId: string, status: 'done' | 'repeat' | 'clear') => void;
  toggleCalculusProofSolved: (proofId: string, solved?: boolean) => void;
  resetCalculusProgress: () => void;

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

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children }: { children: ReactNode }) {
  const [physicsLearned, setPhysicsLearned] = useState<Record<number, boolean>>(() =>
    loadBoolMap(LS_PHYSICS_LEARNED),
  );
  const [physicsRepeat, setPhysicsRepeat] = useState<Record<number, boolean>>(() =>
    loadBoolMap(LS_PHYSICS_REPEAT),
  );
  const [physicsFormulasDone, setPhysicsFormulasDone] = useState<number[]>(() =>
    loadNumberList(LS_PHYSICS_FORMULAS),
  );
  const [physicsActive, setPhysicsActive] = useState<number>(loadPhysicsActive);

  const initialGeo = useMemo(loadGeometryStore, []);
  const [geometryStatuses, setGeometryStatuses] = useState<Record<number, GeometryStatus>>(
    initialGeo.statuses,
  );
  const [geometryActive, setGeometryActive] = useState<number>(initialGeo.activeId);

  const [calculus, setCalculus] = useState<CalculusProgress>(loadCalculusStore);
  const [lastVisit, setLastVisit] = useState<LastVisit>(loadLastVisit);

  const [themePref, setThemePrefState] = useState<ThemePreference>(() => {
    const raw = safeGet(LS_THEME);
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
  });
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [fontSize, setFontSizeState] = useState<number>(() => {
    const n = Number(safeGet(LS_FONT_SIZE));
    return Number.isFinite(n) && n >= 14 && n <= 22 ? n : 16.5;
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [lightboxSvg, setLightboxSvg] = useState<{ svgHtml: string; caption?: string } | null>(
    null,
  );

  const activeBySubject = useMemo(
    () => ({
      physics: physicsActive,
      'analytic-geometry': geometryActive,
      calculus: calculus.selectedTicketId,
    }),
    [physicsActive, geometryActive, calculus.selectedTicketId],
  );

  const [route, setRoute] = useState<RouteState>(() => parseHashRoute(activeBySubject));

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
    const color = resolvedTheme === 'dark' ? '#0b0d13' : '#f3f5fa';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', color);
    });
  }, [resolvedTheme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--reading-font-size', `${fontSize}px`);
  }, [fontSize]);

  // Listen to browser hashchange (back/forward buttons)
  useEffect(() => {
    const onHash = () => {
      const parsed = parseHashRoute(activeBySubject);
      setRoute((prev) =>
        prev.view === parsed.view && prev.ticketId === parsed.ticketId && prev.mode === parsed.mode
          ? prev
          : parsed,
      );
      if (parsed.view !== 'hub' && (parsed.mode === 'notes' || parsed.mode === 'theory')) {
        setSidebarOpen(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [activeBySubject]);

  // Persist Physics
  useEffect(() => {
    safeSet(LS_PHYSICS_LEARNED, JSON.stringify(physicsLearned));
  }, [physicsLearned]);

  useEffect(() => {
    safeSet(LS_PHYSICS_REPEAT, JSON.stringify(physicsRepeat));
  }, [physicsRepeat]);

  useEffect(() => {
    safeSet(LS_PHYSICS_FORMULAS, JSON.stringify(physicsFormulasDone));
  }, [physicsFormulasDone]);

  useEffect(() => {
    safeSet(LS_PHYSICS_ACTIVE, String(physicsActive));
  }, [physicsActive]);

  // Persist Geometry
  useEffect(() => {
    safeSet(
      LS_GEOMETRY,
      JSON.stringify({
        statuses: geometryStatuses,
        activeId: geometryActive,
        theme: resolvedTheme,
      }),
    );
  }, [geometryStatuses, geometryActive, resolvedTheme]);

  // Persist Calculus
  useEffect(() => {
    try {
      const existingRaw = safeGet(LS_CALCULUS);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      safeSet(
        LS_CALCULUS,
        JSON.stringify({
          ...(existing && typeof existing === 'object' ? existing : {}),
          ...calculus,
          theme: resolvedTheme,
        }),
      );
    } catch {
      safeSet(LS_CALCULUS, JSON.stringify({ ...calculus, theme: resolvedTheme }));
    }
  }, [calculus, resolvedTheme]);

  // Document title
  useEffect(() => {
    if (route.view === 'hub') {
      document.title = 'Экзамены, первый семестр';
    } else {
      const meta = SUBJECT_MAP[route.view];
      document.title = `${meta.title} · Билет ${route.ticketId} — Экзамены, первый семестр`;
    }
  }, [route]);

  const recordVisit = useCallback((subject: SubjectId, ticketId: number, mode: string) => {
    const next: LastVisit = { subject, ticketId, mode };
    setLastVisit(next);
    safeSet(LS_LAST_VISIT, JSON.stringify(next));
    if (subject === 'physics') setPhysicsActive(ticketId);
    else if (subject === 'analytic-geometry') setGeometryActive(ticketId);
    else setCalculus((prev) => ({ ...prev, selectedTicketId: ticketId }));
  }, []);

  const navigateHub = useCallback(() => {
    const next: RouteState = { view: 'hub', ticketId: 1, mode: 'notes' };
    setRoute(next);
    writeHashRoute(next);
  }, []);

  const navigateSubject = useCallback(
    (subject: SubjectId, ticketId?: number, mode?: string) => {
      const meta = SUBJECT_MAP[subject];
      const nextTicket = ticketId ?? activeBySubject[subject] ?? 1;
      const clampedTicket = Math.max(1, Math.min(meta.total, nextTicket));
      const nextMode =
        mode && meta.modes.some((m) => m.value === mode) ? mode : meta.defaultMode;
      const next: RouteState = { view: subject, ticketId: clampedTicket, mode: nextMode };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(subject, clampedTicket, nextMode);
      // Desktop TOC is always open by default when entering Theory
      if (nextMode === 'notes' || nextMode === 'theory') {
        setSidebarOpen(true);
      }
    },
    [activeBySubject, recordVisit],
  );

  const setMode = useCallback(
    (mode: string) => {
      if (route.view === 'hub') return;
      const meta = SUBJECT_MAP[route.view];
      if (!meta.modes.some((m) => m.value === mode)) return;
      const next: RouteState = { ...route, mode };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(route.view, route.ticketId, mode);
      if (mode === 'notes' || mode === 'theory') {
        setSidebarOpen(true);
      }
    },
    [route, recordVisit],
  );

  const selectTicket = useCallback(
    (ticketId: number) => {
      if (route.view === 'hub') return;
      const meta = SUBJECT_MAP[route.view];
      const clamped = Math.max(1, Math.min(meta.total, ticketId));
      const next: RouteState = { ...route, ticketId: clamped };
      setRoute(next);
      writeHashRoute(next);
      recordVisit(route.view, clamped, route.mode);
    },
    [route, recordVisit],
  );

  const setThemePref = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    safeSet(LS_THEME, pref);
  }, []);

  const setFontSize = useCallback((px: number) => {
    const clamped = Math.max(14, Math.min(22, Math.round(px * 2) / 2));
    setFontSizeState(clamped);
    safeSet(LS_FONT_SIZE, String(clamped));
  }, []);

  const togglePhysicsLearned = useCallback((id: number, value?: boolean) => {
    setPhysicsLearned((prev) => {
      const next = { ...prev };
      const shouldSet = value !== undefined ? value : !prev[id];
      if (shouldSet) next[id] = true;
      else delete next[id];
      return next;
    });
    if (value === true) {
      setPhysicsRepeat((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
  }, []);

  const togglePhysicsRepeat = useCallback((id: number, value?: boolean) => {
    setPhysicsRepeat((prev) => {
      const next = { ...prev };
      const shouldSet = value !== undefined ? value : !prev[id];
      if (shouldSet) next[id] = true;
      else delete next[id];
      return next;
    });
    if (value === true) {
      setPhysicsLearned((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
  }, []);

  const markPhysicsFormulaDone = useCallback((ticketId: number, done = true) => {
    setPhysicsFormulasDone((prev) => {
      const has = prev.includes(ticketId);
      if (done) return has ? prev : [...prev, ticketId];
      return prev.filter((x) => x !== ticketId);
    });
  }, []);

  const resetPhysicsProgress = useCallback(() => {
    setPhysicsLearned({});
    setPhysicsRepeat({});
    setPhysicsFormulasDone([]);
  }, []);

  const setGeometryStatus = useCallback((id: number, status: GeometryStatus | null) => {
    setGeometryStatuses((prev) => {
      const next = { ...prev };
      if (!status) delete next[id];
      else next[id] = status;
      return next;
    });
  }, []);

  const resetGeometryProgress = useCallback(() => {
    setGeometryStatuses({});
  }, []);

  const toggleCalculusStudied = useCallback((id: number, value?: boolean) => {
    setCalculus((prev) => {
      const has = prev.studiedTickets.includes(id);
      const shouldAdd = value !== undefined ? value : !has;
      const studiedTickets = shouldAdd
        ? has
          ? prev.studiedTickets
          : [...prev.studiedTickets, id]
        : prev.studiedTickets.filter((x) => x !== id);
      return { ...prev, studiedTickets };
    });
  }, []);

  const markCalculusCard = useCallback((cardId: string, status: 'known' | 'repeat' | 'clear') => {
    setCalculus((prev) => {
      const known = prev.knownCards.filter((id) => id !== cardId);
      const repeat = prev.repeatCards.filter((id) => id !== cardId);
      if (status === 'known') known.push(cardId);
      if (status === 'repeat') repeat.push(cardId);
      return { ...prev, knownCards: known, repeatCards: repeat };
    });
  }, []);

  const markCalculusCloze = useCallback((clozeId: string, status: 'done' | 'repeat' | 'clear') => {
    setCalculus((prev) => {
      const done = prev.completedCloze.filter((id) => id !== clozeId);
      const repeat = prev.repeatCloze.filter((id) => id !== clozeId);
      if (status === 'done') done.push(clozeId);
      if (status === 'repeat') repeat.push(clozeId);
      return { ...prev, completedCloze: done, repeatCloze: repeat };
    });
  }, []);

  const toggleCalculusProofSolved = useCallback((proofId: string, solved?: boolean) => {
    setCalculus((prev) => {
      const has = prev.solvedProofs.includes(proofId);
      const shouldAdd = solved !== undefined ? solved : !has;
      const solvedProofs = shouldAdd
        ? has
          ? prev.solvedProofs
          : [...prev.solvedProofs, proofId]
        : prev.solvedProofs.filter((id) => id !== proofId);
      return { ...prev, solvedProofs };
    });
  }, []);

  const resetCalculusProgress = useCallback(() => {
    setCalculus((prev) => ({
      ...prev,
      studiedTickets: [],
      knownCards: [],
      repeatCards: [],
      solvedProofs: [],
      completedCloze: [],
      repeatCloze: [],
    }));
  }, []);

  const subjectProgress = useMemo(() => {
    const pDone = Object.values(physicsLearned).filter(Boolean).length;
    const gDone = Object.values(geometryStatuses).filter((s) => s === 'learned').length;
    const cDone = calculus.studiedTickets.length;
    const pTot = PHYSICS_DATA.tickets.length;
    const gTot = GEOMETRY_DATA.questions.length;
    const cTot = CALCULUS_DATA.tickets.length;
    return {
      physics: { done: pDone, total: pTot, pct: Math.round((pDone / pTot) * 100) },
      'analytic-geometry': { done: gDone, total: gTot, pct: Math.round((gDone / gTot) * 100) },
      calculus: { done: cDone, total: cTot, pct: Math.round((cDone / cTot) * 100) },
    };
  }, [physicsLearned, geometryStatuses, calculus.studiedTickets]);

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

    // Calculus repeat cards & cloze grouped by ticket
    const calcTickets = new Map<number, Set<string>>();
    for (const cardId of calculus.repeatCards) {
      const card = CALCULUS_DATA.cardItems.find((c) => c.id === cardId);
      if (card) {
        if (!calcTickets.has(card.ticketId)) calcTickets.set(card.ticketId, new Set());
        calcTickets.get(card.ticketId)!.add('карточки');
      }
    }
    for (const clozeId of calculus.repeatCloze) {
      const cl = CALCULUS_DATA.clozeItems.find((c) => c.id === clozeId);
      if (cl) {
        if (!calcTickets.has(cl.ticketId)) calcTickets.set(cl.ticketId, new Set());
        calcTickets.get(cl.ticketId)!.add('пропуски');
      }
    }
    for (const [ticketId, sources] of calcTickets.entries()) {
      const t = CALCULUS_DATA.tickets.find((x) => x.id === ticketId);
      if (t) {
        list.push({
          key: `calc-${ticketId}`,
          subject: 'calculus',
          subjectShort: 'Матан',
          ticketId,
          title: t.title.replace(/^\d+\.\s*/, ''),
          reason: `Ошибки: ${Array.from(sources).join(', ')}`,
          targetMode: 'theory',
        });
      }
    }

    return list;
  }, [physicsRepeat, geometryStatuses, calculus.repeatCards, calculus.repeatCloze]);

  const openLightbox = useCallback((svgHtml: string, caption?: string) => {
    setLightboxSvg({ svgHtml, caption });
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxSvg(null);
  }, []);

  const value = useMemo<StudyContextValue>(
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
      toggleCalculusStudied,
      markCalculusCard,
      markCalculusCloze,
      toggleCalculusProofSolved,
      resetCalculusProgress,
      subjectProgress,
      totalDone,
      totalCount: TOTAL_TICKETS_COUNT,
      reviewItems,
      lightboxSvg,
      openLightbox,
      closeLightbox,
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
      toggleCalculusStudied,
      markCalculusCard,
      markCalculusCloze,
      toggleCalculusProofSolved,
      resetCalculusProgress,
      subjectProgress,
      totalDone,
      reviewItems,
      lightboxSvg,
      openLightbox,
      closeLightbox,
    ],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
