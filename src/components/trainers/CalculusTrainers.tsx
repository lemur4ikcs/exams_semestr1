import { useEffect, useMemo, useState } from 'react';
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
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import {
  SessionProgressHeader,
  SessionSummaryCard,
} from '@/components/trainers/TrainerSessionChrome';
import { CALCULUS_DATA } from '@/lib/calculusData';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type CalcTrainerTab = 'cloze' | 'proofs' | 'cards' | 'exam';

const SCOPE_OPTIONS = [
  { value: 'all', label: 'Все билеты (1–76)' },
  { value: 'unstudied', label: 'Только неизученные' },
  { value: '1-15', label: 'Билеты 1–15' },
  { value: '16-30', label: 'Билеты 16–30' },
  { value: '31-45', label: 'Билеты 31–45' },
  { value: '46-60', label: 'Билеты 46–60' },
  { value: '61-76', label: 'Билеты 61–76' },
];

function matchScope(ticketId: number, scope: string, studiedSet: Set<number>): boolean {
  if (scope === 'all') return true;
  if (scope === 'unstudied') return !studiedSet.has(ticketId);
  const [a, b] = scope.split('-').map(Number);
  return ticketId >= a && ticketId <= b;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface ClozePart {
  type: 'text' | 'blank';
  content: string;
  blankIndex?: number;
}

function parseClozeTemplate(template: string): ClozePart[] {
  const parts: ClozePart[] = [];
  const re = /\[\[([\s\S]*?)\]\]/g;
  let last = 0;
  let blankIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template)) !== null) {
    if (m.index > last) {
      parts.push({ type: 'text', content: template.slice(last, m.index) });
    }
    parts.push({ type: 'blank', content: m[1].trim(), blankIndex: blankIndex++ });
    last = re.lastIndex;
  }
  if (last < template.length) {
    parts.push({ type: 'text', content: template.slice(last) });
  }
  return parts;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CalculusTrainers() {
  const {
    calculus,
    toggleCalculusStudied,
    markCalculusCard,
    markCalculusCloze,
    toggleCalculusProofSolved,
    navigateSubject,
  } = useStudy();

  const [tab, setTab] = useState<CalcTrainerTab>('cloze');
  const [scope, setScope] = useState<string>('all');
  const [roundSize, setRoundSize] = useState<'5' | '10' | 'all'>('10');
  const [onlyTodo, setOnlyTodo] = useState<'all' | 'todo' | 'repeat'>('all');

  // Unified session state for Cloze / Proofs / Cards
  const [sessionIds, setSessionIds] = useState<string[] | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [sessionDone, setSessionDone] = useState(false);

  // Per-item UI state
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);

  // Mock Exam state
  const [examStarted, setExamStarted] = useState(false);
  const [examTicketId, setExamTicketId] = useState<number | null>(null);
  const [examSeconds, setExamSeconds] = useState(0);
  const [examPaused, setExamPaused] = useState(false);
  const [examOpenBlocks, setExamOpenBlocks] = useState<Record<number, boolean>>({});

  const studiedSet = useMemo(() => new Set(calculus.studiedTickets), [calculus.studiedTickets]);

  useEffect(() => {
    if (!examStarted || examPaused || tab !== 'exam') return;
    const id = window.setInterval(() => setExamSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [examStarted, examPaused, tab]);

  const resetSession = () => {
    setSessionIds(null);
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealedBlanks({});
    setVisibleSteps(0);
    setCardRevealed(false);
  };

  // Pools per tab
  const availableIds = useMemo(() => {
    if (tab === 'cloze') {
      const base = CALCULUS_DATA.clozeItems.filter((c) =>
        matchScope(c.ticketId, scope, studiedSet),
      );
      if (onlyTodo === 'todo') return base.filter((c) => !calculus.completedCloze.includes(c.id)).map((c) => c.id);
      if (onlyTodo === 'repeat') return base.filter((c) => calculus.repeatCloze.includes(c.id)).map((c) => c.id);
      return base.map((c) => c.id);
    }
    if (tab === 'proofs') {
      const base = CALCULUS_DATA.proofItems.filter((p) =>
        matchScope(p.ticketId, scope, studiedSet),
      );
      if (onlyTodo === 'todo') return base.filter((p) => !calculus.solvedProofs.includes(p.id)).map((p) => p.id);
      return base.map((p) => p.id);
    }
    if (tab === 'cards') {
      const base = CALCULUS_DATA.cardItems.filter((c) =>
        matchScope(c.ticketId, scope, studiedSet),
      );
      if (onlyTodo === 'todo') return base.filter((c) => !calculus.knownCards.includes(c.id)).map((c) => c.id);
      if (onlyTodo === 'repeat') return base.filter((c) => calculus.repeatCards.includes(c.id)).map((c) => c.id);
      return base.map((c) => c.id);
    }
    return [];
  }, [tab, scope, studiedSet, onlyTodo, calculus]);

  const startSession = (customIds?: string[]) => {
    const pool = customIds ?? shuffle(availableIds);
    if (pool.length === 0) {
      toast.info('В выбранной выборке нет заданий');
      return;
    }
    const limit =
      customIds !== undefined || roundSize === 'all'
        ? pool.length
        : Math.min(Number(roundSize), pool.length);
    setSessionIds(pool.slice(0, limit));
    setStepIdx(0);
    setCorrectCount(0);
    setMissedIds([]);
    setSessionDone(false);
    setRevealedBlanks({});
    setVisibleSteps(0);
    setCardRevealed(false);
  };

  const currentId = sessionIds && !sessionDone ? sessionIds[stepIdx] : null;
  const activeCloze =
    tab === 'cloze' && currentId
      ? CALCULUS_DATA.clozeItems.find((c) => c.id === currentId) ?? null
      : null;
  const clozeParts = useMemo(
    () => (activeCloze ? parseClozeTemplate(activeCloze.template) : []),
    [activeCloze],
  );
  const totalBlanks = clozeParts.filter((p) => p.type === 'blank').length;

  const activeProof =
    tab === 'proofs' && currentId
      ? CALCULUS_DATA.proofItems.find((p) => p.id === currentId) ?? null
      : null;

  const activeCard =
    tab === 'cards' && currentId
      ? CALCULUS_DATA.cardItems.find((c) => c.id === currentId) ?? null
      : null;

  const finishStep = (id: string, passed: boolean) => {
    if (passed) {
      setCorrectCount((c) => c + 1);
      if (tab === 'cloze') markCalculusCloze(id, 'done');
      else if (tab === 'proofs') toggleCalculusProofSolved(id, true);
      else if (tab === 'cards') markCalculusCard(id, 'known');
    } else {
      setMissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (tab === 'cloze') markCalculusCloze(id, 'repeat');
      else if (tab === 'proofs') toggleCalculusProofSolved(id, false);
      else if (tab === 'cards') markCalculusCard(id, 'repeat');
    }

    setRevealedBlanks({});
    setVisibleSteps(0);
    setCardRevealed(false);

    if (sessionIds && stepIdx + 1 >= sessionIds.length) {
      setSessionDone(true);
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  // Exam helpers
  const examPool = useMemo(
    () => CALCULUS_DATA.tickets.filter((t) => matchScope(t.id, scope, studiedSet)),
    [scope, studiedSet],
  );
  const examTicket =
    CALCULUS_DATA.tickets.find((t) => t.id === examTicketId) ?? examPool[0] ?? null;

  const drawExamTicket = (excludeId?: number | null) => {
    if (examPool.length === 0) return null;
    const candidates =
      examPool.length > 1 && excludeId
        ? examPool.filter((t) => t.id !== excludeId)
        : examPool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setExamTicketId(pick.id);
    setExamOpenBlocks({});
    setExamSeconds(0);
    setExamPaused(false);
    return pick;
  };

  const handleStartExam = async () => {
    const picked = drawExamTicket(null);
    if (!picked) {
      toast.warning('В выбранном диапазоне нет доступных билетов');
      throw new Error('empty');
    }
    setExamStarted(true);
    toast.success(`Вытянут билет №${picked.id}. Таймер запущен`);
  };

  const tabMeta: Record<CalcTrainerTab, { title: string; desc: string }> = {
    cloze: {
      title: 'Пропуски в определениях и теоремах',
      desc: 'Вспомните скрытые формулы и кванторы, нажмите на пропуск для проверки и оцените свой ответ.',
    },
    proofs: {
      title: 'Пошаговый разбор доказательств',
      desc: 'Восстанавливайте доказательство шаг за шагом и отмечайте, какие теоремы дались уверенно.',
    },
    cards: {
      title: 'Формулировки определений и теорем',
      desc: 'Быстрая проверка точных формулировок из билетов с возможностью заглянуть в доказательство.',
    },
    exam: {
      title: 'Пробный экзамен по матанализу',
      desc: 'Случайный билет из выбранного диапазона с таймером и поэтапным открытием эталонных блоков.',
    },
  };

  return (
    <section className="mx-auto w-full max-w-[1240px] space-y-4">
      {/* Unified Header */}
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassTabs
            aria-label="Тренажёры по математическому анализу"
            size="lg"
            value={tab}
            onValueChange={(v) => {
              setTab(v as CalcTrainerTab);
              setOnlyTodo('all');
              resetSession();
            }}
            options={[
              { value: 'cloze', label: 'Пропуски' },
              { value: 'proofs', label: 'Док-ва' },
              { value: 'cards', label: 'Формулировки' },
              { value: 'exam', label: 'Экзамен' },
            ]}
          />

          <GlassSelect
            label="Диапазон билетов"
            value={scope}
            onValueChange={(v) => {
              setScope(v ?? 'all');
              resetSession();
            }}
            options={SCOPE_OPTIONS}
            className="w-full sm:w-[230px]"
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {tabMeta[tab].desc}
        </p>
      </div>

      {/* SESSION-BASED MODES: CLOZE, PROOFS, CARDS */}
      {tab !== 'exam' && (
        <>
          {!sessionIds ? (
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
                    {tabMeta[tab].title}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Доступно заданий в выборке: <strong className="tabular text-[var(--ink-primary)]">{availableIds.length}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <GlassTabs
                    aria-label="Фильтр выборки"
                    size="sm"
                    value={onlyTodo}
                    onValueChange={(v) => setOnlyTodo(v as 'all' | 'todo' | 'repeat')}
                    options={
                      tab === 'proofs'
                        ? [
                            { value: 'all', label: 'Все' },
                            { value: 'todo', label: 'Осталось' },
                          ]
                        : [
                            { value: 'all', label: 'Все' },
                            { value: 'todo', label: 'Осталось' },
                            { value: 'repeat', label: 'Повтор' },
                          ]
                    }
                  />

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
              </div>

              <div className="mt-5">
                <GlassButton
                  size="lg"
                  material="tinted"
                  className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                  disabled={availableIds.length === 0}
                  onClick={() => startSession()}
                >
                  {availableIds.length === 0 ? 'В выборке нет заданий' : 'Начать раунд'}
                </GlassButton>
              </div>
            </div>
          ) : sessionDone ? (
            <SessionSummaryCard
              title={`${tabMeta[tab].title} — итоги`}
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
            <div className="space-y-4">
              <SessionProgressHeader
                current={stepIdx}
                total={sessionIds.length}
                correctCount={correctCount}
                label={`Матанализ · ${tabMeta[tab].title}`}
                onExit={resetSession}
              />

              {/* CLOZE CARD */}
              {tab === 'cloze' && activeCloze && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeCloze.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                        {activeCloze.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const allOpen: Record<number, boolean> = {};
                          for (let k = 0; k < totalBlanks; k++) allOpen[k] = true;
                          setRevealedBlanks(allOpen);
                        }}
                        className="font-semibold text-[var(--accent-ink)]"
                      >
                        Открыть все ({totalBlanks})
                      </button>
                    </div>

                    <div className="study-prose mt-4 leading-[2.05]">
                      {clozeParts.map((part, i) => {
                        if (part.type === 'text') {
                          return (
                            <MathHtml
                              key={i}
                              html={part.content}
                              className="inline [&>p]:inline"
                              zoomableDiagrams={false}
                            />
                          );
                        }
                        const bIdx = part.blankIndex ?? i;
                        const isOpen = Boolean(revealedBlanks[bIdx]);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setRevealedBlanks((prev) => ({ ...prev, [bIdx]: !prev[bIdx] }))
                            }
                            className={cn(
                              'apple-press mx-1 inline-flex min-h-[38px] max-w-full items-center rounded-xl border px-3 py-0.5 align-middle text-[0.95em] font-medium transition-colors',
                              isOpen
                                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                                : 'border-dashed border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--accent-ink)]',
                            )}
                          >
                            {isOpen ? (
                              <MathHtml
                                html={part.content}
                                className="inline [&>p]:inline"
                                zoomableDiagrams={false}
                              />
                            ) : (
                              <span>Пропуск {bIdx + 1} · показать</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                        <GlassButton
                          size="lg"
                          material="tinted"
                          className="justify-center bg-[#a34800] text-white"
                          iconPosition="start"
                          icon={<HugeiconsIcon icon={RefreshIcon} />}
                          onClick={() => finishStep(activeCloze.id, false)}
                        >
                          На повтор
                        </GlassButton>
                        <GlassButton
                          size="lg"
                          material="tinted"
                          className="justify-center bg-[#1f7a36] text-white"
                          iconPosition="start"
                          icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                          onClick={() => finishStep(activeCloze.id, true)}
                        >
                          Верно
                        </GlassButton>
                      </div>

                      <GlassButton
                        size="md"
                        iconPosition="start"
                        icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                        onClick={() =>
                          navigateSubject('calculus', activeCloze.ticketId, 'theory')
                        }
                      >
                        Билет №{activeCloze.ticketId}
                      </GlassButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

              {/* PROOF CARD */}
              {tab === 'proofs' && activeProof && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeProof.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                        {activeProof.label}
                      </span>
                      <span className="tabular font-semibold">
                        Шагов: {Math.min(visibleSteps, activeProof.steps.length)} /{' '}
                        {activeProof.steps.length}
                      </span>
                    </div>

                    {activeProof.statementHtml && (
                      <div className="mt-4 rounded-2xl border-l-[3px] border-l-[var(--accent)] bg-[var(--surface-subtle)] p-4">
                        <MathHtml html={activeProof.statementHtml} />
                      </div>
                    )}

                    <div className="mt-4 space-y-2.5">
                      {activeProof.steps.slice(0, visibleSteps).map((stepHtml, sIdx) => (
                        <div
                          key={sIdx}
                          className="calc-proof-step calc-proof-trainer-step flex items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/65 p-3.5"
                        >
                          <span className="tabular mt-0.5 flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-xs font-bold text-[var(--on-accent)]">
                            {sIdx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <MathHtml html={stepHtml} />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
                      {visibleSteps < activeProof.steps.length ? (
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#0071e3] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={EyeIcon} />}
                            onClick={() => setVisibleSteps((n) => n + 1)}
                          >
                            Следующий шаг
                          </GlassButton>
                          <GlassButton
                            size="lg"
                            className="justify-center"
                            onClick={() => setVisibleSteps(activeProof.steps.length)}
                          >
                            Показать всё
                          </GlassButton>
                        </div>
                      ) : (
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#a34800] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={RefreshIcon} />}
                            onClick={() => finishStep(activeProof.id, false)}
                          >
                            Ещё повторить
                          </GlassButton>
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#1f7a36] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                            onClick={() => finishStep(activeProof.id, true)}
                          >
                            Разобрал
                          </GlassButton>
                        </div>
                      )}

                      <GlassButton
                        size="md"
                        iconPosition="start"
                        icon={<HugeiconsIcon icon={BookOpen01Icon} />}
                        onClick={() =>
                          navigateSubject('calculus', activeProof.ticketId, 'theory')
                        }
                      >
                        Билет №{activeProof.ticketId}
                      </GlassButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

              {/* STATEMENT CARD */}
              {tab === 'cards' && activeCard && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeCard.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                        Билет №{activeCard.ticketId} · {activeCard.promptTag || activeCard.label}
                      </span>
                    </div>

                    <div className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">
                      <MathHtml html={activeCard.prompt} />
                    </div>

                    {cardRevealed && (
                      <div className="mt-5 space-y-4">
                        <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 p-4">
                          <div className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                            Эталонная формулировка
                          </div>
                          <MathHtml html={activeCard.answerHtml} />
                        </div>

                        {activeCard.proof && activeCard.proof.steps.length > 0 && (
                          <div className="calc-proof-frame subject-card-backdrop rounded-2xl p-1.5">
                            <GlassAccordion variant="tiles" collapsible>
                              <GlassAccordionItem value="card-proof">
                                <GlassAccordionTrigger>
                                  <span className="text-sm font-semibold">
                                    {activeCard.proof.label || 'Доказательство'}
                                  </span>
                                </GlassAccordionTrigger>
                                <GlassAccordionContent>
                                  <ol className="list-none space-y-2 pl-0 pt-1">
                                    {activeCard.proof.steps.map((s, i) => (
                                      <li
                                        key={i}
                                        className="calc-proof-step flex items-start gap-2 rounded-xl bg-[var(--surface-sheet)]/85 p-2.5"
                                      >
                                        <span className="tabular text-xs font-bold text-[var(--accent-ink)]">
                                          {i + 1}.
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
                      {!cardRevealed ? (
                        <GlassButton
                          size="lg"
                          material="tinted"
                          className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
                          iconPosition="start"
                          icon={<HugeiconsIcon icon={EyeIcon} />}
                          onClick={() => setCardRevealed(true)}
                        >
                          Показать формулировку
                        </GlassButton>
                      ) : (
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#a34800] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={RefreshIcon} />}
                            onClick={() => finishStep(activeCard.id, false)}
                          >
                            На повтор
                          </GlassButton>
                          <GlassButton
                            size="lg"
                            material="tinted"
                            className="justify-center bg-[#1f7a36] text-white"
                            iconPosition="start"
                            icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                            onClick={() => finishStep(activeCard.id, true)}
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
                          navigateSubject('calculus', activeCard.ticketId, 'theory')
                        }
                      >
                        Билет №{activeCard.ticketId}
                      </GlassButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          )}
        </>
      )}

      {/* MOCK EXAM WITH GlassSlideToConfirm */}
      {tab === 'exam' && (
        <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-8">
          {!examStarted || !examTicket ? (
            <div className="mx-auto max-w-md space-y-5 py-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <HugeiconsIcon icon={Timer01Icon} size={28} />
              </div>
              <div>
                <h2 className="type-title text-xl font-semibold text-[var(--ink-primary)] sm:text-2xl">
                  Пробный экзамен по матанализу
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Вытяните случайный билет из выбранного диапазона ({examPool.length} шт.) и проверьте себя с таймером, постепенно открывая эталонные блоки ответа.
                </p>
              </div>

              <div className="pt-2">
                <GlassSlideToConfirm
                  size="md"
                  pendingLabel="Тянем билет…"
                  successLabel="Билет вытянут"
                  fillClassName="bg-[#0071e3]"
                  onConfirm={handleStartExam}
                >
                  Сдвиньте, чтобы начать экзамен
                </GlassSlideToConfirm>
              </div>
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

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  iconPosition="start"
                  icon={<HugeiconsIcon icon={EyeIcon} />}
                  onClick={() => {
                    const all: Record<number, boolean> = {};
                    examTicket.blocks.forEach((_, idx) => {
                      all[idx] = true;
                    });
                    setExamOpenBlocks(all);
                  }}
                >
                  Открыть весь билет
                </GlassButton>

                <GlassButton
                  size="md"
                  material="tinted"
                  className={cn(
                    calculus.studiedTickets.includes(examTicket.id)
                      ? 'bg-[#1f7a36] text-white'
                      : 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-950',
                  )}
                  iconPosition="start"
                  icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                  onClick={() => {
                    const next = !calculus.studiedTickets.includes(examTicket.id);
                    toggleCalculusStudied(examTicket.id, next);
                    if (next) toast.success(`Билет №${examTicket.id} отмечен изученным`);
                  }}
                >
                  {calculus.studiedTickets.includes(examTicket.id)
                    ? 'Изучено'
                    : 'Засчитать билет'}
                </GlassButton>
              </div>

              <div className="space-y-3">
                {examTicket.blocks.map((block, idx) => {
                  const isOpen = Boolean(examOpenBlocks[idx]);
                  return (
                    <div
                      key={idx}
                      data-calc-proof-exam={block.type === 'proof' || undefined}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-3.5 sm:p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">
                          {idx + 1}. {block.label || block.type}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExamOpenBlocks((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className="apple-press min-h-[36px] shrink-0 rounded-full bg-[var(--surface-sheet)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] ring-1 ring-[var(--accent-border)]"
                        >
                          {isOpen ? 'Скрыть' : 'Проверить'}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
                          {block.steps && block.steps.length > 0 ? (
                            <ol className="list-none space-y-2 pl-0">
                              {block.steps.map((step, sIdx) => (
                                <li key={sIdx} className="flex items-start gap-2">
                                  <span className="tabular text-xs font-bold text-[var(--accent-ink)]">
                                    {sIdx + 1}.
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <MathHtml html={step} />
                                  </div>
                                </li>
                              ))}
                            </ol>
                          ) : (
                            block.html && <MathHtml html={block.html} />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
