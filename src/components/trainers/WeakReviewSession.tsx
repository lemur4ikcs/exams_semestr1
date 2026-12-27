import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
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
import {
  buildWeakQueue,
  sliceWeakRound,
  type WeakQueueMode,
  type WeakRoundSize,
} from '@/lib/weakQueue';
import { cn } from '@/lib/utils';

function useCompactViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(max-width: 639px)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (event: MediaQueryListEvent) => setCompact(event.matches);
    setCompact(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return compact;
}

export interface WeakReviewItem {
  id: number;
  badge: string;
  meta?: string;
  title: string;
  isMarked: boolean;
  promptTitle?: string;
  promptHtml?: string;
  answerHeading?: string;
  renderAnswer: () => ReactNode;
  theoryLabel: string;
  onOpenTheory: () => void;
}

interface WeakReviewSessionProps {
  subjectLabel: string;
  emptyAllLearnedText: string;
  orderedIds: readonly number[];
  isMarked: (id: number) => boolean;
  isLearned: (id: number) => boolean;
  weakMode: WeakQueueMode;
  onWeakModeChange: (mode: WeakQueueMode) => void;
  getItem: (id: number) => WeakReviewItem | null;
  onGrade: (id: number, passed: boolean) => void;
}

export function WeakReviewSession({
  subjectLabel,
  emptyAllLearnedText,
  orderedIds,
  isMarked,
  isLearned,
  weakMode,
  onWeakModeChange,
  getItem,
  onGrade,
}: WeakReviewSessionProps) {
  const reduced = useReducedMotion();
  const isCompact = useCompactViewport();
  const topRef = useRef<HTMLDivElement>(null);

  const [roundSize, setRoundSize] = useState<WeakRoundSize>('5');
  const [sessionIds, setSessionIds] = useState<number[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedIds, setMissedIds] = useState<number[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const queue = useMemo(
    () => buildWeakQueue(orderedIds, isMarked, isLearned, weakMode),
    [orderedIds, isMarked, isLearned, weakMode],
  );

  const plannedCount = useMemo(
    () => sliceWeakRound(queue.activeIds, roundSize).length,
    [queue.activeIds, roundSize],
  );

  const scrollToTop = () => {
    requestAnimationFrame(() =>
      topRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }),
    );
  };

  const resetSession = () => {
    setSessionIds(null);
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealed(false);
    scrollToTop();
  };

  const startSession = (customIds?: number[]) => {
    const source =
      customIds !== undefined
        ? customIds
        : sliceWeakRound(queue.activeIds, roundSize);

    if (source.length === 0) {
      resetSession();
      return;
    }

    setSessionIds(source);
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealed(false);
    scrollToTop();
  };

  const currentItem = useMemo(() => {
    if (!sessionIds || sessionDone) return null;
    const id = sessionIds[stepIdx];
    return id !== undefined ? getItem(id) : null;
  }, [sessionIds, sessionDone, stepIdx, getItem]);

  const handleGrade = (passed: boolean) => {
    if (!currentItem || !sessionIds || !revealed) return;
    if (passed) {
      setCorrectCount((c) => c + 1);
    } else {
      setMissedIds((prev) =>
        prev.includes(currentItem.id) ? prev : [...prev, currentItem.id],
      );
    }
    onGrade(currentItem.id, passed);
    setRevealed(false);

    if (stepIdx + 1 >= sessionIds.length) {
      setSessionDone(true);
    } else {
      setStepIdx((i) => i + 1);
    }
    scrollToTop();
  };

  const showMarkedEmpty =
    weakMode === 'marked-only' && queue.markedIds.length === 0;

  return (
    <div ref={topRef} className="space-y-4">
      {!sessionIds ? (
        <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                Разбор слабых мест
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                {weakMode === 'marked-only'
                  ? queue.markedIds.length === 0
                    ? 'Отмечено на повторение: 0'
                    : `Отмечено на повторение: ${queue.markedIds.length} · В раунде будет ${plannedCount} шт. (без добавления неизученных)`
                  : queue.combinedIds.length === 0
                    ? emptyAllLearnedText
                    : `В очереди: ${queue.combinedIds.length} (отмеченных: ${queue.markedIds.length}, неизученных: ${queue.unlearnedIds.length}) · В раунде будет ${plannedCount} шт.`}
              </p>
            </div>

            <GlassTabs
              aria-label="Длина раунда"
              size="sm"
              value={roundSize}
              onValueChange={(v) => setRoundSize(v as WeakRoundSize)}
              options={[
                { value: '5', label: '5 шт.' },
                { value: '10', label: '10 шт.' },
                { value: 'all', label: 'Все' },
              ]}
            />
          </div>

          <div className={cn('mt-4', isCompact ? 'w-full' : 'max-w-full')}>
            <GlassTabs
              key={isCompact ? 'vertical' : 'horizontal'}
              aria-label="Режим слабых мест"
              size="sm"
              orientation={isCompact ? 'vertical' : 'horizontal'}
              className={isCompact ? 'w-full' : undefined}
              value={weakMode}
              onValueChange={(v) => {
                onWeakModeChange(v as WeakQueueMode);
                resetSession();
              }}
              options={[
                {
                  value: 'marked-only',
                  label: `Только отмеченные (${queue.markedIds.length})`,
                },
                {
                  value: 'marked-and-unlearned',
                  label: 'Отмеченные и неизученные',
                },
              ]}
            />
          </div>

          {showMarkedEmpty && (
            <div
              role="status"
              className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/70 px-4 py-3.5 text-sm text-[var(--ink-primary)]"
            >
              <div className="font-semibold">Отметь билет на повторение</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Нажмите «Повторить» в теории, шпаргалке или тренажёре, чтобы добавить сюда нужные вопросы — или переключитесь на режим «Отмеченные и неизученные».
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <GlassButton
              size="lg"
              material="tinted"
              className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
              disabled={queue.activeIds.length === 0}
              onClick={() => startSession()}
            >
              {queue.activeIds.length > 0
                ? 'Начать раунд'
                : weakMode === 'marked-only'
                  ? 'Нет отмеченных'
                  : emptyAllLearnedText}
            </GlassButton>
          </div>
        </div>
      ) : sessionDone ? (
        <SessionSummaryCard
          title="Разбор слабых мест завершён"
          correctCount={correctCount}
          totalCount={sessionIds.length}
          missedCount={missedIds.length}
          onRetryMissed={
            missedIds.length > 0 ? () => startSession(missedIds) : undefined
          }
          onRestart={() =>
            queue.activeIds.length > 0 ? startSession() : resetSession()
          }
          onBackToSetup={resetSession}
        />
      ) : (
        currentItem && (
          <div className="space-y-4">
            <SessionProgressHeader
              current={stepIdx}
              total={sessionIds.length}
              correctCount={correctCount}
              label={`${subjectLabel} · Слабые`}
              onExit={resetSession}
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={`${weakMode}-${currentItem.id}-${stepIdx}`}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{
                  duration: reduced ? 0 : 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="min-w-0 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                      {currentItem.badge}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 font-semibold',
                        currentItem.isMarked
                          ? 'bg-[#a34800]/12 text-[#a34800] dark:bg-[#ff9f0a]/18 dark:text-[#ffb340]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]',
                      )}
                    >
                      {currentItem.isMarked ? 'На повторении' : 'Не изучен'}
                    </span>
                  </div>
                  {currentItem.meta && (
                    <span className="tabular">{currentItem.meta}</span>
                  )}
                </div>

                <h2 className="type-title mt-3 text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
                  {currentItem.title}
                </h2>

                {currentItem.promptHtml && (
                  <div className="mt-4 rounded-2xl bg-[var(--surface-subtle)] p-4">
                    <div className="mb-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                      {currentItem.promptTitle ?? 'Проверьте себя по пунктам'}
                    </div>
                    <MathHtml html={currentItem.promptHtml} />
                  </div>
                )}

                {revealed && (
                  <div className="mt-4 min-w-0 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/45 px-3 py-4 sm:p-4">
                    <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                      {currentItem.answerHeading ?? 'Ответ'}
                    </div>
                    {currentItem.renderAnswer()}
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                  {!revealed ? (
                    <GlassButton
                      size="lg"
                      material="tinted"
                      className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                      iconPosition="start"
                      icon={<HugeiconsIcon icon={EyeIcon} />}
                      onClick={() => setRevealed(true)}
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
                        onClick={() => handleGrade(false)}
                      >
                        На повтор
                      </GlassButton>
                      <GlassButton
                        size="lg"
                        material="tinted"
                        className="justify-center bg-[#1f7a36] text-white"
                        iconPosition="start"
                        icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                        onClick={() => handleGrade(true)}
                      >
                        Знаю
                      </GlassButton>
                    </div>
                  )}

                  <GlassButton
                    size="md"
                    iconPosition="start"
                    icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                    onClick={currentItem.onOpenTheory}
                  >
                    {currentItem.theoryLabel}
                  </GlassButton>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )
      )}
    </div>
  );
}
