import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  EyeIcon,
  RefreshIcon,
  Timer01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassSlideToConfirm, GlassTabs } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { OfficialAnswer } from '@/components/readers/CalculusExamReader';
import {
  SessionProgressHeader,
  SessionSummaryCard,
} from '@/components/trainers/TrainerSessionChrome';
import officialQuestions from '@/data/calculus-exam-questions.json';
import { CALCULUS_DATA } from '@/lib/calculusData';
import {
  formatOfficialBadge,
  mapCalculusToOfficial,
  matchOfficialScope,
  parseClozeTemplate,
} from '@/lib/calculusOfficialMap';
import { officialCalculusUrl } from '@/lib/calculusOfficialRoute';
import {
  evaluateProofOrder,
  getNextHintStep,
  shuffleProofIndices,
} from '@/lib/proofBuilder';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type Size = '5' | '10' | 'all';

const SCOPE_TABS = [
  { value: 'all', label: 'Все (1–95)' },
  { value: 'repeat', label: 'Не изученные' },
  { value: '1-25', label: '1–25' },
  { value: '26-50', label: '26–50' },
  { value: '51-75', label: '51–75' },
  { value: '76-95', label: '76–95' },
];

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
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

function ScopeAndSizeControls({
  scope,
  onScopeChange,
  size,
  onSizeChange,
  availableCount,
  onStart,
  title,
  description,
}: {
  scope: string;
  onScopeChange: (v: string) => void;
  size: Size;
  onSizeChange: (v: Size) => void;
  availableCount: number;
  onStart: () => void;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="type-title text-base font-semibold text-[var(--ink-primary)]">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">{description}</p>
          </div>
          <GlassTabs
            aria-label="Длина раунда"
            size="sm"
            value={size}
            onValueChange={(v) => onSizeChange(v as Size)}
            options={[
              { value: '5', label: '5 шт.' },
              { value: '10', label: '10 шт.' },
              { value: 'all', label: 'Все' },
            ]}
          />
        </div>

        <div className="apple-scroll -mx-1 mt-3 overflow-x-auto px-1 pb-1">
          <div className="inline-flex">
            <GlassTabs
              aria-label="Диапазон вопросов матанализа"
              size="sm"
              value={scope}
              onValueChange={onScopeChange}
              options={SCOPE_TABS}
            />
          </div>
        </div>
      </div>

      <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
        <p className="text-xs text-[var(--ink-secondary)]">
          Доступно заданий в выборке: <strong className="tabular text-[var(--ink-primary)]">{availableCount}</strong>
        </p>
        <div className="mt-4">
          <GlassButton
            size="lg"
            material="tinted"
            className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
            disabled={availableCount === 0}
            onClick={onStart}
          >
            {availableCount > 0 ? 'Начать раунд' : 'Нет заданий в выбранном диапазоне'}
          </GlassButton>
        </div>
      </div>
    </div>
  );
}

const MAPPED = mapCalculusToOfficial(officialQuestions, CALCULUS_DATA);

export function CalculusClozeTrainer() {
  const { calculus, officialRatings, markCalculusCloze } = useStudy();
  const reduced = useReducedMotion();
  const [scope, setScope] = useState('all');
  const [size, setSize] = useState<Size>('10');
  const [sessionIds, setSessionIds] = useState<string[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});

  const pool = useMemo(
    () =>
      MAPPED.cloze.filter((item) =>
        matchOfficialScope(item.officialIds, scope, officialRatings),
      ),
    [scope, officialRatings],
  );

  const current = useMemo(() => {
    if (!sessionIds || done) return null;
    const id = sessionIds[stepIdx];
    return MAPPED.cloze.find((x) => x.id === id) ?? null;
  }, [sessionIds, done, stepIdx]);

  const parts = useMemo(
    () => (current ? parseClozeTemplate(current.template) : []),
    [current],
  );
  const totalBlanks = parts.filter((p) => p.type === 'blank').length;
  const openBlanksCount = Object.values(revealedBlanks).filter(Boolean).length;

  const start = (customIds?: string[]) => {
    const source = customIds ?? shuffle(pool.map((x) => x.id));
    if (source.length === 0) return;
    const limit = customIds !== undefined || size === 'all' ? source.length : Math.min(Number(size), source.length);
    setSessionIds(source.slice(0, limit));
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setRevealedBlanks({});
  };

  const resetSetup = () => {
    setSessionIds(null);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setRevealedBlanks({});
  };

  const revealAll = () => {
    const next: Record<number, boolean> = {};
    for (const p of parts) {
      if (p.type === 'blank' && p.blankIndex !== undefined) next[p.blankIndex] = true;
    }
    setRevealedBlanks(next);
  };

  const grade = (passed: boolean) => {
    if (!current || !sessionIds) return;
    if (passed) {
      setScore((s) => s + 1);
      markCalculusCloze(current.id, 'done');
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      markCalculusCloze(current.id, 'repeat');
    }
    setRevealedBlanks({});
    if (stepIdx + 1 >= sessionIds.length) setDone(true);
    else setStepIdx((i) => i + 1);
  };

  if (!sessionIds) {
    return (
      <ScopeAndSizeControls
        title={`Формулы и определения с пропусками · ${MAPPED.cloze.length} заданий`}
        description={`Закрытые формулы и кванторы, привязанные к официальным вопросам №1–95. Выполнено: ${calculus.completedCloze.length} / ${MAPPED.cloze.length}.`}
        scope={scope}
        onScopeChange={setScope}
        size={size}
        onSizeChange={setSize}
        availableCount={pool.length}
        onStart={() => start()}
      />
    );
  }

  if (done || !current) {
    return (
      <SessionSummaryCard
        title="Раунд с пропусками завершён"
        correctCount={score}
        totalCount={sessionIds.length}
        missedCount={missedIds.length}
        onRetryMissed={missedIds.length ? () => start(missedIds) : undefined}
        onRestart={() => start()}
        onBackToSetup={resetSetup}
      />
    );
  }

  return (
    <div className="space-y-4">
      <SessionProgressHeader
        current={stepIdx}
        total={sessionIds.length}
        correctCount={score}
        label="Матанализ · Пропуски"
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
            {formatOfficialBadge(current.officialIds)}
          </span>
          <span className="tabular">Открыто пропусков: {openBlanksCount} / {totalBlanks}</span>
        </div>
        <h3 className="mt-3 text-base font-semibold leading-snug text-[var(--ink-primary)] sm:text-lg">
          {current.displayLabel}
        </h3>

        <div className="mt-4 min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/55 p-4 text-[15px] leading-[1.95] text-[var(--ink-primary)] sm:p-5">
          {parts.map((part, idx) => {
            if (part.type === 'text') {
              return <MathHtml key={idx} html={part.content} className="inline [&_p]:inline" />;
            }
            const bIdx = part.blankIndex ?? idx;
            const open = Boolean(revealedBlanks[bIdx]);
            if (open) {
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setRevealedBlanks((prev) => ({ ...prev, [bIdx]: false }))}
                  className="mx-1 inline-flex max-w-[calc(100%-0.5rem)] items-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 align-baseline text-[var(--accent-ink)]"
                >
                  <MathHtml html={part.content} className="inline" />
                </button>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Показать пропуск ${bIdx + 1}`}
                onClick={() => setRevealedBlanks((prev) => ({ ...prev, [bIdx]: true }))}
                className="apple-press mx-1 inline-flex min-h-[30px] min-w-[72px] items-center justify-center rounded-lg border border-dashed border-[var(--accent-border)] bg-[var(--surface-sheet)] px-2.5 py-0.5 align-baseline text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
              >
                ? ({bIdx + 1})
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {openBlanksCount < totalBlanks && (
              <GlassButton
                size="md"
                iconPosition="start"
                icon={<HugeiconsIcon icon={EyeIcon} />}
                onClick={revealAll}
              >
                Открыть все
              </GlassButton>
            )}
            <GlassButton
              size="md"
              material="tinted"
              className="bg-[#a34800] text-white"
              iconPosition="start"
              icon={<HugeiconsIcon icon={RefreshIcon} />}
              onClick={() => grade(false)}
            >
              На повтор
            </GlassButton>
            <GlassButton
              size="md"
              material="tinted"
              className="bg-[#1f7a36] text-white"
              iconPosition="start"
              icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
              onClick={() => grade(true)}
            >
              Знаю
            </GlassButton>
          </div>

          <GlassButton
            size="md"
            iconPosition="start"
            icon={<HugeiconsIcon icon={BookOpen01Icon} />}
            onClick={() => {
              window.location.hash = officialCalculusUrl(current.officialId);
            }}
          >
            Теория №{current.officialId}
          </GlassButton>
        </div>
      </motion.div>
    </div>
  );
}

export function CalculusProofBuilderTrainer() {
  const { calculus, officialRatings, toggleCalculusProofSolved } = useStudy();
  const reduced = useReducedMotion();
  const [scope, setScope] = useState('all');
  const [size, setSize] = useState<Size>('5');
  const [sessionIds, setSessionIds] = useState<string[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  // Proof-builder round state
  const [poolOrder, setPoolOrder] = useState<number[]>([]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState(false);

  const pool = useMemo(
    () =>
      MAPPED.proofs.filter(
        (item) =>
          item.steps.length >= 2 &&
          matchOfficialScope(item.officialIds, scope, officialRatings),
      ),
    [scope, officialRatings],
  );

  const current = useMemo(() => {
    if (!sessionIds || done) return null;
    const id = sessionIds[stepIdx];
    return MAPPED.proofs.find((x) => x.id === id) ?? null;
  }, [sessionIds, done, stepIdx]);

  const initItem = (id: string) => {
    const item = MAPPED.proofs.find((x) => x.id === id);
    if (!item) return;
    setPoolOrder(shuffleProofIndices(item.steps.length));
    setPlaced([]);
    setChecked(false);
    setRevealedSolution(false);
  };

  const start = (customIds?: string[]) => {
    const source = customIds ?? shuffle(pool.map((x) => x.id));
    if (source.length === 0) return;
    const limit = customIds !== undefined || size === 'all' ? source.length : Math.min(Number(size), source.length);
    const picked = source.slice(0, limit);
    setSessionIds(picked);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    initItem(picked[0]);
  };

  const resetSetup = () => {
    setSessionIds(null);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setPlaced([]);
    setPoolOrder([]);
    setChecked(false);
    setRevealedSolution(false);
  };

  if (!sessionIds) {
    return (
      <ScopeAndSizeControls
        title={`Собери доказательство · ${MAPPED.proofs.length} теорем`}
        description={`Расставьте перемешанные шаги доказательства в правильном логическом порядке. Собрано: ${calculus.solvedProofs.length} / ${MAPPED.proofs.length}.`}
        scope={scope}
        onScopeChange={setScope}
        size={size}
        onSizeChange={setSize}
        availableCount={pool.length}
        onStart={() => start()}
      />
    );
  }

  if (done || !current) {
    return (
      <SessionSummaryCard
        title="Раунд сборки доказательств завершён"
        correctCount={score}
        totalCount={sessionIds.length}
        missedCount={missedIds.length}
        onRetryMissed={missedIds.length ? () => start(missedIds) : undefined}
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
      toggleCalculusProofSolved(current.id, true);
      toast.success('Доказательство собрано верно!');
    } else {
      toast.warning(`Верно на своих местах: ${evaluation.correctCount} из ${totalSteps}`);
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
      toggleCalculusProofSolved(current.id, true);
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
    }
    if (stepIdx + 1 >= sessionIds.length) {
      setDone(true);
    } else {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      initItem(sessionIds[nextIdx]);
    }
  };

  return (
    <div className="space-y-4">
      <SessionProgressHeader
        current={stepIdx}
        total={sessionIds.length}
        correctCount={score}
        label="Матанализ · Собери доказательство"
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
            {formatOfficialBadge(current.officialIds)}
          </span>
          <span className="tabular">
            Собрано шагов: {placed.length} / {totalSteps}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold leading-snug text-[var(--ink-primary)] sm:text-lg">
          {current.displayLabel}
        </h3>

        {current.statementHtml && (
          <div className="mt-3 min-w-0 rounded-2xl border-l-2 border-l-[var(--accent)] bg-[var(--accent-soft)]/45 px-3.5 py-3 text-sm">
            <MathHtml html={current.statementHtml} />
          </div>
        )}

        {/* Placed steps */}
        <div className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
            Ваша последовательность
          </h4>
          {placed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5 text-center text-xs text-[var(--ink-secondary)]">
              Нажимайте на шаги ниже, чтобы выстроить доказательство по порядку.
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

        {/* Remaining shuffled steps */}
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
              <>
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
              </>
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
            onClick={() => {
              window.location.hash = officialCalculusUrl(current.officialId);
            }}
          >
            Теория №{current.officialId}
          </GlassButton>
        </div>
      </motion.div>
    </div>
  );
}

export function CalculusCardsTrainer() {
  const { calculus, officialRatings, markCalculusCard } = useStudy();
  const reduced = useReducedMotion();
  const [scope, setScope] = useState('all');
  const [size, setSize] = useState<Size>('10');
  const [sessionIds, setSessionIds] = useState<string[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const pool = useMemo(
    () =>
      MAPPED.cards.filter((item) =>
        matchOfficialScope(item.officialIds, scope, officialRatings),
      ),
    [scope, officialRatings],
  );

  const current = useMemo(() => {
    if (!sessionIds || done) return null;
    const id = sessionIds[stepIdx];
    return MAPPED.cards.find((x) => x.id === id) ?? null;
  }, [sessionIds, done, stepIdx]);

  const start = (customIds?: string[]) => {
    const source = customIds ?? shuffle(pool.map((x) => x.id));
    if (source.length === 0) return;
    const limit = customIds !== undefined || size === 'all' ? source.length : Math.min(Number(size), source.length);
    setSessionIds(source.slice(0, limit));
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setRevealed(false);
  };

  const resetSetup = () => {
    setSessionIds(null);
    setStepIdx(0);
    setScore(0);
    setMissedIds([]);
    setDone(false);
    setRevealed(false);
  };

  const grade = (known: boolean) => {
    if (!current || !sessionIds) return;
    if (known) {
      setScore((s) => s + 1);
      markCalculusCard(current.id, 'known');
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      markCalculusCard(current.id, 'repeat');
    }
    setRevealed(false);
    if (stepIdx + 1 >= sessionIds.length) setDone(true);
    else setStepIdx((i) => i + 1);
  };

  if (!sessionIds) {
    return (
      <ScopeAndSizeControls
        title={`Карточки определений и теорем · ${MAPPED.cards.length} шт.`}
        description={`Активное вспоминание формулировок по официальным вопросам №1–95. Изучено: ${calculus.knownCards.length} / ${MAPPED.cards.length}.`}
        scope={scope}
        onScopeChange={setScope}
        size={size}
        onSizeChange={setSize}
        availableCount={pool.length}
        onStart={() => start()}
      />
    );
  }

  if (done || !current) {
    return (
      <SessionSummaryCard
        title="Раунд карточек завершён"
        correctCount={score}
        totalCount={sessionIds.length}
        missedCount={missedIds.length}
        onRetryMissed={missedIds.length ? () => start(missedIds) : undefined}
        onRestart={() => start()}
        onBackToSetup={resetSetup}
      />
    );
  }

  return (
    <div className="space-y-4">
      <SessionProgressHeader
        current={stepIdx}
        total={sessionIds.length}
        correctCount={score}
        label="Матанализ · Карточки"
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
            {formatOfficialBadge(current.officialIds)}
          </span>
          <span>{current.promptTag || current.label}</span>
        </div>

        <div className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">
          <MathHtml html={current.prompt} />
        </div>

        {revealed && (
          <div className="mt-5 space-y-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 p-4">
            <h4 className="text-xs font-semibold text-[var(--accent-ink)]">Ответ</h4>
            <MathHtml html={current.answerHtml} />
            {current.proof && current.proof.steps.length > 0 && (
              <div className="pt-2">
                <GlassAccordion variant="tiles" collapsible defaultValue={[]}>
                  <GlassAccordionItem value="proof">
                    <GlassAccordionTrigger>
                      <span className="text-xs font-semibold">{current.proof.label || 'Доказательство'}</span>
                    </GlassAccordionTrigger>
                    <GlassAccordionContent>
                      <ol className="list-none space-y-2 pl-0 pt-1 text-sm">
                        {current.proof.steps.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="tabular mt-0.5 flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-ink)]">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <MathHtml html={s} />
                            </div>
                          </li>
                        ))}
                      </ol>
                    </GlassAccordionContent>
                  </GlassAccordionItem>
                </GlassAccordion>
              </div>
            )}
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
                onClick={() => grade(false)}
              >
                На повтор
              </GlassButton>
              <GlassButton
                size="lg"
                material="tinted"
                className="justify-center bg-[#1f7a36] text-white"
                iconPosition="start"
                icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                onClick={() => grade(true)}
              >
                Знаю
              </GlassButton>
            </div>
          )}

          <GlassButton
            size="md"
            iconPosition="start"
            icon={<HugeiconsIcon icon={BookOpen01Icon} />}
            onClick={() => {
              window.location.hash = officialCalculusUrl(current.officialId);
            }}
          >
            Теория №{current.officialId}
          </GlassButton>
        </div>
      </motion.div>
    </div>
  );
}

export function CalculusExamSimulator() {
  const [started, setStarted] = useState(false);
  const [pair, setPair] = useState<[number, number] | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [openAnswers, setOpenAnswers] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!started || paused) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [started, paused]);

  const drawPair = () => {
    const firstHalf = officialQuestions.filter((q) => q.id <= 47);
    const secondHalf = officialQuestions.filter((q) => q.id >= 48);
    const q1 = firstHalf[Math.floor(Math.random() * firstHalf.length)];
    const q2 = secondHalf[Math.floor(Math.random() * secondHalf.length)];
    setPair([q1.id, q2.id]);
    setSeconds(0);
    setPaused(false);
    setOpenAnswers({});
    return [q1.id, q2.id] as const;
  };

  const handleStart = async () => {
    const [a, b] = drawPair();
    setStarted(true);
    toast.success(`Вытянуты вопросы №${a} и №${b}. Таймер запущен`);
  };

  if (!started || !pair) {
    return (
      <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7">
        <h3 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
          Симулятор билета по матанализу
        </h3>
        <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Вытяните пару случайных официальных вопросов: один из первой половины курса (№1–47) и один из второй (№48–95). Ответы скрыты до вашей проверки.
        </p>
        <div className="mt-6 max-w-sm">
          <GlassSlideToConfirm onConfirm={handleStart}>
            Вытянуть билет
          </GlassSlideToConfirm>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-3 shadow-[var(--sheet-shadow)] sm:px-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <HugeiconsIcon icon={Timer01Icon} size={18} className="text-[var(--accent)]" />
          <span className="tabular text-base">{formatSeconds(seconds)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GlassButton size="sm" onClick={() => setPaused((p) => !p)}>
            {paused ? 'Продолжить' : 'Пауза'}
          </GlassButton>
          <GlassButton size="sm" onClick={drawPair}>
            Другой билет
          </GlassButton>
          <GlassButton
            size="sm"
            onClick={() => {
              setStarted(false);
              setPair(null);
            }}
          >
            Выйти
          </GlassButton>
        </div>
      </div>

      {pair.map((id, idx) => {
        const q = officialQuestions.find((x) => x.id === id);
        if (!q) return null;
        const isOpen = Boolean(openAnswers[id]);
        return (
          <article
            key={id}
            className="min-w-0 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
              <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                Вопрос {idx + 1} · №{q.id}
              </span>
              {q.status === 'partial' && <span>Есть пробелы в материалах</span>}
            </div>
            <h3 className="mt-3 text-lg font-semibold leading-snug text-[var(--ink-primary)]">
              {q.title}
            </h3>

            {isOpen && (
              <div className="mt-4 min-w-0 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/45 px-3 py-4 sm:p-4">
                <OfficialAnswer questionId={q.id} />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
              <GlassButton
                size="md"
                material={isOpen ? 'clear' : 'tinted'}
                className={cn(!isOpen && 'bg-[#0071e3] text-white')}
                iconPosition="start"
                icon={<HugeiconsIcon icon={EyeIcon} />}
                onClick={() => setOpenAnswers((prev) => ({ ...prev, [id]: !isOpen }))}
              >
                {isOpen ? 'Скрыть ответ' : 'Сверить ответ'}
              </GlassButton>
              <GlassButton
                size="md"
                iconPosition="start"
                icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                onClick={() => {
                  window.location.hash = officialCalculusUrl(q.id);
                }}
              >
                Теория №{q.id}
              </GlassButton>
            </div>
          </article>
        );
      })}
    </div>
  );
}
