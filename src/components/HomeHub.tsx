import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  Atom01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  Compass01Icon,
  FlashIcon,
  FunctionIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import {
  CALCULUS_DATA,
  PHYSICS_DATA,
  SUBJECTS,
} from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

function SubjectIcon({ id, size = 22 }: { id: SubjectId; size?: number }) {
  if (id === 'physics') return <HugeiconsIcon icon={Atom01Icon} size={size} />;
  if (id === 'analytic-geometry') return <HugeiconsIcon icon={Compass01Icon} size={size} />;
  return <HugeiconsIcon icon={FunctionIcon} size={size} />;
}

function ProgressRing({
  pct,
  size = 64,
  stroke = 6,
}: {
  pct: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, pct)) / 100) * circumference;

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="tabular absolute text-xs font-bold text-[var(--ink-primary)]">
        {pct}%
      </span>
    </div>
  );
}

export function HomeHub() {
  const {
    navigateSubject,
    subjectProgress,
    totalDone,
    totalCount,
    reviewItems,
    physicsFormulasDone,
    calculus,
  } = useStudy();

  const totalPct = Math.round((totalDone / totalCount) * 100);
  const remainingTotal = Math.max(0, totalCount - totalDone);

  return (
    <div className="apple-ambient-bg relative min-h-dvh overflow-x-clip pb-16">
      <div className="mx-auto max-w-[1160px] px-3 pt-safe sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between gap-3 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--accent)] text-white shadow-sm">
              <HugeiconsIcon icon={BookOpen01Icon} size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="type-title truncate text-[17px] font-semibold text-[var(--ink-primary)] sm:text-[19px]">
                Экзамены, первый семестр
              </h1>
              <p className="truncate text-xs text-[var(--ink-secondary)]">
                208 билетов и вопросов по трём предметам
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <AppearancePopover />
          </div>
        </header>

        {/* TOP SECTION: Cross-subject Quick Search */}
        <section aria-label="Быстрый поиск по всем билетам" className="relative z-30 mt-2">
          <GlobalSearch
            placeholder="Поиск по билетам…"
            className="w-full"
          />
        </section>

        {/* TOP SECTION: Subject Selection — Compact transparent GlassCards over light-blue gradient backdrop */}
        <section
          aria-labelledby="subjects-heading"
          className="hub-subjects-backdrop relative mt-4 overflow-hidden rounded-[24px] p-3 text-white shadow-xl sm:rounded-[28px] sm:p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-20 h-72 w-72 rounded-full bg-white/18 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-sky-200/20 blur-2xl"
          />

          <div className="relative z-10">
            <div className="mb-2.5 flex items-baseline justify-between gap-2 px-1 sm:mb-3.5">
              <h2
                id="subjects-heading"
                className="type-title text-base font-semibold text-white sm:text-lg"
              >
                Выберите предмет
              </h2>
              <span className="hidden text-xs text-white/90 sm:inline">
                Нажмите на карточку для теории
              </span>
            </div>

            <div className="grid gap-2.5 sm:gap-3.5 md:grid-cols-3">
              {SUBJECTS.map((subj) => {
                const prog = subjectProgress[subj.id];
                const trainerMode =
                  subj.id === 'physics'
                    ? 'cards'
                    : subj.id === 'analytic-geometry'
                      ? 'trainer'
                      : 'trainers';

                return (
                  <div
                    key={subj.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${subj.title}: открыть теорию`}
                    onClick={() => navigateSubject(subj.id, undefined, subj.defaultMode)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigateSubject(subj.id, undefined, subj.defaultMode);
                      }
                    }}
                    className="apple-press group cursor-pointer rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0058bd] sm:rounded-[22px]"
                  >
                    <GlassCard className="h-full rounded-[18px] p-3 sm:rounded-[22px] sm:p-4">
                      <div className="flex h-full flex-col justify-between gap-2.5 text-white">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/18 text-white">
                              <SubjectIcon id={subj.id} size={17} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <h3 className="type-title truncate text-[15px] font-semibold leading-tight text-white sm:text-[16px]">
                                {subj.title}
                              </h3>
                              <p className="truncate text-[11.5px] leading-tight text-white/85">
                                {subj.lecturer} · {subj.countLabel}
                              </p>
                            </div>
                            <span className="tabular shrink-0 rounded-full bg-white/18 px-2 py-0.5 text-xs font-semibold text-white">
                              {prog.done} / {prog.total}
                            </span>
                          </div>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                            <div
                              className="h-full rounded-full bg-white transition-[width] duration-300 ease-out"
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-2">
                          <span className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-white sm:text-[13px]">
                            <span>Теория</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                          </span>

                          <GlassButton
                            size="sm"
                            material="tinted"
                            className="bg-white/22 text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={FlashIcon} />}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateSubject(subj.id, undefined, trainerMode);
                            }}
                          >
                            Тренажёр
                          </GlassButton>
                        </div>
                      </div>
                    </GlassCard>
                  </div>
                );
              })}
            </div>
            <a href="#/calculus/exam"
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-3 text-sm font-semibold text-white hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              Матанализ: 95 вопросов экзамена
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* BOTTOM SECTION: Progress Tracking & "Требует повторения" */}
        <section
          aria-labelledby="progress-heading"
          className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
        >
          {/* Left: Overall & Per-Subject Progress Rings + Breakdown */}
          <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div>
                <h2
                  id="progress-heading"
                  className="type-title text-lg font-semibold text-[var(--ink-primary)]"
                >
                  Готовность к сессии
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  Изучено <strong className="tabular text-[var(--ink-primary)]">{totalDone}</strong> из{' '}
                  <span className="tabular">{totalCount}</span> · осталось{' '}
                  <span className="tabular">{remainingTotal}</span>
                </p>
              </div>
              <ProgressRing pct={totalPct} size={68} stroke={6} />
            </div>

            {/* Per-subject rings + bars */}
            <div className="mt-5 space-y-3.5">
              {SUBJECTS.map((subj) => {
                const prog = subjectProgress[subj.id];
                return (
                  <div
                    key={subj.id}
                    className="flex items-center gap-3 rounded-2xl bg-[var(--surface-subtle)]/75 p-3 sm:p-3.5"
                  >
                    <ProgressRing pct={prog.pct} size={48} stroke={5} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {subj.title}
                        </span>
                        <span className="tabular shrink-0 pl-1 text-xs font-semibold text-[var(--accent-ink)]">
                          {prog.done} / {prog.total}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-sheet)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Trainer stats strip */}
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-4">
              <div className="rounded-xl bg-[var(--surface-subtle)]/65 px-2.5 py-2.5 sm:px-3">
                <div className="tabular text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  {physicsFormulasDone.length} / {PHYSICS_DATA.tickets.length}
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Формулы
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)]/65 px-2.5 py-2.5 sm:px-3">
                <div className="tabular text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  {calculus.completedCloze.length} / {CALCULUS_DATA.clozeItems.length}
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Пропуски
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-subtle)]/65 px-2.5 py-2.5 sm:px-3">
                <div className="tabular text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  {calculus.solvedProofs.length} / {CALCULUS_DATA.proofItems.length}
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  <span className="sm:hidden">Док-ва</span>
                  <span className="hidden sm:inline">Доказательства</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: "Требует повторения" (1-tap jump to weak tickets & trainer errors) */}
          <div className="flex flex-col rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--warning-soft)] text-[var(--warning)]">
                  <HugeiconsIcon icon={RefreshIcon} size={16} />
                </span>
                <div>
                  <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">
                    Требует повторения
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Слабые билеты и ошибки из тренажёров
                  </p>
                </div>
              </div>
              <span className="tabular rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                {reviewItems.length}
              </span>
            </div>

            {reviewItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={22} />
                </span>
                <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                  Список повторения пуст
                </p>
                <p className="mt-1 max-w-[30ch] text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Отмечайте сложные билеты кнопкой «Повторить» или проходите тренажёры: ошибки автоматически соберутся здесь.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className="bg-[#0071e3] text-white"
                    onClick={() => navigateSubject('physics', undefined, 'cards')}
                  >
                    Тренажёр физики
                  </GlassButton>
                  <GlassButton
                    size="md"
                    onClick={() => navigateSubject('calculus', undefined, 'trainers')}
                  >
                    Тренажёр матана
                  </GlassButton>
                </div>
              </div>
            ) : (
              <div className="apple-scroll mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {reviewItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      navigateSubject(item.subject, item.ticketId, item.targetMode)
                    }
                    className="apple-press flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/65 px-3.5 py-2.5 text-left transition-colors hover:border-[var(--accent-border)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                        <span className="font-semibold text-[var(--accent-ink)]">
                          {item.subjectShort} · №{item.ticketId}
                        </span>
                        <span>{item.reason}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-sm font-medium text-[var(--ink-primary)]">
                        {item.title}
                      </p>
                    </div>
                    <span className="shrink-0 text-[var(--ink-tertiary)]">
                      <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
