import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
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
import { CALCULUS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

type CalcTrainerTab = 'cards' | 'cloze' | 'proofs' | 'exam';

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

  const [tab, setTab] = useState<CalcTrainerTab>('cards');
  const [scope, setScope] = useState<string>('all');

  // Cards state
  const [cardFilter, setCardFilter] = useState<'all' | 'todo' | 'repeat'>('all');
  const [cardIdx, setCardIdx] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);

  // Cloze state
  const [clozeFilter, setClozeFilter] = useState<'all' | 'todo' | 'repeat'>('all');
  const [clozeIdx, setClozeIdx] = useState(0);
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});

  // Proofs state
  const [proofFilter, setProofFilter] = useState<'all' | 'todo'>('all');
  const [proofIdx, setProofIdx] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(0);

  // Mock Exam state
  const [examStarted, setExamStarted] = useState(false);
  const [examTicketId, setExamTicketId] = useState<number | null>(null);
  const [examSeconds, setExamSeconds] = useState(0);
  const [examPaused, setExamPaused] = useState(false);
  const [examOpenBlocks, setExamOpenBlocks] = useState<Record<number, boolean>>({});

  const studiedSet = useMemo(() => new Set(calculus.studiedTickets), [calculus.studiedTickets]);

  // Exam timer tick
  useEffect(() => {
    if (!examStarted || examPaused || tab !== 'exam') return;
    const id = window.setInterval(() => setExamSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [examStarted, examPaused, tab]);

  // Filtered Cards
  const cardsList = useMemo(() => {
    const scoped = CALCULUS_DATA.cardItems.filter((c) => matchScope(c.ticketId, scope, studiedSet));
    if (cardFilter === 'todo') {
      return scoped.filter((c) => !calculus.knownCards.includes(c.id));
    }
    if (cardFilter === 'repeat') {
      return scoped.filter((c) => calculus.repeatCards.includes(c.id));
    }
    return scoped;
  }, [scope, studiedSet, cardFilter, calculus.knownCards, calculus.repeatCards]);

  const activeCard = cardsList.length > 0 ? cardsList[cardIdx % cardsList.length] : null;

  // Filtered Cloze
  const clozeList = useMemo(() => {
    const scoped = CALCULUS_DATA.clozeItems.filter((c) => matchScope(c.ticketId, scope, studiedSet));
    if (clozeFilter === 'todo') {
      return scoped.filter((c) => !calculus.completedCloze.includes(c.id));
    }
    if (clozeFilter === 'repeat') {
      return scoped.filter((c) => calculus.repeatCloze.includes(c.id));
    }
    return scoped;
  }, [scope, studiedSet, clozeFilter, calculus.completedCloze, calculus.repeatCloze]);

  const activeCloze = clozeList.length > 0 ? clozeList[clozeIdx % clozeList.length] : null;
  const clozeParts = useMemo(
    () => (activeCloze ? parseClozeTemplate(activeCloze.template) : []),
    [activeCloze],
  );
  const totalBlanks = clozeParts.filter((p) => p.type === 'blank').length;

  // Filtered Proofs
  const proofsList = useMemo(() => {
    const scoped = CALCULUS_DATA.proofItems.filter((p) => matchScope(p.ticketId, scope, studiedSet));
    if (proofFilter === 'todo') {
      return scoped.filter((p) => !calculus.solvedProofs.includes(p.id));
    }
    return scoped;
  }, [scope, studiedSet, proofFilter, calculus.solvedProofs]);

  const activeProof = proofsList.length > 0 ? proofsList[proofIdx % proofsList.length] : null;

  // Exam pool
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
      throw new Error('empty pool');
    }
    setExamStarted(true);
    toast.success(`Вытянут билет №${picked.id}. Таймер запущен`);
  };

  return (
    <section className="mx-auto w-full max-w-[880px] space-y-5">
      {/* Unified trainer toolbar (48px row since GlassSelect is present) */}
      <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassTabs
            aria-label="Тренажёры по математическому анализу"
            size="lg"
            value={tab}
            onValueChange={(v) => setTab(v as CalcTrainerTab)}
            options={[
              { value: 'cards', label: 'Карточки' },
              { value: 'cloze', label: 'Пропуски' },
              { value: 'proofs', label: 'Доказательства' },
              { value: 'exam', label: 'Экзамен' },
            ]}
          />

          <GlassSelect
            label="Диапазон билетов"
            value={scope}
            onValueChange={(v) => {
              setScope(v ?? 'all');
              setCardIdx(0);
              setClozeIdx(0);
              setProofIdx(0);
              setCardRevealed(false);
              setRevealedBlanks({});
              setVisibleSteps(0);
            }}
            options={SCOPE_OPTIONS}
            className="w-full sm:w-[230px]"
          />
        </div>
      </div>

      {/* 1. FLASHCARDS */}
      {tab === 'cards' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <GlassTabs
              aria-label="Фильтр карточек"
              size="sm"
              value={cardFilter}
              onValueChange={(v) => {
                setCardFilter(v as 'all' | 'todo' | 'repeat');
                setCardIdx(0);
                setCardRevealed(false);
              }}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'todo', label: 'Осталось' },
                { value: 'repeat', label: 'Повтор' },
              ]}
            />
            <span className="tabular text-xs font-medium text-[var(--ink-secondary)]">
              Карточек в выборке: {cardsList.length}
            </span>
          </div>

          {!activeCard ? (
            <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-10 text-center shadow-[var(--sheet-shadow)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                В этой выборке карточек нет
              </p>
              <div className="mt-4 flex justify-center">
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
                key={activeCard.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                    Билет №{activeCard.ticketId} · {activeCard.promptTag || activeCard.label}
                  </span>
                  <span className="tabular">
                    {(cardIdx % cardsList.length) + 1} / {cardsList.length}
                  </span>
                </div>

                <div className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">
                  <MathHtml html={activeCard.prompt} />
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
                          Эталонная формулировка
                        </div>
                        <MathHtml html={activeCard.answerHtml} />
                      </div>

                      {activeCard.proof && activeCard.proof.steps.length > 0 && (
                        <div className="mt-4 subject-card-backdrop rounded-2xl p-2">
                          <GlassAccordion variant="tiles" collapsible>
                            <GlassAccordionItem value="card-proof">
                              <GlassAccordionTrigger>
                                <span className="text-sm font-semibold">
                                  {activeCard.proof.label || 'Доказательство'}
                                </span>
                              </GlassAccordionTrigger>
                              <GlassAccordionContent>
                                <ol className="space-y-2 pt-1 pl-0 list-none">
                                  {activeCard.proof.steps.map((s, i) => (
                                    <li
                                      key={i}
                                      className="flex items-start gap-2 rounded-xl bg-[var(--surface-sheet)]/85 p-2.5"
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
                          markCalculusCard(activeCard.id, 'known');
                          setCardRevealed(false);
                          setCardIdx((i) => i + 1);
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
                          markCalculusCard(activeCard.id, 'repeat');
                          setCardRevealed(false);
                          setCardIdx((i) => i + 1);
                        }}
                      >
                        Повторить
                      </GlassButton>
                      <GlassButton
                        size="md"
                        icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                        iconPosition="end"
                        onClick={() => {
                          setCardRevealed(false);
                          setCardIdx((i) => i + 1);
                        }}
                      >
                        Дальше
                      </GlassButton>
                    </div>
                  )}

                  <GlassButton
                    size="md"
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

      {/* 2. CLOZE (ПРОПУСКИ) */}
      {tab === 'cloze' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <GlassTabs
              aria-label="Фильтр пропусков"
              size="sm"
              value={clozeFilter}
              onValueChange={(v) => {
                setClozeFilter(v as 'all' | 'todo' | 'repeat');
                setClozeIdx(0);
                setRevealedBlanks({});
              }}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'todo', label: 'Осталось' },
                { value: 'repeat', label: 'Повтор' },
              ]}
            />
            <span className="tabular text-xs font-medium text-[var(--ink-secondary)]">
              Заданий: {clozeList.length}
            </span>
          </div>

          {!activeCloze ? (
            <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-10 text-center shadow-[var(--sheet-shadow)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                Все задания с пропусками в выборке выполнены
              </p>
              <div className="mt-4 flex justify-center">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  onClick={() => setClozeFilter('all')}
                >
                  Показать все
                </GlassButton>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCloze.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                    {activeCloze.label}
                  </span>
                  <span className="tabular">
                    {(clozeIdx % clozeList.length) + 1} / {clozeList.length}
                  </span>
                </div>

                <p className="mt-3 text-xs text-[var(--ink-secondary)]">
                  Вспомните пропущенный фрагмент и нажмите на него, чтобы проверить себя.
                </p>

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
                          'apple-press mx-1 inline-flex min-h-[34px] items-center rounded-xl border px-3 py-0.5 align-middle text-[0.95em] font-medium transition-colors',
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

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <GlassButton
                      size="md"
                      icon={<HugeiconsIcon icon={EyeIcon} />}
                      onClick={() => {
                        const allOpen: Record<number, boolean> = {};
                        for (let k = 0; k < totalBlanks; k++) allOpen[k] = true;
                        setRevealedBlanks(allOpen);
                      }}
                    >
                      Открыть все
                    </GlassButton>
                    <GlassButton
                      size="md"
                      material="tinted"
                      className="bg-[#248a3d] text-white"
                      icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                      onClick={() => {
                        markCalculusCloze(activeCloze.id, 'done');
                        setRevealedBlanks({});
                        setClozeIdx((i) => i + 1);
                      }}
                    >
                      Верно
                    </GlassButton>
                    <GlassButton
                      size="md"
                      material="tinted"
                      className="bg-[#b25000] text-white"
                      icon={<HugeiconsIcon icon={RefreshIcon} />}
                      onClick={() => {
                        markCalculusCloze(activeCloze.id, 'repeat');
                        setRevealedBlanks({});
                        setClozeIdx((i) => i + 1);
                      }}
                    >
                      Повторить
                    </GlassButton>
                  </div>

                  <GlassButton
                    size="md"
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
        </div>
      )}

      {/* 3. PROOFS (ДОКАЗАТЕЛЬСТВА) */}
      {tab === 'proofs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <GlassTabs
              aria-label="Фильтр доказательств"
              size="sm"
              value={proofFilter}
              onValueChange={(v) => {
                setProofFilter(v as 'all' | 'todo');
                setProofIdx(0);
                setVisibleSteps(0);
              }}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'todo', label: 'Неразобранные' },
              ]}
            />
            <span className="tabular text-xs font-medium text-[var(--ink-secondary)]">
              Доказательств: {proofsList.length}
            </span>
          </div>

          {!activeProof ? (
            <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-10 text-center shadow-[var(--sheet-shadow)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                Все доказательства в выборке разобраны
              </p>
              <div className="mt-4 flex justify-center">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
                  onClick={() => setProofFilter('all')}
                >
                  Показать все
                </GlassButton>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeProof.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
                    {activeProof.label}
                  </span>
                  <span className="tabular">
                    {(proofIdx % proofsList.length) + 1} / {proofsList.length}
                  </span>
                </div>

                {activeProof.statementHtml && (
                  <div className="mt-4 rounded-2xl border-l-[3px] border-l-[var(--accent)] bg-[var(--surface-subtle)] p-4">
                    <MathHtml html={activeProof.statementHtml} />
                  </div>
                )}

                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                    <span>Пошаговое восстановление доказательства</span>
                    <span className="tabular font-semibold">
                      Открыто шагов: {Math.min(visibleSteps, activeProof.steps.length)} /{' '}
                      {activeProof.steps.length}
                    </span>
                  </div>

                  {activeProof.steps.slice(0, visibleSteps).map((stepHtml, sIdx) => (
                    <motion.div
                      key={sIdx}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.26 }}
                      className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/65 p-3.5"
                    >
                      <span className="tabular mt-0.5 flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-xs font-bold text-[var(--on-accent)]">
                        {sIdx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <MathHtml html={stepHtml} />
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {visibleSteps < activeProof.steps.length ? (
                      <>
                        <GlassButton
                          size="md"
                          material="tinted"
                          className="bg-[#0071e3] text-white"
                          icon={<HugeiconsIcon icon={EyeIcon} />}
                          onClick={() => setVisibleSteps((n) => n + 1)}
                        >
                          Следующий шаг
                        </GlassButton>
                        <GlassButton
                          size="md"
                          onClick={() => setVisibleSteps(activeProof.steps.length)}
                        >
                          Показать всё
                        </GlassButton>
                      </>
                    ) : (
                      <GlassButton
                        size="md"
                        material="tinted"
                        className="bg-[#248a3d] text-white"
                        icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
                        onClick={() => {
                          toggleCalculusProofSolved(activeProof.id, true);
                          setVisibleSteps(0);
                          setProofIdx((i) => i + 1);
                          toast.success('Доказательство отмечено разобранным');
                        }}
                      >
                        Разобрано · дальше
                      </GlassButton>
                    )}

                    <GlassButton
                      size="md"
                      icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
                      iconPosition="end"
                      onClick={() => {
                        setVisibleSteps(0);
                        setProofIdx((i) => i + 1);
                      }}
                    >
                      Пропустить
                    </GlassButton>
                  </div>

                  <GlassButton
                    size="md"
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
        </div>
      )}

      {/* 4. MOCK EXAM (ПРОБНЫЙ ЭКЗАМЕН WITH GlassSlideToConfirm) */}
      {tab === 'exam' && (
        <div className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8">
          {!examStarted || !examTicket ? (
            <div className="mx-auto max-w-md space-y-5 py-4 text-center">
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
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-5">
                <div className="flex items-center gap-2.5">
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                    Экзаменационный билет №{examTicket.id}
                  </span>
                  <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                    <HugeiconsIcon icon={Timer01Icon} size={14} />
                    {formatSeconds(examSeconds)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <GlassButton
                    size="sm"
                    onClick={() => setExamPaused((p) => !p)}
                  >
                    {examPaused ? 'Продолжить' : 'Пауза'}
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    icon={<HugeiconsIcon icon={RefreshIcon} />}
                    onClick={() => drawExamTicket(examTicket.id)}
                  >
                    Другой билет
                  </GlassButton>
                </div>
              </div>

              <h2 className="type-title text-xl font-semibold text-[var(--ink-primary)] sm:text-2xl">
                {examTicket.title}
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  size="md"
                  material="tinted"
                  className="bg-[#0071e3] text-white"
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
                      ? 'bg-[#248a3d] text-white'
                      : 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-950',
                  )}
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
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-4"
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
                          className="apple-press min-h-[34px] rounded-full bg-[var(--surface-sheet)] px-3 text-xs font-semibold text-[var(--accent-ink)] ring-1 ring-[var(--accent-border)]"
                        >
                          {isOpen ? 'Скрыть' : 'Проверить'}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
                          {block.steps && block.steps.length > 0 ? (
                            <ol className="space-y-2 pl-0 list-none">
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
