import { HugeiconsIcon } from '@hugeicons/react';
import {
  Atom01Icon,
  BookOpen01Icon,
  Compass01Icon,
  FlashIcon,
  FunctionIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import {
  CALCULUS_DATA,
  GEOMETRY_DATA,
  PHYSICS_DATA,
  SUBJECTS,
  SUBJECT_MAP,
} from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

function getTicketTitle(subject: SubjectId, ticketId: number): string {
  if (subject === 'physics') {
    const t = PHYSICS_DATA.tickets.find((x) => x.id === ticketId) ?? PHYSICS_DATA.tickets[0];
    return `Билет ${t.id}. ${t.title}`;
  }
  if (subject === 'analytic-geometry') {
    const q = GEOMETRY_DATA.questions.find((x) => x.id === ticketId) ?? GEOMETRY_DATA.questions[0];
    return `Вопрос ${q.id}. ${q.title}`;
  }
  const t = CALCULUS_DATA.tickets.find((x) => x.id === ticketId) ?? CALCULUS_DATA.tickets[0];
  return t.title;
}

function SubjectIcon({ id }: { id: SubjectId }) {
  if (id === 'physics') return <HugeiconsIcon icon={Atom01Icon} size={22} />;
  if (id === 'analytic-geometry') return <HugeiconsIcon icon={Compass01Icon} size={22} />;
  return <HugeiconsIcon icon={FunctionIcon} size={22} />;
}

export function HomeHub() {
  const {
    lastVisit,
    navigateSubject,
    subjectProgress,
    totalDone,
    totalCount,
  } = useStudy();

  const lastMeta = SUBJECT_MAP[lastVisit.subject];
  const lastTitle = getTicketTitle(lastVisit.subject, lastVisit.ticketId);
  const totalPct = Math.round((totalDone / totalCount) * 100);

  return (
    <div className="apple-ambient-bg min-h-dvh overflow-x-clip pb-16">
      <div className="mx-auto max-w-[1160px] px-4 pt-safe sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--accent)] text-white shadow-sm">
              <HugeiconsIcon icon={BookOpen01Icon} size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold tracking-tight text-[var(--ink-primary)]">
                Сайт для подготовки к экзамену
              </div>
              <div className="truncate text-xs text-[var(--ink-secondary)]">
                1 семестр · 208 билетов и вопросов
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <AppearancePopover />
          </div>
        </header>

        {/* Hero section with luminous Apple Blue backdrop for real WebGL2 GlassCard & GlassButton refraction */}
        <section
          aria-label="Текущая сессия и общий прогресс"
          className="hub-hero-backdrop relative mt-3 overflow-hidden rounded-[30px] p-5 text-white shadow-xl sm:p-8"
        >
          {/* Subtle geometric light shapes behind clear glass */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-300/20 blur-2xl"
          />

          <div className="relative z-10 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
            {/* Resume panel (plain translucent surface so GlassButtons bend hero gradient without glass-on-glass) */}
            <div className="rounded-[24px] border border-white/20 bg-white/10 p-5 sm:p-6">
              <div className="flex h-full flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-white/85">
                    Продолжить с последнего места · {lastMeta.title}
                  </div>
                  <h1 className="type-title text-xl font-semibold text-white sm:text-2xl">
                    {lastTitle}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <GlassButton
                    size="md"
                    material="tinted"
                    className="bg-white text-[#0058b3] font-semibold"
                    onClick={() =>
                      navigateSubject(lastVisit.subject, lastVisit.ticketId, lastVisit.mode)
                    }
                  >
                    Открыть билет
                  </GlassButton>
                  <GlassButton
                    size="md"
                    onClick={() => {
                      const trainerMode =
                        lastVisit.subject === 'physics'
                          ? 'cards'
                          : lastVisit.subject === 'analytic-geometry'
                            ? 'trainer'
                            : 'trainers';
                      navigateSubject(lastVisit.subject, lastVisit.ticketId, trainerMode);
                    }}
                  >
                    К тренажёру
                  </GlassButton>
                </div>
              </div>
            </div>

            {/* Semester Progress GlassCard */}
            <GlassCard className="rounded-[24px] p-5 sm:p-6">
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-white/80">Общий прогресс</div>
                    <div className="tabular mt-1 flex items-baseline gap-1.5 text-white">
                      <span className="type-display text-4xl font-bold">{totalDone}</span>
                      <span className="text-lg font-medium text-white/75">/ {totalCount}</span>
                    </div>
                  </div>
                  <span className="tabular rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold text-white">
                    {totalPct}%
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-300 ease-out"
                      style={{ width: `${totalPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-white/80">
                    Отметки изученного сохраняются локально на этом устройстве.
                  </p>
                </div>
              </div>
            </GlassCard>
          </div>
        </section>

        {/* Cross-subject GlassSearch */}
        <section aria-label="Сквозной поиск" className="relative z-30 mt-7">
          <div className="mb-2.5 flex items-baseline justify-between gap-2">
            <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
              Быстрый поиск по всем билетам
            </h2>
            <span className="hidden text-xs text-[var(--ink-secondary)] sm:inline">
              Физика, Ангем и Матан
            </span>
          </div>
          <GlobalSearch
            placeholder="Номер, тема или формула…"
            className="w-full"
          />
        </section>

        {/* Subjects list */}
        <section aria-labelledby="subjects-heading" className="mt-9">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2
              id="subjects-heading"
              className="type-title text-xl font-semibold text-[var(--ink-primary)]"
            >
              Предметы
            </h2>
            <span className="text-xs text-[var(--ink-secondary)]">
              Выберите предмет для чтения или тренировки
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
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
                  className="subject-card-backdrop relative overflow-hidden rounded-[26px] border border-[var(--border-hairline)] p-5 shadow-[var(--sheet-shadow)] transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="flex h-full flex-col justify-between gap-5">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                          <SubjectIcon id={subj.id} />
                        </span>
                        <span className="tabular rounded-full bg-[var(--surface-sheet)]/80 px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-[var(--border-hairline)]">
                          {prog.done} / {prog.total}
                        </span>
                      </div>

                      <div>
                        <h3 className="type-title text-[19px] font-semibold text-[var(--ink-primary)]">
                          {subj.title}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                          {subj.lecturer} · {subj.countLabel}
                        </p>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="flex-1 justify-center bg-[#0071e3] text-white font-medium"
                        onClick={() => navigateSubject(subj.id, undefined, subj.defaultMode)}
                      >
                        {subj.modes[0].label}
                      </GlassButton>
                      <GlassButton
                        size="md"
                        aria-label={`Тренажёры: ${subj.title}`}
                        icon={<HugeiconsIcon icon={FlashIcon} />}
                        onClick={() => navigateSubject(subj.id, undefined, trainerMode)}
                      >
                        {subj.id === 'physics' ? 'Карточки' : 'Тренажёр'}
                      </GlassButton>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
