import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import {
  SessionProgressHeader,
  SessionSummaryCard,
} from '@/components/trainers/TrainerSessionChrome';
import {
  evaluateProofOrder,
  getNextHintStep,
  shuffleProofIndices,
} from '@/lib/proofBuilder';
import type { ProofBuilderItem } from '@/lib/subjectTrainers';
import { cn } from '@/lib/utils';

type Size = '5' | '10' | 'all';

interface ProofBuilderSessionProps {
  items: readonly ProofBuilderItem[];
  label: string;
  title: string;
  description: string;
  onSolved?: (item: ProofBuilderItem) => void;
  onMissed?: (item: ProofBuilderItem) => void;
  onOpenTheory: (ticketId: number) => void;
  headerExtra?: ReactNode;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ProofBuilderSession({
  items,
  label,
  title,
  description,
  onSolved,
  onMissed,
  onOpenTheory,
  headerExtra,
}: ProofBuilderSessionProps) {
  const reduced = useReducedMotion();
  const [size, setSize] = useState<Size>('5');
  const [sessionItems, setSessionItems] = useState<ProofBuilderItem[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const [poolOrder, setPoolOrder] = useState<number[]>([]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState(false);

  const current = sessionItems && !done ? sessionItems[stepIdx] ?? null : null;

  const initItem = (item: ProofBuilderItem) => {
    setPoolOrder(shuffleProofIndices(item.steps.length));
    setPlaced([]);
    setChecked(false);
    setRevealedSolution(false);
  };

  const start = (custom?: ProofBuilderItem[]) => {
    const source = custom ?? shuffle(items);
    if (source.length === 0) {
      toast.info('В выбранном разделе нет доказательств для сборки');
      return;
    }
    const limit = custom !== undefined || size === 'all' ? source.length : Math.min(Number(size), source.length);
    const picked = source.slice(0, limit);
    setSessionItems(picked);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    initItem(picked[0]);
  };

  const resetSetup = () => {
    setSessionItems(null);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setPlaced([]);
    setPoolOrder([]);
    setChecked(false);
    setRevealedSolution(false);
  };

  if (!sessionItems) {
    return (
      <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">{title}</h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {description} · доступно: <strong className="tabular text-[var(--ink-primary)]">{items.length}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {headerExtra}
            <GlassTabs
              aria-label="Длина раунда"
              size="sm"
              value={size}
              onValueChange={(v) => setSize(v as Size)}
              options={[
                { value: '5', label: '5 шт.' },
                { value: '10', label: '10 шт.' },
                { value: 'all', label: 'Все' },
              ]}
            />
          </div>
        </div>
        <div className="mt-5">
          <GlassButton
            size="lg"
            material="tinted"
            className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
            disabled={items.length === 0}
            onClick={() => start()}
          >
            {items.length > 0 ? 'Начать раунд' : 'Нет доказательств в выборке'}
          </GlassButton>
        </div>
      </div>
    );
  }

  if (done || !current) {
    const retryPool = sessionItems.filter((item) => missedIds.includes(item.id));
    return (
      <SessionSummaryCard
        title="Раунд сборки доказательств завершён"
        correctCount={score}
        totalCount={sessionItems.length}
        missedCount={missedIds.length}
        onRetryMissed={retryPool.length ? () => start(retryPool) : undefined}
        onRestart={() => start()}
        onBackToSetup={resetSetup}
      />
    );
  }

  const totalSteps = current.steps.length;
  const availableSteps = poolOrder.filter((i) => !placed.includes(i));
  const evaluation = evaluateProofOrder(placed, totalSteps);

  const appendStep = (idx: number) => {
    setChecked(false);
    setPlaced((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const removeAt = (pos: number) => {
    setChecked(false);
    setPlaced((prev) => prev.filter((_, i) => i !== pos));
  };

  const moveStep = (pos: number, delta: -1 | 1) => {
    const target = pos + delta;
    if (target < 0 || target >= placed.length) return;
    setChecked(false);
    setPlaced((prev) => {
      const next = [...prev];
      [next[pos], next[target]] = [next[target], next[pos]];
      return next;
    });
  };

  const useHint = () => {
    const nextStep = getNextHintStep(placed, totalSteps);
    if (nextStep === null) return;
    setChecked(false);
    setPlaced((prev) => {
      const without = prev.filter((s) => s !== nextStep);
      without.splice(nextStep, 0, nextStep);
      return without;
    });
    toast.info(`Подставлен шаг ${nextStep + 1}`);
  };

  const checkOrder = () => {
    if (!evaluation.isComplete) {
      toast.info('Добавьте все шаги в доказательство');
      return;
    }
    setChecked(true);
    if (evaluation.allCorrect) {
      onSolved?.(current);
      toast.success('Порядок шагов верный!');
    } else {
      toast.warning(`На своих местах: ${evaluation.correctCount} из ${totalSteps}`);
    }
  };

  const showSolution = () => {
    setPlaced(Array.from({ length: totalSteps }, (_, i) => i));
    setChecked(true);
    setRevealedSolution(true);
  };

  const finishItem = (passed: boolean) => {
    if (passed) {
      setScore((s) => s + 1);
      onSolved?.(current);
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      onMissed?.(current);
    }
    if (stepIdx + 1 >= sessionItems.length) {
      setDone(true);
    } else {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      initItem(sessionItems[nextIdx]);
    }
  };

  return (
    <div className="space-y-4">
      <SessionProgressHeader
        current={stepIdx}
        total={sessionItems.length}
        correctCount={score}
        label={label}
        onExit={resetSetup}
      />

      <motion.div
        key={current.id}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="min-w-0 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
            {current.badge}
          </span>
          <span className="tabular">
            Собрано шагов: {placed.length} / {totalSteps}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold leading-snug text-[var(--ink-primary)] sm:text-lg">
          <MathHtml html={current.title} className="inline [&_p]:inline" />
        </h3>

        {current.statementHtml && (
          <div className="mt-3 min-w-0 rounded-2xl border-l-2 border-l-[var(--accent)] bg-[var(--accent-soft)]/45 px-3.5 py-3 text-sm">
            <MathHtml html={current.statementHtml} />
          </div>
        )}

        <div className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
            Ваша последовательность
          </h4>
          {placed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5 text-center text-xs text-[var(--ink-secondary)]">
              Нажимайте на шаги ниже, чтобы выстроить вывод или доказательство по порядку.
            </div>
          ) : (
            <ol className="list-none space-y-2 pl-0">
              {placed.map((originalIdx, pos) => {
                const isOk = checked && evaluation.correctPositions[pos];
                const isBad = checked && !evaluation.correctPositions[pos];
                return (
                  <li
                    key={`${originalIdx}-${pos}`}
                    className={cn(
                      'flex min-w-0 items-start gap-2 rounded-2xl border p-3 text-sm transition-colors',
                      isOk
                        ? 'border-[#1f7a36]/50 bg-[#1f7a36]/10'
                        : isBad
                          ? 'border-[#b42318]/50 bg-[#b42318]/10'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70',
                    )}
                  >
                    <span
                      className={cn(
                        'tabular mt-0.5 flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-md px-1 text-xs font-bold',
                        isOk
                          ? 'bg-[#1f7a36] text-white'
                          : isBad
                            ? 'bg-[#b42318] text-white'
                            : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
                      )}
                    >
                      {pos + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <MathHtml html={current.steps[originalIdx]} />
                    </div>
                    <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                      <button
                        type="button"
                        aria-label="Переместить шаг выше"
                        disabled={pos === 0}
                        onClick={() => moveStep(pos, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-[var(--ink-secondary)] disabled:opacity-35"
                      >
                        <HugeiconsIcon icon={ArrowUp01Icon} size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Переместить шаг ниже"
                        disabled={pos === placed.length - 1}
                        onClick={() => moveStep(pos, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-[var(--ink-secondary)] disabled:opacity-35"
                      >
                        <HugeiconsIcon icon={ArrowDown01Icon} size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Убрать шаг"
                        onClick={() => removeAt(pos)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-sheet)] text-[var(--ink-secondary)]"
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {availableSteps.length > 0 && (
          <div className="mt-5">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
              Доступные шаги (нажмите, чтобы добавить)
            </h4>
            <div className="space-y-2">
              {availableSteps.map((originalIdx) => (
                <button
                  key={originalIdx}
                  type="button"
                  onClick={() => appendStep(originalIdx)}
                  className="apple-press flex w-full min-w-0 items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-3 text-left text-sm transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/35"
                >
                  <span className="mt-0.5 inline-flex h-6 shrink-0 items-center rounded-md bg-[var(--surface-subtle)] px-2 text-xs font-semibold text-[var(--ink-secondary)]">
                    + Шаг
                  </span>
                  <div className="min-w-0 flex-1">
                    <MathHtml html={current.steps[originalIdx]} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {checked && evaluation.allCorrect ? (
              <GlassButton
                size="lg"
                material="tinted"
                className={cn(
                  'text-white',
                  revealedSolution ? 'bg-[#a34800]' : 'bg-[#1f7a36]',
                )}
                iconPosition="start"
                icon={<HugeiconsIcon icon={revealedSolution ? RefreshIcon : CheckmarkCircle02Icon} />}
                onClick={() => finishItem(!revealedSolution)}
              >
                {revealedSolution ? 'Дальше (на повтор)' : 'Дальше'}
              </GlassButton>
            ) : (
              <>
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  disabled={!evaluation.isComplete}
                  onClick={checkOrder}
                >
                  Проверить порядок
                </GlassButton>
                <GlassButton size="md" onClick={useHint}>
                  Подсказка
                </GlassButton>
                <GlassButton size="md" onClick={showSolution}>
                  Показать ответ
                </GlassButton>
              </>
            )}
          </div>

          <GlassButton
            size="md"
            iconPosition="start"
            icon={<HugeiconsIcon icon={BookOpen01Icon} />}
            onClick={() => onOpenTheory(current.ticketId)}
          >
            Теория №{current.ticketId}
          </GlassButton>
        </div>
      </motion.div>
    </div>
  );
}
