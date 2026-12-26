import { useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Calendar03Icon,
  CheckmarkCircle02Icon,
  SlidersHorizontalIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { toast } from '@/components/liquid-glass/glass-toast';
import { SUBJECTS } from '@/lib/datasets';
import {
  computeAutoDailyGoal,
  computeTodaySummary,
  daysUntilExam,
  DEFAULT_SCHEDULE_PLAN,
  type StudySchedulePlan,
} from '@/lib/studySchedule';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';
import { cn } from '@/lib/utils';

function ticketsWord(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 14) return 'билетов';
  if (last === 1) return 'билет';
  if (last >= 2 && last <= 4) return 'билета';
  return 'билетов';
}

function daysWord(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 14) return 'дней';
  if (last === 1) return 'день';
  if (last >= 2 && last <= 4) return 'дня';
  return 'дней';
}

export function StudyScheduleCard() {
  const {
    schedulePlan,
    dailyStudyLog,
    setSchedulePlan,
    subjectProgress,
    navigateSubject,
  } = useStudy();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudySchedulePlan>(schedulePlan);

  const remainingBySubject = useMemo<Record<SubjectId, number>>(
    () => ({
      physics: Math.max(0, subjectProgress.physics.total - subjectProgress.physics.done),
      'analytic-geometry': Math.max(
        0,
        subjectProgress['analytic-geometry'].total - subjectProgress['analytic-geometry'].done,
      ),
      calculus: Math.max(0, subjectProgress.calculus.total - subjectProgress.calculus.done),
    }),
    [subjectProgress],
  );

  const summary = useMemo(
    () => computeTodaySummary(schedulePlan, dailyStudyLog, remainingBySubject),
    [schedulePlan, dailyStudyLog, remainingBySubject],
  );

  const openEditor = () => {
    setDraft({
      enabled: schedulePlan.enabled,
      subjects: {
        physics: { ...schedulePlan.subjects.physics },
        'analytic-geometry': { ...schedulePlan.subjects['analytic-geometry'] },
        calculus: { ...schedulePlan.subjects.calculus },
      },
    });
    setEditing(true);
  };

  const updateSubject = (id: SubjectId, patch: Partial<{ examDate: string; dailyGoal: number }>) => {
    setDraft((prev) => ({
      ...prev,
      subjects: {
        ...prev.subjects,
        [id]: {
          ...prev.subjects[id],
          ...patch,
        },
      },
    }));
  };

  const applyAuto = (id: SubjectId) => {
    const examDate = draft.subjects[id].examDate;
    if (!examDate) {
      toast.info('Сначала укажите дату экзамена');
      return;
    }
    const goal = computeAutoDailyGoal(remainingBySubject[id], examDate);
    updateSubject(id, { dailyGoal: goal });
  };

  const draftTotalGoal =
    draft.subjects.physics.dailyGoal +
    draft.subjects['analytic-geometry'].dailyGoal +
    draft.subjects.calculus.dailyGoal;

  const saveDraft = () => {
    setSchedulePlan({ ...draft, enabled: draftTotalGoal > 0 });
    setEditing(false);
    if (draftTotalGoal > 0) {
      toast.success(`Расписание сохранено: ${draftTotalGoal} ${ticketsWord(draftTotalGoal)} в день`);
    } else {
      toast.info('Ежедневная цель отключена');
    }
  };

  const disableSchedule = () => {
    setSchedulePlan({ ...DEFAULT_SCHEDULE_PLAN, subjects: schedulePlan.subjects, enabled: false });
    setEditing(false);
    toast.info('Напоминание о расписании отключено');
  };

  const pct = summary.totalGoal > 0 ? Math.min(100, Math.round((summary.totalDone / summary.totalGoal) * 100)) : 0;

  return (
    <section
      aria-label="Расписание подготовки и цель на сегодня"
      className="mt-5 rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-5"
    >
      {!editing ? (
        schedulePlan.enabled && summary.totalGoal > 0 ? (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
                    summary.completed
                      ? 'bg-[var(--success-soft)] text-[var(--success)]'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
                  )}
                >
                  <HugeiconsIcon
                    icon={summary.completed ? CheckmarkCircle02Icon : Calendar03Icon}
                    size={20}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="type-title text-base font-semibold text-[var(--ink-primary)] sm:text-[17px]">
                    {summary.completed
                      ? 'План на сегодня выполнен!'
                      : `Сегодня по плану: выучить ${summary.totalGoal} ${ticketsWord(summary.totalGoal)}`}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    {summary.completed ? (
                      <>
                        Выучено <strong className="tabular text-[var(--ink-primary)]">{summary.totalDone}</strong> из{' '}
                        <span className="tabular">{summary.totalGoal}</span> — отличная работа.
                      </>
                    ) : (
                      <>
                        Сделано <strong className="tabular text-[var(--ink-primary)]">{summary.totalDone}</strong> из{' '}
                        <span className="tabular">{summary.totalGoal}</span> · осталось{' '}
                        <strong className="tabular text-[var(--ink-primary)]">{summary.remainingToday}</strong>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <GlassButton
                size="sm"
                iconPosition="start"
                icon={<HugeiconsIcon icon={SlidersHorizontalIcon} />}
                onClick={openEditor}
              >
                Настроить
              </GlassButton>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-300 ease-out',
                  summary.completed ? 'bg-[var(--success)]' : 'bg-[var(--accent)]',
                )}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {SUBJECTS.filter((s) => summary.bySubject[s.id].goal > 0).map((subj) => {
                const st = summary.bySubject[subj.id];
                const subjDone = st.done >= st.goal;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => navigateSubject(subj.id, undefined, subj.defaultMode)}
                    className={cn(
                      'apple-press inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      subjDone
                        ? 'border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 text-[var(--ink-primary)] hover:border-[var(--accent-border)]',
                    )}
                  >
                    <span className="font-semibold">{subj.shortTitle}</span>
                    <span className="tabular">
                      {st.done} / {st.goal}
                    </span>
                    {st.daysLeft !== null && (
                      <span className="text-[var(--ink-secondary)]">
                        {st.daysLeft > 0
                          ? `· до экзамена ${st.daysLeft} ${daysWord(st.daysLeft)}`
                          : st.daysLeft === 0
                            ? '· экзамен сегодня'
                            : '· дата прошла'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                <HugeiconsIcon icon={Calendar03Icon} size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">
                  Расписание подготовки
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Укажите цель на день или даты экзаменов — при входе сайт напомнит, сколько билетов вы хотели выучить сегодня.
                </p>
              </div>
            </div>
            <GlassButton
              size="md"
              material="tinted"
              className="bg-[#0071e3] text-white"
              onClick={openEditor}
            >
              Составить расписание
            </GlassButton>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div>
              <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">
                Настройка расписания
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Сохраняется в браузере и синхронизируется с аккаунтом.
              </p>
            </div>
            <GlassButton size="sm" onClick={() => setEditing(false)}>
              Отмена
            </GlassButton>
          </div>

          <div className="space-y-3">
            {SUBJECTS.map((subj) => {
              const entry = draft.subjects[subj.id];
              const rem = remainingBySubject[subj.id];
              const daysLeft = daysUntilExam(entry.examDate);
              return (
                <div
                  key={subj.id}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-3.5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ink-primary)]">{subj.title}</div>
                    <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      Осталось выучить: <span className="tabular font-semibold">{rem}</span>
                      {daysLeft !== null && (
                        <>
                          {' '}·{' '}
                          {daysLeft > 0
                            ? `до экзамена ${daysLeft} ${daysWord(daysLeft)}`
                            : daysLeft === 0
                              ? 'экзамен сегодня'
                              : 'дата прошла'}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`exam-date-${subj.id}`}>
                      Дата экзамена: {subj.title}
                    </label>
                    <input
                      id={`exam-date-${subj.id}`}
                      type="date"
                      value={entry.examDate}
                      onChange={(e) => updateSubject(subj.id, { examDate: e.target.value })}
                      className="min-h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-2.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]"
                    />
                    <GlassButton size="sm" onClick={() => applyAuto(subj.id)}>
                      Авто
                    </GlassButton>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="text-xs text-[var(--ink-secondary)] sm:hidden">Цель в день</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Уменьшить цель: ${subj.title}`}
                        onClick={() =>
                          updateSubject(subj.id, { dailyGoal: Math.max(0, entry.dailyGoal - 1) })
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-sm font-semibold text-[var(--ink-primary)]"
                      >
                        −
                      </button>
                      <span className="tabular min-w-[2.5rem] text-center text-sm font-bold text-[var(--ink-primary)]">
                        {entry.dailyGoal}
                      </span>
                      <button
                        type="button"
                        aria-label={`Увеличить цель: ${subj.title}`}
                        onClick={() =>
                          updateSubject(subj.id, { dailyGoal: Math.min(30, entry.dailyGoal + 1) })
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-sm font-semibold text-[var(--ink-primary)]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
            <span className="text-xs text-[var(--ink-secondary)]">
              Итого цель на день:{' '}
              <strong className="tabular text-[var(--ink-primary)]">
                {draftTotalGoal} {ticketsWord(draftTotalGoal)}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {schedulePlan.enabled && (
                <GlassButton size="md" onClick={disableSchedule}>
                  Отключить
                </GlassButton>
              )}
              <GlassButton
                size="md"
                material="tinted"
                className="bg-[#0071e3] text-white"
                onClick={saveDraft}
              >
                Сохранить план
              </GlassButton>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
