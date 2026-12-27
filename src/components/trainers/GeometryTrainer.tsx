import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  EyeIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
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
import { geometryProperties } from '@/lib/geometryProperties';
import {
  buildGeometryFormulaCloze,
  extractGeometryProofs,
} from '@/lib/subjectTrainers';
import { buildWeakQueue, type WeakQueueMode } from '@/lib/weakQueue';
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type GeoTrainerSub = 'quiz' | 'cloze' | 'proofs' | 'cards' | 'weak';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function GeometryTrainer() {
  const { geometryStatuses, setGeometryStatus, navigateSubject, setTrainerResult } = useStudy();
  const [subMode, setSubMode] = useState<GeoTrainerSub>('quiz');
  const [weakMode, setWeakMode] = useState<WeakQueueMode>('marked-only');

  // Blitz Quiz session state
  const [quizRange, setQuizRange] = useState<string>('all');
  const [quizSession, setQuizSession] = useState<number[] | null>(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizMissed, setQuizMissed] = useState<number[]>([]);
  const [quizDone, setQuizDone] = useState(false);

  // Active Recall Cards & Cloze session state
  const [cardFilter, setCardFilter] = useState<'all' | 'repeat'>('all');
  const [roundSize, setRoundSize] = useState<'10' | '20' | 'all'>('10');
  const [cardSession, setCardSession] = useState<number[] | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});
  const [cardScore, setCardScore] = useState(0);
  const [cardMissed, setCardMissed] = useState<number[]>([]);
  const [cardDone, setCardDone] = useState(false);

  const quizRanges = useMemo(() => {
    const unique = Array.from(new Set(GEOMETRY_DATA.quiz.map((q) => q.range)));
    return [
      { value: 'all', label: 'Все' },
      ...unique.map((r) => ({ value: r, label: `№${r}` })),
    ];
  }, []);

  const scopedQuizIndices = useMemo(() => {
    return GEOMETRY_DATA.quiz
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => quizRange === 'all' || item.range === quizRange)
      .map(({ idx }) => idx);
  }, [quizRange]);

  const clozeCards = useMemo(
    () =>
      GEOMETRY_DATA.flashcards.filter(
        (c) => buildGeometryFormulaCloze(c.back).blankCount > 0,
      ),
    [],
  );

  const allProofs = useMemo(
    () => extractGeometryProofs(GEOMETRY_DATA.questions),
    [],
  );

  const geometryIds = useMemo(
    () => GEOMETRY_DATA.questions.map((q) => q.id),
    [],
  );

  const isGeoMarked = useCallback(
    (id: number) => geometryStatuses[id] === 'repeat',
    [geometryStatuses],
  );

  const isGeoLearned = useCallback(
    (id: number) => geometryStatuses[id] === 'learned',
    [geometryStatuses],
  );

  const weakQueue = useMemo(
    () => buildWeakQueue(geometryIds, isGeoMarked, isGeoLearned, weakMode),
    [geometryIds, isGeoMarked, isGeoLearned, weakMode],
  );

  const getWeakItem = useCallback(
    (id: number): WeakReviewItem | null => {
      const q = GEOMETRY_DATA.questions.find((item) => item.id === id);
      if (!q) return null;
      return {
        id: q.id,
        badge: `Вопрос №${q.id}`,
        meta: q.section,
        title: q.title,
        isMarked: geometryStatuses[q.id] === 'repeat',
        answerHeading: 'Ответ по конспекту',
        renderAnswer: () => (
          <div className="space-y-4">
            {q.blocks.map((block, idx) => (
              <div
                key={`${q.id}-weak-b-${idx}`}
                className="border-t border-[var(--border-hairline)] pt-3 first:border-t-0 first:pt-0"
              >
                <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                  {block.label}
                </div>
                <MathHtml html={geometryProperties(block.html)} />
                {block.proof && (
                  <details className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)]/70 px-3">
                    <summary className="cursor-pointer py-2 text-xs font-semibold text-[var(--ink-secondary)]">
                      Доказательство
                    </summary>
                    <div className="pb-3">
                      <MathHtml html={geometryProperties(block.proof)} />
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        ),
        theoryLabel: `Теория №${q.id}`,
        onOpenTheory: () => navigateSubject('analytic-geometry', q.id, 'theory'),
      };
    },
    [geometryStatuses, navigateSubject],
  );

  const handleWeakGrade = useCallback(
    (id: number, passed: boolean) => {
      setGeometryStatus(id, passed ? 'learned' : 'repeat');
    },
    [setGeometryStatus],
  );

  const scopedProofs = useMemo(
    () =>
      cardFilter === 'repeat'
        ? allProofs.filter((p) => geometryStatuses[p.ticketId] === 'repeat')
        : allProofs,
    [allProofs, cardFilter, geometryStatuses],
  );

  const scopedCardIds = useMemo(() => {
    const source = subMode === 'cloze' ? clozeCards : GEOMETRY_DATA.flashcards;
    const base =
      cardFilter === 'repeat'
        ? source.filter((c) => geometryStatuses[c.qId] === 'repeat')
        : source;
    return base.map((c) => c.id);
  }, [subMode, clozeCards, cardFilter, geometryStatuses]);

  const startQuiz = (customIndices?: number[]) => {
    const pool = customIndices ?? shuffle(scopedQuizIndices);
    if (pool.length === 0) return;
    setQuizSession(pool);
    setQuizIdx(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizMissed([]);
    setQuizDone(false);
  };

  const resetQuizSetup = () => {
    setQuizSession(null);
    setQuizIdx(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizMissed([]);
    setQuizDone(false);
  };

  const startCards = (customIds?: number[]) => {
    const pool = customIds ?? shuffle(scopedCardIds);
    if (pool.length === 0) return;
    const limit =
      customIds !== undefined || roundSize === 'all'
        ? pool.length
        : Math.min(Number(roundSize), pool.length);
    setCardSession(pool.slice(0, limit));
    setCardIdx(0);
    setCardRevealed(false);
    setRevealedBlanks({});
    setCardScore(0);
    setCardMissed([]);
    setCardDone(false);
  };

  const resetCardsSetup = () => {
    setCardSession(null);
    setCardIdx(0);
    setCardRevealed(false);
    setRevealedBlanks({});
    setCardScore(0);
    setCardMissed([]);
    setCardDone(false);
  };

  const currentQuizIndex =
    quizSession && !quizDone ? quizSession[quizIdx] : null;
  const currentQuiz =
    currentQuizIndex !== null ? GEOMETRY_DATA.quiz[currentQuizIndex] : null;

  const currentCard = useMemo(() => {
    if (!cardSession || cardDone) return null;
    const id = cardSession[cardIdx];
    return GEOMETRY_DATA.flashcards.find((c) => c.id === id) ?? null;
  }, [cardSession, cardDone, cardIdx]);

  const currentCloze = useMemo(
    () =>
      subMode === 'cloze' && currentCard
        ? buildGeometryFormulaCloze(currentCard.back)
        : { segments: [], blankCount: 0 },
    [subMode, currentCard],
  );

  const handleAnswerQuiz = (optIndex: number) => {
    if (selectedOpt !== null || currentQuiz === null || currentQuizIndex === null) return;
    setSelectedOpt(optIndex);
    if (optIndex === currentQuiz.correct) {
      setQuizScore((s) => s + 1);
    } else {
      setQuizMissed((prev) =>
        prev.includes(currentQuizIndex) ? prev : [...prev, currentQuizIndex],
      );
    }
  };

  const handleNextQuiz = () => {
    if (!quizSession) return;
    if (quizIdx + 1 >= quizSession.length) {
      setQuizDone(true);
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const handleGradeCard = (known: boolean) => {
    if (!currentCard || !cardSession) return;
    if (known) {
      setCardScore((s) => s + 1);
      setGeometryStatus(currentCard.qId, 'learned');
    } else {
      setCardMissed((prev) =>
        prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
      );
      setGeometryStatus(currentCard.qId, 'repeat');
    }
    setCardRevealed(false);
    setRevealedBlanks({});
    if (cardIdx + 1 >= cardSession.length) {
      setCardDone(true);
    } else {
      setCardIdx((i) => i + 1);
    }
  };

  return (
    <section className="mx-auto w-full max-w-[1240px] space-y-4">
      {/* Mode selector */}
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="apple-scroll -mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
            <div className="inline-flex">
              <GlassTabs
                aria-label="Режим тренажёра по аналитической геометрии"
                size="md"
                value={subMode}
                onValueChange={(v) => {
                  setSubMode(v as GeoTrainerSub);
                  resetCardsSetup();
                }}
                options={[
                  { value: 'quiz', label: `Блиц-тест (${GEOMETRY_DATA.quiz.length})` },
                  { value: 'cloze', label: `Пропуски (${clozeCards.length})` },
                  { value: 'proofs', label: `Доказательства (${allProofs.length})` },
                  { value: 'cards', label: `Карточки (${GEOMETRY_DATA.flashcards.length})` },
                  { value: 'weak', label: `Слабые (${weakQueue.activeIds.length})` },
                ]}
              />
            </div>
          </div>

          {subMode === 'quiz' ? (
            <div className="apple-scroll -mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
              <div className="inline-flex">
                <GlassTabs
                  aria-label="Диапазон вопросов теста"
                  size="sm"
                  value={quizRange}
                  onValueChange={(v) => {
                    setQuizRange(v);
                    resetQuizSetup();
                  }}
                  options={quizRanges}
                />
              </div>
            </div>
          ) : subMode !== 'weak' ? (
            <GlassTabs
              aria-label="Фильтр вопросов"
              size="sm"
              value={cardFilter}
              onValueChange={(v) => {
                setCardFilter(v as 'all' | 'repeat');
                resetCardsSetup();
              }}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'repeat', label: 'На повторении' },
              ]}
            />
          ) : null}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {subMode === 'quiz'
            ? 'Вопросы с выбором ответа и разбором формул. Ошибки можно сразу перепройти в конце раунда.'
            : subMode === 'cloze'
              ? 'Ключевые формулы и утверждения скрыты. Нажмите на пропуск, чтобы проверить себя, и оцените ответ.'
              : subMode === 'proofs'
                ? 'Соберите доказательство теоремы из перемешанных шагов в правильном логическом порядке.'
                : subMode === 'weak'
                  ? 'Разбор слабых мест: выберите только отмеченные «Повторить» или очередь из отмеченных и неизученных.'
                  : 'Короткие вопросы по билетам для активного вспоминания: откройте ответ и отметьте, нужно ли повторить.'}
        </p>
      </div>

      {/* WEAK SPOTS */}
      {subMode === 'weak' && (
        <WeakReviewSession
          subjectLabel="Аналитическая геометрия"
          emptyAllLearnedText="Все вопросы изучены"
          orderedIds={geometryIds}
          isMarked={isGeoMarked}
          isLearned={isGeoLearned}
          weakMode={weakMode}
          onWeakModeChange={setWeakMode}
          getItem={getWeakItem}
          onGrade={handleWeakGrade}
        />
      )}

      {/* PROOFS BUILDER */}
      {subMode === 'proofs' && (
        <ProofBuilderSession
          key={cardFilter}
          items={scopedProofs}
          label="Аналитическая геометрия · Собери доказательство"
          title="Собери доказательство по ангему"
          description="Расставьте перемешанные шаги доказательства в правильном порядке"
          onSolved={(item) => setTrainerResult('analytic-geometry', 'proof', item.id, 'done')}
          onMissed={(item) => {
            setTrainerResult('analytic-geometry', 'proof', item.id, 'repeat');
            setGeometryStatus(item.ticketId, 'repeat');
          }}
          onOpenTheory={(id) => navigateSubject('analytic-geometry', id, 'theory')}
        />
      )}

      {/* 1. BLITZ QUIZ */}
      {subMode === 'quiz' && (
        <>
          {!quizSession ? (
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
              <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                Блиц-тест по аналитической геометрии
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                В выбранном диапазоне: {scopedQuizIndices.length} вопросов (в случайном порядке).
              </p>
              <div className="mt-5">
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                  onClick={() => startQuiz()}
                >
                  Начать блиц-тест
                </GlassButton>
              </div>
            </div>
          ) : quizDone ? (
            <SessionSummaryCard
              title="Блиц-тест завершён"
              correctCount={quizScore}
              totalCount={quizSession.length}
              missedCount={quizMissed.length}
              onRetryMissed={
                quizMissed.length > 0 ? () => startQuiz(quizMissed) : undefined
              }
              onRestart={() => startQuiz()}
              onBackToSetup={resetQuizSetup}
            />
          ) : (
            currentQuiz && (
              <div className="space-y-4">
                <SessionProgressHeader
                  current={quizIdx}
                  total={quizSession.length}
                  correctCount={quizScore}
                  label="Аналитическая геометрия · Блиц-тест"
                  onExit={resetQuizSetup}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${quizRange}-${quizIdx}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="text-lg font-semibold leading-snug text-[var(--ink-primary)]">
                      <MathHtml html={currentQuiz.q} />
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2.5">
                      {currentQuiz.options.map((opt, idx) => {
                        const isPicked = selectedOpt === idx;
                        const isCorrect = idx === currentQuiz.correct;
                        const answered = selectedOpt !== null;

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={answered}
                            onClick={() => handleAnswerQuiz(idx)}
                            className={cn(
                              'apple-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors',
                              !answered &&
                                'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/55',
                              answered &&
                                isCorrect &&
                                'border-[var(--success)] bg-[var(--success-soft)]',
                              answered &&
                                isPicked &&
                                !isCorrect &&
                                'border-[var(--danger)] bg-[var(--danger-soft)]',
                              answered &&
                                !isPicked &&
                                !isCorrect &&
                                'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/40 opacity-65',
                            )}
                          >
                            <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-sheet)] text-xs font-bold text-[var(--ink-secondary)] ring-1 ring-[var(--border-hairline)]">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <div className="min-w-0 flex-1 text-[15px]">
                              <MathHtml html={opt} zoomableDiagrams={false} />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {selectedOpt !== null && (
                      <div className="mt-5 space-y-4">
                        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
                          <div className="mb-1 text-xs font-semibold text-[var(--accent-ink)]">
                            Пояснение
                          </div>
                          <MathHtml html={currentQuiz.exp} />
                        </div>

                        <div className="flex justify-end">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                            iconPosition="end"
                            icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                            onClick={handleNextQuiz}
                          >
                            {quizIdx + 1 >= quizSession.length
                              ? 'Показать итоги'
                              : 'Следующий вопрос'}
                          </GlassButton>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            )
          )}
        </>
      )}

      {/* 2. ACTIVE RECALL & CLOZE SESSIONS */}
      {(subMode === 'cards' || subMode === 'cloze') && (
        <>
          {!cardSession ? (
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                    {subMode === 'cloze'
                      ? 'Пропуски по формулам'
                      : 'Самопроверка по карточкам'}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {subMode === 'cloze'
                      ? `Доступно карточек с пропусками: ${scopedCardIds.length}`
                      : `Доступно карточек в выборке: ${scopedCardIds.length}`}
                  </p>
                </div>

                <GlassTabs
                  aria-label="Длина раунда"
                  size="sm"
                  value={roundSize}
                  onValueChange={(v) => setRoundSize(v as '10' | '20' | 'all')}
                  options={[
                    { value: '10', label: '10 шт.' },
                    { value: '20', label: '20 шт.' },
                    { value: 'all', label: 'Все' },
                  ]}
                />
              </div>

              <div className="mt-5">
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                  disabled={scopedCardIds.length === 0}
                  onClick={() => startCards()}
                >
                  {scopedCardIds.length === 0
                    ? 'Список «На повторении» пуст'
                    : 'Начать раунд'}
                </GlassButton>
              </div>
            </div>
          ) : cardDone ? (
            <SessionSummaryCard
              title={
                subMode === 'cloze'
                  ? 'Раунд с пропусками завершён'
                  : 'Раунд самопроверки завершён'
              }
              correctCount={cardScore}
              totalCount={cardSession.length}
              missedCount={cardMissed.length}
              onRetryMissed={
                cardMissed.length > 0 ? () => startCards(cardMissed) : undefined
              }
              onRestart={() => startCards()}
              onBackToSetup={resetCardsSetup}
            />
          ) : (
            currentCard && (
              <div className="space-y-4">
                <SessionProgressHeader
                  current={cardIdx}
                  total={cardSession.length}
                  correctCount={cardScore}
                  label={
                    subMode === 'cloze'
                      ? 'Аналитическая геометрия · Пропуски'
                      : 'Аналитическая геометрия · Карточки'
                  }
                  onExit={resetCardsSetup}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${subMode}-${currentCard.id}-${cardIdx}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                        К вопросу №{currentCard.qId}
                      </span>
                    </div>

                    <div className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">
                      <MathHtml html={currentCard.front} />
                    </div>

                    {subMode === 'cloze' ? (
                      <div className="mt-5 rounded-2xl border border-[var(--border-hairline)] p-3.5 sm:p-4">
                        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            Нажмите на пропуск, чтобы проверить формулу
                          </span>
                          {currentCloze.blankCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const openAll: Record<number, boolean> = {};
                                for (let i = 0; i < currentCloze.blankCount; i++) {
                                  openAll[i] = true;
                                }
                                setRevealedBlanks(openAll);
                              }}
                              className="font-semibold text-[var(--accent-ink)]"
                            >
                              Открыть все ({currentCloze.blankCount})
                            </button>
                          )}
                        </div>

                        {currentCloze.blankCount > 0 ? (
                          <div className="study-prose leading-[1.95]">
                            {currentCloze.segments.map((seg, i) => {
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
                          <MathHtml html={currentCard.back} />
                        )}
                      </div>
                    ) : (
                      cardRevealed && (
                        <div className="mt-5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 p-4">
                          <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                            Ответ
                          </div>
                          <MathHtml html={currentCard.back} />
                        </div>
                      )
                    )}

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                      {subMode === 'cards' && !cardRevealed ? (
                        <GlassButton
                          size="lg"
                          material="tinted"
                          className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                          iconPosition="start"
                          icon={<HugeiconsIcon icon={EyeIcon} />}
                          onClick={() => setCardRevealed(true)}
                        >
                          Показать ответ
                        </GlassButton>
                      ) : (
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#a34800] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={RefreshIcon} />}
                            onClick={() => handleGradeCard(false)}
                          >
                            На повтор
                          </GlassButton>
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#1f7a36] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                            onClick={() => handleGradeCard(true)}
                          >
                            Знаю
                          </GlassButton>
                        </div>
                      )}

                      <GlassButton
                        size="md"
                        iconPosition="start"
                        icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                        onClick={() =>
                          navigateSubject('analytic-geometry', currentCard.qId, 'theory')
                        }
                      >
                        Теория №{currentCard.qId}
                      </GlassButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            )
          )}
        </>
      )}
    </section>
  );
}
