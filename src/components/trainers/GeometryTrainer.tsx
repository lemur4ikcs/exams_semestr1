import { lazy, Suspense, useMemo, useState } from 'react';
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
import {
  SessionProgressHeader,
  SessionSummaryCard,
} from '@/components/trainers/TrainerSessionChrome';
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

const ExpressCheatSheet = lazy(() => import('@/components/trainers/ExpressCheatSheet'));

type GeoTrainerSub = 'quiz' | 'cards' | 'cheat';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function GeometryTrainer() {
  const { geometryStatuses, setGeometryStatus, navigateSubject } = useStudy();
  const [subMode, setSubMode] = useState<GeoTrainerSub>('quiz');

  // Blitz Quiz session state
  const [quizRange, setQuizRange] = useState<string>('all');
  const [quizSession, setQuizSession] = useState<number[] | null>(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizMissed, setQuizMissed] = useState<number[]>([]);
  const [quizDone, setQuizDone] = useState(false);

  // Active Recall Cards session state
  const [cardFilter, setCardFilter] = useState<'all' | 'repeat'>('all');
  const [roundSize, setRoundSize] = useState<'10' | '20' | 'all'>('10');
  const [cardSession, setCardSession] = useState<number[] | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);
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

  const scopedCardIds = useMemo(() => {
    const base =
      cardFilter === 'repeat'
        ? GEOMETRY_DATA.flashcards.filter((c) => geometryStatuses[c.qId] === 'repeat')
        : GEOMETRY_DATA.flashcards;
    return base.map((c) => c.id);
  }, [cardFilter, geometryStatuses]);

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
    setCardScore(0);
    setCardMissed([]);
    setCardDone(false);
  };

  const resetCardsSetup = () => {
    setCardSession(null);
    setCardIdx(0);
    setCardRevealed(false);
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
                onValueChange={(v) => setSubMode(v as GeoTrainerSub)}
                options={[
                  { value: 'quiz', label: `Блиц-тест (${GEOMETRY_DATA.quiz.length})` },
                  { value: 'cards', label: `Самопроверка (${GEOMETRY_DATA.flashcards.length})` },
                  { value: 'cheat', label: 'Шпаргалка' },
                ]}
              />
            </div>
          </div>

          {subMode === 'quiz' ? (
            <GlassTabs
              aria-label="Диапазон вопросов теста"
              className="max-[380px]:[&>button]:px-[clamp(4px,calc((100vw-276px)/10),12px)]"
              size="sm"
              value={quizRange}
              onValueChange={(v) => {
                setQuizRange(v);
                resetQuizSetup();
              }}
              options={quizRanges}
            />
          ) : subMode === 'cards' ? (
            <GlassTabs
              aria-label="Фильтр самопроверки"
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
            : subMode === 'cards'
              ? 'Короткие вопросы по билетам для активного вспоминания: откройте ответ и отметьте, нужно ли повторить.'
              : 'Компактный список ключевых формул и определений с режимом шторки для быстрого повторения перед аудиторией.'}
        </p>
      </div>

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

                    <div className="mt-4 grid gap-2.5">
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

      {/* 2. ACTIVE RECALL SESSION */}
      {subMode === 'cards' && (
        <>
          {!cardSession ? (
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                    Самопроверка по вопросам
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Доступно вопросов в выборке: {scopedCardIds.length}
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
              title="Раунд самопроверки завершён"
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
                  label="Аналитическая геометрия · Самопроверка"
                  onExit={resetCardsSetup}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentCard.id}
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

                    {cardRevealed && (
                      <div className="mt-5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 p-4">
                        <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                          Ответ
                        </div>
                        <MathHtml html={currentCard.back} />
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                      {!cardRevealed ? (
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

      {subMode === 'cheat' && (
        <Suspense
          fallback={
            <p
              role="status"
              className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center text-sm text-[var(--ink-secondary)] shadow-[var(--sheet-shadow)]"
            >
              Загружаем шпаргалку…
            </p>
          }
        >
          <ExpressCheatSheet subject="analytic-geometry" />
        </Suspense>
      )}
    </section>
  );
}
