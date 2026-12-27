import type { SubjectId } from '../types/study.ts';

export interface SubjectPlan {
  examDate: string;
  dailyGoal: number;
}

export interface StudySchedulePlan {
  enabled: boolean;
  subjects: Record<SubjectId, SubjectPlan>;
}

export interface DailyStudyLog {
  date: string;
  done: Record<SubjectId, number[]>;
}

export interface SubjectTodaySummary {
  goal: number;
  done: number;
  daysLeft: number | null;
  examDate: string;
}

export interface TodayScheduleSummary {
  totalGoal: number;
  totalDone: number;
  remainingToday: number;
  completed: boolean;
  bySubject: Record<SubjectId, SubjectTodaySummary>;
}

const SUBJECT_IDS: readonly SubjectId[] = ['physics', 'analytic-geometry', 'calculus'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_SCHEDULE_PLAN: StudySchedulePlan = {
  enabled: false,
  subjects: {
    physics: { examDate: '', dailyGoal: 0 },
    'analytic-geometry': { examDate: '', dailyGoal: 0 },
    calculus: { examDate: '', dailyGoal: 0 },
  },
};

export function localDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyDailyLog(today: string = localDateKey()): DailyStudyLog {
  return {
    date: today,
    done: {
      physics: [],
      'analytic-geometry': [],
      calculus: [],
    },
  };
}

function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function clampDailyGoal(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(30, Math.round(n)));
}

export function sanitizeSchedulePlan(raw: unknown): StudySchedulePlan {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as { enabled?: unknown; subjects?: Record<string, unknown> })
    : {};
  const subjectsRaw = input.subjects && typeof input.subjects === 'object' && !Array.isArray(input.subjects)
    ? input.subjects
    : {};
  const subjects = {} as Record<SubjectId, SubjectPlan>;
  for (const id of SUBJECT_IDS) {
    const entry = subjectsRaw[id] && typeof subjectsRaw[id] === 'object' && !Array.isArray(subjectsRaw[id])
      ? (subjectsRaw[id] as { examDate?: unknown; dailyGoal?: unknown })
      : {};
    subjects[id] = {
      examDate: isValidDateKey(entry.examDate) ? entry.examDate : '',
      dailyGoal: clampDailyGoal(entry.dailyGoal),
    };
  }
  return {
    enabled: Boolean(input.enabled),
    subjects,
  };
}

export function sanitizeDailyLog(raw: unknown, today: string = localDateKey()): DailyStudyLog {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as { date?: unknown; done?: Record<string, unknown> })
    : {};
  if (input.date !== today) {
    return createEmptyDailyLog(today);
  }
  const doneRaw = input.done && typeof input.done === 'object' && !Array.isArray(input.done)
    ? input.done
    : {};
  const done = {} as Record<SubjectId, number[]>;
  for (const id of SUBJECT_IDS) {
    const list = doneRaw[id];
    if (Array.isArray(list)) {
      done[id] = [...new Set(list.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999999))].sort(
        (a, b) => a - b,
      );
    } else {
      done[id] = [];
    }
  }
  return { date: today, done };
}

export function daysUntilExam(examDate: string, today: string = localDateKey()): number | null {
  if (!isValidDateKey(examDate) || !isValidDateKey(today)) return null;
  const [ey, em, ed] = examDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const msPerDay = 86_400_000;
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / msPerDay);
}

export function computeAutoDailyGoal(
  remainingTickets: number,
  examDate: string,
  today: string = localDateKey(),
): number {
  const remaining = Math.max(0, Math.floor(remainingTickets));
  if (remaining <= 0) return 0;
  const daysLeft = daysUntilExam(examDate, today);
  if (daysLeft === null) return Math.min(30, remaining);
  if (daysLeft <= 0) return Math.min(30, remaining);
  return Math.min(30, Math.max(1, Math.ceil(remaining / daysLeft)));
}

export function computeTodaySummary(
  plan: StudySchedulePlan,
  log: DailyStudyLog,
  _remainingBySubject?: Record<SubjectId, number>,
  today: string = localDateKey(),
): TodayScheduleSummary {
  const safeLog = sanitizeDailyLog(log, today);
  const bySubject = {} as Record<SubjectId, SubjectTodaySummary>;
  let totalGoal = 0;
  let totalDone = 0;

  for (const id of SUBJECT_IDS) {
    const s = plan.subjects[id];
    const done = safeLog.done[id].length;
    bySubject[id] = {
      goal: s.dailyGoal,
      done,
      daysLeft: daysUntilExam(s.examDate, today),
      examDate: s.examDate,
    };
    totalGoal += s.dailyGoal;
    if (s.dailyGoal > 0) {
      totalDone += Math.min(done, s.dailyGoal);
    }
  }

  // If user learned extra tickets beyond a single subject's cap or totalGoal is 0, track actual sum safely
  const rawTotalDone = SUBJECT_IDS.reduce((sum, id) => sum + safeLog.done[id].length, 0);
  const effectiveDone = totalGoal > 0 ? Math.min(rawTotalDone, Math.max(totalDone, rawTotalDone)) : rawTotalDone;

  return {
    totalGoal,
    totalDone: totalGoal > 0 ? totalDone : effectiveDone,
    remainingToday: Math.max(0, totalGoal - totalDone),
    completed: totalGoal > 0 && totalDone >= totalGoal,
    bySubject,
  };
}

export function recordTicketLearnedToday(
  log: DailyStudyLog,
  subject: SubjectId,
  ticketId: number,
  today: string = localDateKey(),
): DailyStudyLog {
  const safeLog = sanitizeDailyLog(log, today);
  if (!Number.isInteger(ticketId) || ticketId < 1 || safeLog.done[subject].includes(ticketId)) {
    return safeLog;
  }
  return {
    date: today,
    done: {
      ...safeLog.done,
      [subject]: [...safeLog.done[subject], ticketId].sort((a, b) => a - b),
    },
  };
}
