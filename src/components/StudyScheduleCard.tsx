import { useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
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

const TEMPO_PRESETS: ReadonlyArray<{
  label: string;
  total: number;
  goals: Record<SubjectId, number>;
}> = [
  { label: 'Спокойно · 3/день', total: 3, goals: { physics: 1, 'analytic-geometry': 1, calculus: 1 } },
  { label: 'Оптимально · 6/день', total: 6, goals: { physics: 2, 'analytic-geometry': 2, calculus: 2 } },
  { label: 'Интенсив · 10/день', total: 10, goals: { physics: 3, 'analytic-geometry': 3, calculus: 4 } },
];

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

  const applyPreset = (goals: Record<SubjectId, number>) => {
    setDraft((prev) => ({
      ...prev,
      subjects: {
        physics: { ...prev.subjects.physics, dailyGoal: goals.physics },
        'analytic-geometry': { ...prev.subjects['analytic-geometry'], dailyGoal: goals['analytic-geometry'] },
        calculus: { ...prev.subjects.calculus, dailyGoal: goals.calculus },
      },
    }));
  };

  const applyAuto = (id: SubjectId) => {
    const examDate = draft.subjects[id].examDate;
    if (!examDate) {
      toast.info('Сначала выберите дату экзамена');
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
      toast.success(`План сохранён: ${draftTotalGoal} ${ticketsWord(draftTotalGoal)} в день`);
    } else {
      toast.info('Ежедневное напоминание отключено');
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
      className="mt-5 rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-6"
    >
      {!editing ? (
        schedulePlan.enabled && summary.totalGoal > 0 ? (
          <div className="space-y-4">
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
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
                      : `Сегодня вы планировали выучить ${summary.totalGoal} ${ticketsWord(summary.totalGoal)}`}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {summary.completed ? (
                      <>
                        Выучено <strong className="tabular text-[var(--ink-primary)]">{summary.totalDone}</strong> из{' '}
                        <span className="tabular">{summary.totalGoal}</span> — можно отдыхать или идти дальше.
                      </>
                    ) : (
                      <>
                        Выучено <strong className="tabular text-[var(--ink-primary)]">{summary.totalDone}</strong> из{' '}
                        <span className="tabular">{summary.totalGoal}</span> · осталось{' '}
                        <strong className="tabular text-[var(--ink-primary)]">{summary.remainingToday}</strong>. Билеты засчитываются автоматически после нажатия «Изучил».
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
                Изменить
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

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SUBJECTS.filter((s) => summary.bySubject[s.id].goal > 0).map((subj) => {
                const st = summary.bySubject[subj.id];
                const subjDone = st.done >= st.goal;
                const subjPct = Math.min(100, Math.round((st.done / st.goal) * 100));
                return (
                  <div
                    key={subj.id}
                    className={cn(
                      'flex flex-col justify-between gap-2.5 rounded-2xl border p-3',
                      subjDone
                        ? 'border-[var(--success)]/30 bg-[var(--success-soft)]/60'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/65',
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {subj.shortTitle}
                        </span>
                        <span
                          className={cn(
                            'tabular shrink-0 text-xs font-semibold',
                            subjDone ? 'text-[var(--success)]' : 'text-[var(--accent-ink)]',
                          )}
                        >
                          {st.done} из {st.goal}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-sheet)]">
                        <div
                          className={cn(
                            'h-full rounded-full transition-[width] duration-300 ease-out',
                            subjDone ? 'bg-[var(--success)]' : 'bg-[var(--accent)]',
                          )}
                          style={{ width: `${subjPct}%` }}
                        />
                      </div>
                      <p className="text-[11.5px] text-[var(--ink-secondary)]">
                        {st.daysLeft !== null
                          ? st.daysLeft > 0
                            ? `До экзамена ${st.daysLeft} ${daysWord(st.daysLeft)}`
                            : st.daysLeft === 0
                              ? 'Экзамен сегодня'
                              : 'Дата экзамена прошла'
                          : subjDone
                            ? 'Цель выполнена'
                            : `Осталось на сегодня: ${st.goal - st.done}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateSubject(subj.id, undefined, subj.defaultMode)}
                      className="apple-press inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-ink)]"
                    >
                      <span>{subjDone ? 'Повторить' : 'Открыть'}</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-3 sm:flex sm:flex-wrap sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                <HugeiconsIcon icon={Calendar03Icon} size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">
                  Расписание и напоминание на день
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Выберите удобный темп подготовки — при каждом заходе сайт напомнит, сколько билетов вы хотели выучить сегодня.
                </p>
              </div>
            </div>
            <GlassButton
              size="md"
              material="tinted"
              className="bg-[#0071e3] text-white"
              onClick={openEditor}
            >
              Настроить расписание
            </GlassButton>
          </div>
        )
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div>
              <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">
                Настройка расписания
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Выберите готовый темп или задайте цель по каждому предмету. Всё синхронизируется с аккаунтом.
              </p>
            </div>
            <GlassButton size="sm" onClick={() => setEditing(false)}>
              Отмена
            </GlassButton>
          </div>

          {/* Step 1: Quick tempo presets */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">
              1. Быстрый выбор темпа
            </div>
            <div className="flex flex-wrap gap-2">
              {TEMPO_PRESETS.map((preset) => {
                const isSelected =
                  draft.subjects.physics.dailyGoal === preset.goals.physics &&
                  draft.subjects['analytic-geometry'].dailyGoal === preset.goals['analytic-geometry'] &&
                  draft.subjects.calculus.dailyGoal === preset.goals.calculus;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.goals)}
                    className={cn(
                      'apple-press min-h-10 rounded-xl border px-3.5 text-xs font-semibold transition-colors',
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 text-[var(--ink-primary)] hover:border-[var(--accent-border)]',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Per-subject explicit settings */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">
              2. Точная настройка по предметам
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {SUBJECTS.map((subj) => {
                const entry = draft.subjects[subj.id];
                const rem = remainingBySubject[subj.id];
                const daysLeft = daysUntilExam(entry.examDate);
                const estDays = entry.dailyGoal > 0 ? Math.ceil(rem / entry.dailyGoal) : null;
                return (
                  <div
                    key={subj.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-3.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink-primary)]">{subj.title}</div>
                      <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        Осталось выучить: <strong className="tabular text-[var(--ink-primary)]">{rem}</strong> {ticketsWord(rem)}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11.5px] font-medium text-[var(--ink-secondary)]">
                        Билетов в день
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Уменьшить цель: ${subj.title}`}
                          onClick={() =>
                            updateSubject(subj.id, { dailyGoal: Math.max(0, entry.dailyGoal - 1) })
                          }
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-base font-semibold text-[var(--ink-primary)]"
                        >
                          −
                        </button>
                        <span className="tabular min-w-[4.5rem] text-center text-sm font-bold text-[var(--ink-primary)]">
                          {entry.dailyGoal} {entry.dailyGoal > 0 ? 'шт.' : ''}
                        </span>
                        <button
                          type="button"
                          aria-label={`Увеличить цель: ${subj.title}`}
                          onClick={() =>
                            updateSubject(subj.id, { dailyGoal: Math.min(30, entry.dailyGoal + 1) })
                          }
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-base font-semibold text-[var(--ink-primary)]"
                        >
                          +
                        </button>
                      </div>
                      <p className="text-[11.5px] text-[var(--ink-secondary)]">
                        {entry.dailyGoal === 0
                          ? 'Не напоминать об этом предмете'
                          : rem === 0
                            ? 'Все билеты уже изучены'
                            : `Весь предмет примерно за ${estDays} ${daysWord(estDays ?? 0)}`}
                      </p>
                    </div>

                    <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-2.5">
                      <label
                        className="block text-[11.5px] font-medium text-[var(--ink-secondary)]"
                        htmlFor={`exam-date-${subj.id}`}
                      >
                        Дата экзамена (если известна)
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id={`exam-date-${subj.id}`}
                          type="date"
                          value={entry.examDate}
                          onChange={(e) => updateSubject(subj.id, { examDate: e.target.value })}
                          className="min-h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-2.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]"
                        />
                        <button
                          type="button"
                          disabled={!entry.examDate}
                          onClick={() => applyAuto(subj.id)}
                          className="apple-press min-h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-40"
                        >
                          Рассчитать
                        </button>
                      </div>
                      {daysLeft !== null && (
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          {daysLeft > 0
                            ? `До экзамена ${daysLeft} ${daysWord(daysLeft)}`
                            : daysLeft === 0
                              ? 'Экзамен сегодня'
                              : 'Эта дата уже прошла'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
            <span className="text-xs text-[var(--ink-secondary)]">
              {draftTotalGoal > 0 ? (
                <>
                  При входе появится напоминание:{' '}
                  <strong className="text-[var(--ink-primary)]">
                    «Сегодня вы планировали выучить {draftTotalGoal} {ticketsWord(draftTotalGoal)}»
                  </strong>
                </>
              ) : (
                'Выберите хотя бы 1 билет в день, чтобы включить напоминание.'
              )}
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
