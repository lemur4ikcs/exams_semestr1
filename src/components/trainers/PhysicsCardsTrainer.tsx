import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  EyeIcon,
  RefreshIcon,
  Timer01Icon,
} from '@hugeicons/core-free-icons';
import {
  GlassButton,
  GlassSlideToConfirm,
  GlassTabs,
} from '@/components/liquid-glass';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { ProofBuilderSession } from '@/components/trainers/ProofBuilderSession';
import {
  SessionProgressHeader,
  SessionSummaryCard,
} from '@/components/trainers/TrainerSessionChrome';
import {
  WeakReviewSession,
  type WeakReviewItem,
} from '@/components/trainers/WeakReviewSession';
import { buildPhysicsFormulaCloze } from '@/lib/physicsFormulaCloze';
import { extractPhysicsProofs } from '@/lib/subjectTrainers';
import { buildWeakQueue, type WeakQueueMode } from '@/lib/weakQueue';
import { PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type PhysicsTrainerMode = 'formulas' | 'proofs' | 'cards' | 'exam' | 'weak';

function shuffleIds(ids: number[]): number[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PhysicsCardsTrainer() {
  const {
    physicsLearned,
    physicsRepeat,
    togglePhysicsLearned,
    togglePhysicsRepeat,
    markPhysicsFormulaDone,
    setTrainerResult,
    navigateSubject,
  } = useStudy();

  const [mode, setMode] = useState<PhysicsTrainerMode>('formulas');
  const [weakMode, setWeakMode] = useState<WeakQueueMode>('marked-only');
  const [section, setSection] = useState<string>('all');
  const [roundSize, setRoundSize] = useState<'5' | '10' | 'all'>('10');

  // Session state for Formulas & Cards
  const [sessionIds, setSessionIds] = useState<number[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedIds, setMissedIds] = useState<number[]>([]);
  const [sessionDone, setSessionDone] = useState(false);

  // Per-question reveal states
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});
  const [weakRevealed, setWeakRevealed] = useState(false);

  // Exam simulator state
  const [examStarted, setExamStarted] = useState(false);
  const [examTicketId, setExamTicketId] = useState<number | null>(null);
  const [examSeconds, setExamSeconds] = useState(0);
  const [examPaused, setExamPaused] = useState(false);
  const [examAnswerOpen, setExamAnswerOpen] = useState(false);

  useEffect(() => {
    if (!examStarted || examPaused || mode !== 'exam') return;
    const id = window.setInterval(() => setExamSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [examStarted, examPaused, mode]);

  const sectionOptions = useMemo(
    () => [
      { value: 'all', label: 'Все разделы (1–58)' },
      ...PHYSICS_DATA.sections.map((s) => ({ value: s.id, label: s.title })),
    ],
    [],
  );

  const scopedTickets = useMemo(() => {
    return PHYSICS_DATA.tickets.filter((t) =>
      section === 'all' ? true : t.section === section,
    );
  }, [section]);

  const scopedTicketIds = useMemo(
    () => scopedTickets.map((t) => t.id),
    [scopedTickets],
  );

  const physicsProofs = useMemo(
    () => extractPhysicsProofs(scopedTickets),
    [scopedTickets],
  );

  const isPhysicsMarked = useCallback(
    (id: number) => Boolean(physicsRepeat[id]),
    [physicsRepeat],
  );

  const isPhysicsLearned = useCallback(
    (id: number) => Boolean(physicsLearned[id]),
    [physicsLearned],
  );

  const weakQueue = useMemo(
    () =>
      buildWeakQueue(
        scopedTicketIds,
        isPhysicsMarked,
        isPhysicsLearned,
        weakMode,
      ),
    [scopedTicketIds, isPhysicsMarked, isPhysicsLearned, weakMode],
  );

  const getWeakItem = useCallback(
    (id: number): WeakReviewItem | null => {
      const t = PHYSICS_DATA.tickets.find((item) => item.id === id);
      if (!t) return null;
      return {
        id: t.id,
        badge: `Билет №${t.id}`,
        meta: t.pages,
        title: t.title,
        isMarked: Boolean(physicsRepeat[t.id]),
        promptTitle: 'Проверьте себя по пунктам билета',
        promptHtml: t.cardQuestionHtml,
        answerHeading: 'Эталонные формулы и вывод',
        renderAnswer: () => <MathHtml html={t.cardAnswerHtml} />,
        theoryLabel: `Теория №${t.id}`,
        onOpenTheory: () => navigateSubject('physics', t.id, 'notes'),
      };
    },
    [physicsRepeat, navigateSubject],
  );

  const handleWeakGrade = useCallback(
    (id: number, passed: boolean) => {
      if (passed) togglePhysicsLearned(id, true);
      else togglePhysicsRepeat(id, true);
    },
    [togglePhysicsLearned, togglePhysicsRepeat],
  );

  const resetSession = () => {
    setSessionIds(null);
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealedBlanks({});
    setWeakRevealed(false);
  };

  const startSession = (customIds?: number[]) => {
    const source = customIds ?? shuffleIds(scopedTicketIds);

    if (source.length === 0) {
      toast.info('В выбранном разделе нет подходящих билетов');
      return;
    }

    const limit =
      customIds !== undefined || roundSize === 'all'
        ? source.length
        : Math.min(Number(roundSize), source.length);
    setSessionIds(source.slice(0, limit));
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealedBlanks({});
    setWeakRevealed(false);
  };

  const currentTicket = useMemo(() => {
    if (!sessionIds || sessionDone) return null;
    const id = sessionIds[stepIdx];
    return PHYSICS_DATA.tickets.find((t) => t.id === id) ?? null;
  }, [sessionIds, sessionDone, stepIdx]);

  const formulaCloze = useMemo(
    () =>
      currentTicket
        ? buildPhysicsFormulaCloze(currentTicket.cardAnswerHtml)
        : { segments: [], blankCount: 0 },
    [currentTicket],
  );

  const handleGradeStep = (ticketId: number, passed: boolean) => {
    if (passed) {
      setCorrectCount((c) => c + 1);
      if (mode === 'formulas') {
        markPhysicsFormulaDone(ticketId, true);
      } else {
        togglePhysicsLearned(ticketId, true);
      }
    } else {
      setMissedIds((prev) => (prev.includes(ticketId) ? prev : [...prev, ticketId]));
      togglePhysicsRepeat(ticketId, true);
    }

    setRevealedBlanks({});
    setWeakRevealed(false);

    if (sessionIds && stepIdx + 1 >= sessionIds.length) {
      setSessionDone(true);
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  // Exam helpers
  const drawExamTicket = (excludeId?: number | null) => {
    const pool = scopedTickets;
    if (pool.length === 0) return null;
    const candidates =
      pool.length > 1 && excludeId ? pool.filter((t) => t.id !== excludeId) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setExamTicketId(pick.id);
    setExamSeconds(0);
    setExamPaused(false);
    setExamAnswerOpen(false);
    return pick;
  };

  const handleStartExam = async () => {
    const picked = drawExamTicket(null);
    if (!picked) {
      toast.warning('В выбранном разделе нет билетов');
      throw new Error('empty');
    }
    setExamStarted(true);
    toast.success(`Вытянут билет №${picked.id}. Таймер запущен`);
  };

  const examTicket =
    PHYSICS_DATA.tickets.find((t) => t.id === examTicketId) ?? scopedTickets[0] ?? null;

  const modeDescriptions: Record<PhysicsTrainerMode, string> = {
    formulas:
      'Ключевые формулы в билете скрыты. Вспомните запись, откройте пропуск для сверки и оцените себя.',
    proofs:
      'Соберите вывод или доказательство из перемешанных шагов в правильном логическом порядке.',
    cards:
      'Классические карточки активного вспоминания: вопрос по билету, затем сверка с полным ответом.',
    exam:
      'Симулятор реального экзамена: случайный билет, таймер, чек-лист пунктов и сверка с эталоном.',
    weak:
      'Разбор слабых мест: выберите только отмеченные «Повторить» или очередь из отмеченных и неизученных.',
  };

  return (
    <section className="mx-auto w-full max-w-[1240px] space-y-4">
      {/* Mode & Scope Header */}
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="apple-scroll -mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
            <div className="inline-flex">
              <GlassTabs
                aria-label="Режим тренажёра по физике"
                size="md"
                value={mode}
                onValueChange={(v) => {
                  setMode(v as PhysicsTrainerMode);
                  resetSession();
                }}
                options={[
                  { value: 'formulas', label: 'Пропуски' },
                  { value: 'proofs', label: `Доказательства (${physicsProofs.length})` },
                  { value: 'cards', label: 'Карточки' },
                  { value: 'exam', label: 'Экзамен' },
                  { value: 'weak', label: `Слабые (${weakQueue.activeIds.length})` },
                ]}
              />
            </div>
          </div>

          <GlassSelect
            label="Раздел физики"
            value={section}
            onValueChange={(v) => {
              if ((v ?? 'all') !== section) {
                setExamStarted(false);
                setExamTicketId(null);
                setExamAnswerOpen(false);
              }
              setSection(v ?? 'all');
              resetSession();
            }}
            options={sectionOptions}
            className="w-full sm:w-[270px]"
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {modeDescriptions[mode]}
        </p>
      </div>

      {/* MODE: PROOF BUILDER */}
      {mode === 'proofs' && (
        <ProofBuilderSession
          key={section}
          items={physicsProofs}
          label="Физика · Собери вывод"
          title="Собери вывод по физике"
          description="Расставьте перемешанные шаги вывода в правильном порядке"
          onSolved={(item) => setTrainerResult('physics', 'proof', item.id, 'done')}
          onMissed={(item) => {
            setTrainerResult('physics', 'proof', item.id, 'repeat');
            togglePhysicsRepeat(item.ticketId, true);
          }}
          onOpenTheory={(id) => navigateSubject('physics', id, 'notes')}
        />
      )}

      {/* MODE: WEAK SPOTS */}
      {mode === 'weak' && (
        <WeakReviewSession
          key={section}
          subjectLabel="Физика"
          emptyAllLearnedText="Все билеты раздела изучены"
          orderedIds={scopedTicketIds}
          isMarked={isPhysicsMarked}
          isLearned={isPhysicsLearned}
          weakMode={weakMode}
          onWeakModeChange={setWeakMode}
          getItem={getWeakItem}
          onGrade={handleWeakGrade}
        />
      )}

      {/* MODE: FORMULAS CLOZE & CARDS SESSION */}
      {(mode === 'formulas' || mode === 'cards') && (
        <>
          {!sessionIds ? (
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                    {mode === 'formulas'
                      ? 'Раунд по пропускам формул'
                      : 'Карточки по физике'}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {`Доступно билетов в разделе: ${scopedTickets.length}`}
                  </p>
                </div>

                <GlassTabs
                  aria-label="Длина раунда"
                  size="sm"
                  value={roundSize}
                  onValueChange={(v) => setRoundSize(v as '5' | '10' | 'all')}
                  options={[
                    { value: '5', label: '5 шт.' },
                    { value: '10', label: '10 шт.' },
                    { value: 'all', label: 'Все' },
                  ]}
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                  onClick={() => startSession()}
                >
                  Начать раунд
                </GlassButton>
              </div>
            </div>
          ) : sessionDone ? (
            <SessionSummaryCard
              title={
                mode === 'formulas'
                  ? 'Раунд «Пропуски формул» завершён'
                  : 'Раунд карточек завершён'
              }
              correctCount={correctCount}
              totalCount={sessionIds.length}
              missedCount={missedIds.length}
              onRetryMissed={
                missedIds.length > 0 ? () => startSession(missedIds) : undefined
              }
              onRestart={() => startSession()}
              onBackToSetup={resetSession}
            />
          ) : (
            currentTicket && (
              <div className="space-y-4">
                <SessionProgressHeader
                  current={stepIdx}
                  total={sessionIds.length}
                  correctCount={correctCount}
                  label={
                    mode === 'formulas'
                      ? 'Физика · Пропуски формул'
                      : 'Физика · Карточки'
                  }
                  onExit={resetSession}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${mode}-${currentTicket.id}-${stepIdx}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                        Билет №{currentTicket.id}
                      </span>
                      <span className="tabular">{currentTicket.pages}</span>
                    </div>

                    <h2 className="type-title mt-3 text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
                      {currentTicket.title}
                    </h2>

                    {mode === 'formulas' ? (
                      <div className="mt-4 space-y-4">
                        {currentTicket.cardQuestionHtml && (
                          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm">
                            <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                              Подсказка — что входит в билет
                            </div>
                            <MathHtml
                              html={currentTicket.cardQuestionHtml}
                              zoomableDiagrams={false}
                            />
                          </div>
                        )}

                        <div className="rounded-2xl border border-[var(--border-hairline)] p-3.5 sm:p-4">
                          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                            <span className="font-semibold text-[var(--ink-primary)]">
                              Нажмите на пропуск, чтобы проверить формулу
                            </span>
                            {formulaCloze.blankCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const openAll: Record<number, boolean> = {};
                                  for (let i = 0; i < formulaCloze.blankCount; i++) {
                                    openAll[i] = true;
                                  }
                                  setRevealedBlanks(openAll);
                                }}
                                className="font-semibold text-[var(--accent-ink)]"
                              >
                                Открыть все ({formulaCloze.blankCount})
                              </button>
                            )}
                          </div>

                          {formulaCloze.blankCount > 0 ? (
                            <div className="study-prose leading-[1.95]">
                              {formulaCloze.segments.map((seg, i) => {
                                if (seg.type === 'html') {
                                  return (
                                    <MathHtml
                                      key={i}
                                      html={seg.content}
                                      className="inline [&>p]:inline"
                                      zoomableDiagrams={false}
                                    />
                                  );
                                }
                                const bIdx = seg.blankIdx ?? i;
                                const isOpen = Boolean(revealedBlanks[bIdx]);
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() =>
                                      setRevealedBlanks((prev) => ({
                                        ...prev,
                                        [bIdx]: !prev[bIdx],
                                      }))
                                    }
                                    className={cn(
                                      'apple-press mx-1 my-1 inline-flex min-h-[38px] max-w-[calc(100%-0.5rem)] items-center rounded-xl border px-3 py-1 align-middle text-[0.95em] font-medium transition-colors',
                                      isOpen
                                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                                        : 'border-dashed border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--accent-ink)]',
                                    )}
                                  >
                                    {isOpen ? (
                                      <MathHtml
                                        html={seg.content}
                                        className="inline [&>p]:inline"
                                        zoomableDiagrams={false}
                                      />
                                    ) : (
                                      <span>Формула {bIdx + 1} · показать</span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <MathHtml html={currentTicket.cardAnswerHtml} />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-4">
                        <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                          <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                            Проверьте себя по пунктам билета
                          </div>
                          <MathHtml html={currentTicket.cardQuestionHtml} />
                        </div>

                        {weakRevealed && (
                          <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/45 p-4">
                            <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                              Эталонные формулы и вывод
                            </div>
                            <MathHtml html={currentTicket.cardAnswerHtml} />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Thumb-friendly action bar */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                      {mode === 'cards' && !weakRevealed ? (
                        <GlassButton
                          size="lg"
                          material="tinted"
                          className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                          iconPosition="start"
                          icon={<HugeiconsIcon icon={EyeIcon} />}
                          onClick={() => setWeakRevealed(true)}
                        >
                          Показать эталон
                        </GlassButton>
                      ) : (
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#a34800] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={RefreshIcon} />}
                            onClick={() => handleGradeStep(currentTicket.id, false)}
                          >
                            На повтор
                          </GlassButton>
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#1f7a36] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                            onClick={() => handleGradeStep(currentTicket.id, true)}
                          >
                            Вспомнил
                          </GlassButton>
                        </div>
                      )}

                      <GlassButton
                        size="md"
                        iconPosition="start"
                        icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                        onClick={() => navigateSubject('physics', currentTicket.id, 'notes')}
                      >
                        Теория
                      </GlassButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            )
          )}
        </>
      )}

      {/* MODE 2: EXAM SIMULATOR */}
      {mode === 'exam' && (
        <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-8">
          {!examStarted || !examTicket ? (
            <div className="mx-auto max-w-md space-y-5 py-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <HugeiconsIcon icon={Timer01Icon} size={28} />
              </div>
              <div>
                <h2 className="type-title text-xl font-semibold text-[var(--ink-primary)]">
                  Экзамен по билету (Физика)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Вытяните случайный билет из {scopedTickets.length} доступных. Ответьте по чек-листу на время, затем сверьтесь с эталонными формулами.
                </p>
              </div>

              <GlassSlideToConfirm
                size="md"
                pendingLabel="Тянем билет…"
                successLabel="Билет вытянут"
                fillClassName="bg-[#0071e3]"
                onConfirm={handleStartExam}
              >
                Сдвиньте, чтобы вытянуть билет
              </GlassSlideToConfirm>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                <div className="flex items-center gap-2">
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                    Билет №{examTicket.id}
                  </span>
                  <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                    <HugeiconsIcon icon={Timer01Icon} size={14} />
                    {formatSeconds(examSeconds)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <GlassButton size="sm" onClick={() => setExamPaused((p) => !p)}>
                    {examPaused ? 'Продолжить' : 'Пауза'}
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    iconPosition="start"
                    icon={<HugeiconsIcon icon={RefreshIcon} />}
                    onClick={() => drawExamTicket(examTicket.id)}
                  >
                    Другой билет
                  </GlassButton>
                </div>
              </div>

              <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)] sm:text-2xl">
                {examTicket.title}
              </h2>

              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <div className="mb-2 text-xs font-semibold text-[var(--ink-secondary)]">
                  Чек-лист обязательных пунктов ответа
                </div>
                <MathHtml html={examTicket.cardQuestionHtml} />
              </div>

              {examAnswerOpen && (
                <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/45 p-4">
                  <div className="mb-2 text-xs font-semibold text-[var(--accent-ink)]">
                    Эталон для самопроверки
                  </div>
                  <MathHtml html={examTicket.cardAnswerHtml} />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                {!examAnswerOpen ? (
                  <GlassButton
                    size="lg"
                    material="tinted"
                    className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                    iconPosition="start"
                    icon={<HugeiconsIcon icon={EyeIcon} />}
                    onClick={() => setExamAnswerOpen(true)}
                  >
                    Сверить с эталоном
                  </GlassButton>
                ) : (
                  <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                    <GlassButton
                      size="lg"
                      material="tinted"
                      className="justify-center bg-[#a34800] text-white"
                      onClick={() => {
                        togglePhysicsRepeat(examTicket.id, true);
                        toast.info(`Билет №${examTicket.id} добавлен на повторение`);
                        drawExamTicket(examTicket.id);
                      }}
                    >
                      Доучить
                    </GlassButton>
                    <GlassButton
                      size="lg"
                      material="tinted"
                      className="justify-center bg-[#1f7a36] text-white"
                      iconPosition="start"
                      icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                      onClick={() => {
                        togglePhysicsLearned(examTicket.id, true);
                        toast.success(`Билет №${examTicket.id} засчитан!`);
                        drawExamTicket(examTicket.id);
                      }}
                    >
                      Сдал · новый
                    </GlassButton>
                  </div>
                )}

                <GlassButton
                  size="md"
                  iconPosition="start"
                  icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                  onClick={() => navigateSubject('physics', examTicket.id, 'notes')}
                >
                  Полный конспект
                </GlassButton>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
