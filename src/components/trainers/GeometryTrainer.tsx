import { useMemo, useState } from 'react';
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
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type GeoTrainerSub = 'cards' | 'quiz';

export function GeometryTrainer() {
  const { geometryStatuses, setGeometryStatus, navigateSubject } = useStudy();
  const [subMode, setSubMode] = useState<GeoTrainerSub>('cards');

  // Flashcards state
  const [cardFilter, setCardFilter] = useState<'all' | 'repeat'>('all');
  const [cardIdx, setCardIdx] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);

  // Blitz Quiz state
  const [quizRange, setQuizRange] = useState<string>('all');
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const deck = useMemo(() => {
    if (cardFilter === 'repeat') {
      return GEOMETRY_DATA.flashcards.filter(
        (c) => geometryStatuses[c.qId] === 'repeat',
      );
    }
    return GEOMETRY_DATA.flashcards;
  }, [cardFilter, geometryStatuses]);

  const currentCard = deck.length > 0 ? deck[cardIdx % deck.length] : null;

  const quizRanges = useMemo(() => {
    const unique = Array.from(new Set(GEOMETRY_DATA.quiz.map((q) => q.range)));
    return [
      { value: 'all', label: 'Все' },
      ...unique.map((r) => ({ value: r, label: `№${r}` })),
    ];
  }, []);

  const quizItems = useMemo(() => {
    if (quizRange === 'all') return GEOMETRY_DATA.quiz;
    return GEOMETRY_DATA.quiz.filter((q) => q.range === quizRange);
  }, [quizRange]);

  const currentQuiz = quizItems[quizIdx] ?? null;

  const nextCard = () => {
    setCardRevealed(false);
    setCardIdx((i) => i + 1);
  };

  const resetQuiz = (range?: string) => {
    if (range !== undefined) setQuizRange(range);
    setQuizIdx(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  const handleAnswerQuiz = (optIndex: number) => {
    if (selectedOpt !== null || !currentQuiz) return;
    setSelectedOpt(optIndex);
    if (optIndex === currentQuiz.correct) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= quizItems.length) {
      setQuizDone(true);
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  return (
    <section className="mx-auto w-full max-w-[820px] space-y-5">
      <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassTabs
            aria-label="Режим тренажёра по аналитической геометрии"
            size="md"
            value={subMode}
            onValueChange={(v) => setSubMode(v as GeoTrainerSub)}
            options={[
              { value: 'cards', label: `Карточки (${GEOMETRY_DATA.flashcards.length})` },
              { value: 'quiz', label: `Блиц-тест (${GEOMETRY_DATA.quiz.length})` },
            ]}
          />

          {subMode === 'cards' ? (
            <GlassTabs
              aria-label="Фильтр карточек"
              size="sm"
              value={cardFilter}
              onValueChange={(v) => {
                setCardFilter(v as 'all' | 'repeat');
                setCardIdx(0);
                setCardRevealed(false);
              }}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'repeat', label: 'На повторении' },
              ]}
            />
          ) : (
            <GlassTabs
              aria-label="Диапазон вопросов теста"
              size="sm"
              value={quizRange}
              onValueChange={(v) => resetQuiz(v)}
              options={quizRanges}
            />
          )}
        </div>
      </div>

      {/* FLASHCARDS */}
      {subMode === 'cards' && (
        <>
          {!currentCard ? (
            <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-10 text-center shadow-[var(--sheet-shadow)]">
              <p className="text-base font-semibold text-[var(--ink-primary)]">
                Список «На повторении» пуст
              </p>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                Отметьте сложные вопросы кнопкой «Повторить» в теории или карточках.
              </p>
              <div className="mt-5 flex justify-center">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  onClick={() => setCardFilter('all')}
                >
                  Показать все карточки
                </GlassButton>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentCard.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                    Карточка {(cardIdx % deck.length) + 1} / {deck.length}
                  </span>
                  <span className="tabular">К вопросу №{currentCard.qId}</span>
                </div>

                <div className="mt-5 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">
                  <MathHtml html={currentCard.front} />
                </div>

                <AnimatePresence initial={false}>
                  {cardRevealed && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 p-4 sm:p-5">
                        <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                          Ответ
                        </div>
                        <MathHtml html={currentCard.back} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-5">
                  {!cardRevealed ? (
                    <GlassButton
                      size="md"
                      material="tinted"
                      className="bg-[#0071e3] text-white"
                      icon={<HugeiconsIcon icon={EyeIcon} />}
                      onClick={() => setCardRevealed(true)}
                    >
                      Показать ответ
                    </GlassButton>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="bg-[#248a3d] text-white"
                        icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                        onClick={() => {
                          setGeometryStatus(currentCard.qId, 'learned');
                          nextCard();
                        }}
                      >
                        Знаю
                      </GlassButton>
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="bg-[#b25000] text-white"
                        icon={<HugeiconsIcon icon={RefreshIcon} />}
                        onClick={() => {
                          setGeometryStatus(currentCard.qId, 'repeat');
                          nextCard();
                        }}
                      >
                        Повторить
                      </GlassButton>
                      <GlassButton
                        size="md"
                        icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                        iconPosition="end"
                        onClick={nextCard}
                      >
                        Дальше
                      </GlassButton>
                    </div>
                  )}

                  <GlassButton
                    size="md"
                    icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                    onClick={() =>
                      navigateSubject('analytic-geometry', currentCard.qId, 'theory')
                    }
                  >
                    Вопрос №{currentCard.qId}
                  </GlassButton>
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </>
      )}

      {/* BLITZ QUIZ */}
      {subMode === 'quiz' && (
        <>
          {quizDone || !currentQuiz ? (
            <div className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-8 text-center shadow-[var(--sheet-shadow)]">
              <div className="text-xs font-semibold text-[var(--accent-ink)]">
                Блиц-тест завершён
              </div>
              <div className="tabular type-display mt-2 text-4xl font-bold text-[var(--ink-primary)]">
                {quizScore} / {quizItems.length}
              </div>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {quizScore === quizItems.length
                  ? 'Безупречный результат.'
                  : 'Можно пройти ещё раз или вернуться к разбору теории.'}
              </p>
              <div className="mt-6 flex justify-center">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  icon={<HugeiconsIcon icon={RefreshIcon} />}
                  onClick={() => resetQuiz()}
                >
                  Пройти снова
                </GlassButton>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${quizRange}-${quizIdx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
              >
                <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                    Вопрос {quizIdx + 1} / {quizItems.length}
                  </span>
                  <span className="tabular font-semibold">
                    Верно: {quizScore}
                  </span>
                </div>

                <div className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)]">
                  <MathHtml html={currentQuiz.q} />
                </div>

                <div className="mt-5 grid gap-2.5">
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
                          'apple-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
                          !answered &&
                            'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/60',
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
                          <MathHtml html={opt} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence>
                  {selectedOpt !== null && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
                        <div className="mb-1 text-xs font-semibold text-[var(--accent-ink)]">
                          Пояснение
                        </div>
                        <MathHtml html={currentQuiz.exp} />
                      </div>

                      <div className="mt-5 flex justify-end">
                        <GlassButton
                          size="md"
                          material="tinted"
                          className="bg-[#0071e3] text-white"
                          icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                          iconPosition="end"
                          onClick={handleNextQuiz}
                        >
                          {quizIdx + 1 >= quizItems.length ? 'Итоги теста' : 'Следующий вопрос'}
                        </GlassButton>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </AnimatePresence>
          )}
        </>
      )}
    </section>
  );
}
