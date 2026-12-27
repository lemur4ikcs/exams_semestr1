import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { BookOpen01Icon, CheckmarkCircle02Icon, EyeIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { SessionProgressHeader, SessionSummaryCard } from '@/components/trainers/TrainerSessionChrome';
import { WeakReviewSession, type WeakReviewItem } from '@/components/trainers/WeakReviewSession';
import { OfficialAnswer } from '@/components/readers/CalculusExamReader';
import questions from '@/data/calculus-exam-questions.json';
import { type OfficialRating } from '@/lib/calculusOfficialProgress';
import { officialCalculusUrl } from '@/lib/calculusOfficialRoute';
import { buildWeakQueue, type WeakQueueMode } from '@/lib/weakQueue';
import { useStudy } from '@/store/useStudyStore';

const CalculusClozeTrainer = lazy(() =>
  import('@/components/trainers/CalculusOfficialSuite').then((m) => ({ default: m.CalculusClozeTrainer })),
);
const CalculusProofBuilderTrainer = lazy(() =>
  import('@/components/trainers/CalculusOfficialSuite').then((m) => ({ default: m.CalculusProofBuilderTrainer })),
);
const CalculusCardsTrainer = lazy(() =>
  import('@/components/trainers/CalculusOfficialSuite').then((m) => ({ default: m.CalculusCardsTrainer })),
);
const CalculusExamSimulator = lazy(() =>
  import('@/components/trainers/CalculusOfficialSuite').then((m) => ({ default: m.CalculusExamSimulator })),
);

type Props = { questionId?: number; legacySource?: number };
type CalcMode = 'recall' | 'cloze' | 'proof-builder' | 'cards' | 'exam' | 'weak';
type Scope = 'all' | 'repeat';
type Size = '10' | '20' | 'all';
type Round = { ids: number[]; index: number; score: number; missed: number[] };

const BASE_MODE_OPTIONS = [
  { value: 'recall', label: 'Самопроверка' },
  { value: 'cloze', label: 'Пропуски' },
  { value: 'proof-builder', label: 'Доказательства' },
  { value: 'cards', label: 'Карточки' },
  { value: 'exam', label: 'Экзамен' },
];

const byId = new Map(questions.map(q => [q.id, q]));
const OFFICIAL_IDS = questions.map(q => q.id);
const fresh = (ids: number[]): Round => ({ ids, index: 0, score: 0, missed: [] });
function shuffled(ids: number[]) {
  const values = [...ids];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export default function CalculusOfficialTrainer(props: Props) {
  // A new deep link always opens a concealed card in self-check, even after Back or a TOC selection.
  return <TrainerShell key={String(props.questionId) + ':' + String(props.legacySource)} {...props} />;
}

function TrainerShell({ questionId, legacySource }: Props) {
  const { officialRatings, setOfficialRating } = useStudy();
  const [mode, setMode] = useState<CalcMode>('recall');
  const [weakMode, setWeakMode] = useState<WeakQueueMode>('marked-only');

  const isMarked = useCallback(
    (id: number) => officialRatings[id] === 'repeat',
    [officialRatings],
  );

  const isLearned = useCallback(
    (id: number) => officialRatings[id] === 'known',
    [officialRatings],
  );

  const weakQueue = useMemo(
    () => buildWeakQueue(OFFICIAL_IDS, isMarked, isLearned, weakMode),
    [isMarked, isLearned, weakMode],
  );

  const modeOptions = useMemo(
    () => [
      ...BASE_MODE_OPTIONS,
      { value: 'weak', label: `Слабые (${weakQueue.activeIds.length})` },
    ],
    [weakQueue.activeIds.length],
  );

  const getWeakItem = useCallback(
    (id: number): WeakReviewItem | null => {
      const q = byId.get(id);
      if (!q) return null;
      return {
        id: q.id,
        badge: `Вопрос №${q.id}`,
        meta: q.status === 'partial' ? 'Есть пробелы в материалах' : undefined,
        title: q.title,
        isMarked: officialRatings[q.id] === 'repeat',
        answerHeading: 'Ответ',
        renderAnswer: () => <OfficialAnswer questionId={q.id} />,
        theoryLabel: `Теория №${q.id}`,
        onOpenTheory: () => {
          window.location.hash = officialCalculusUrl(q.id);
        },
      };
    },
    [officialRatings],
  );

  const handleWeakGrade = useCallback(
    (id: number, passed: boolean) => {
      setOfficialRating(id, passed ? 'known' : 'repeat');
    },
    [setOfficialRating],
  );

  return (
    <section aria-label="Тренажёры по математическому анализу" className="mx-auto w-full max-w-[1240px] space-y-4">
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-3 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-4">
        <div className="apple-scroll -mx-1 overflow-x-auto px-1 pb-0.5">
          <div className="inline-flex">
            <GlassTabs
              aria-label="Режим тренажёра по математическому анализу"
              size="md"
              value={mode}
              onValueChange={(v) => setMode(v as CalcMode)}
              options={modeOptions}
            />
          </div>
        </div>
        {mode === 'weak' && (
          <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Разбор слабых мест: выберите только отмеченные «Повторить» или очередь из отмеченных и неизученных.
          </p>
        )}
      </div>

      {mode === 'recall' && <RecallRound questionId={questionId} legacySource={legacySource} />}

      {mode === 'weak' && (
        <WeakReviewSession
          subjectLabel="Математический анализ"
          emptyAllLearnedText="Все вопросы изучены"
          orderedIds={OFFICIAL_IDS}
          isMarked={isMarked}
          isLearned={isLearned}
          weakMode={weakMode}
          onWeakModeChange={setWeakMode}
          getItem={getWeakItem}
          onGrade={handleWeakGrade}
        />
      )}

      {mode !== 'recall' && mode !== 'weak' && (
        <Suspense
          fallback={
            <p role="status" className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center text-sm text-[var(--ink-secondary)] shadow-[var(--sheet-shadow)]">
              Загружаем тренажёр…
            </p>
          }
        >
          {mode === 'cloze' && <CalculusClozeTrainer />}
          {mode === 'proof-builder' && <CalculusProofBuilderTrainer />}
          {mode === 'cards' && <CalculusCardsTrainer />}
          {mode === 'exam' && <CalculusExamSimulator />}
        </Suspense>
      )}
    </section>
  );
}

function RecallRound({ questionId, legacySource }: Props) {
  const { officialRatings, setOfficialRating } = useStudy();
  const reduced = useReducedMotion();
  const [scope, setScope] = useState<Scope>('all');
  const [size, setSize] = useState<Size>('10');
  const [round, setRound] = useState<Round | null>(() =>
    questionId !== undefined && byId.has(questionId) ? fresh([questionId]) : null);
  const [revealedId, setRevealedId] = useState<number | null>(null);
  const gradeLock = useRef<number | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const availableIds = useMemo(() => questions
    .filter(q => (legacySource === undefined || q.oldTickets[0] === legacySource)
      && (scope !== 'repeat' || officialRatings[q.id] === 'repeat'))
    .map(q => q.id), [legacySource, scope, officialRatings]);

  const current = round && byId.get(round.ids[round.index]);
  const shown = !!current && current.id === revealedId;

  function scrollToStart() {
    // Official answers can span several screens; do not leave the next prompt below the fold.
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }
  function start(custom?: number[]) {
    const pool = custom ?? shuffled(availableIds).slice(0, size === 'all' ? undefined : Number(size));
    if (!pool.length) return;
    setRound(fresh(pool));
    setRevealedId(null);
    gradeLock.current = null;
    scrollToStart();
  }
  function setup() {
    if (questionId !== undefined) window.location.hash = officialCalculusUrl(undefined, true, legacySource);
    setRound(null);
    setRevealedId(null);
    gradeLock.current = null;
    scrollToStart();
  }
  function grade(value: OfficialRating) {
    if (!current || !round || !shown || gradeLock.current === current.id) return;
    gradeLock.current = current.id;
    setOfficialRating(current.id, value);
    setRevealedId(null);
    setRound({ ...round, index: round.index + 1,
      score: round.score + Number(value === 'known'),
      missed: value === 'repeat' ? [...round.missed, current.id] : round.missed });
    scrollToStart();
  }

  return <div ref={top} className="space-y-4">
    <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-title text-base font-semibold text-[var(--ink-primary)]">Самопроверка · {questions.length} вопросов</h2>
        {!round && <GlassTabs aria-label="Фильтр самопроверки" size="sm" value={scope}
          onValueChange={v => setScope(v as Scope)} options={[{ value: 'all', label: 'Все' }, { value: 'repeat', label: 'На повторении' }]} />}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">Ответь на экзаменационный вопрос вслух и сверься с конспектом. Отметки сохраняются в этом браузере и синхронизируются при входе в аккаунт.</p>
    </div>

    {!round ? <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="type-title text-lg font-semibold text-[var(--ink-primary)]">Самопроверка по вопросам</h2>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">Доступно вопросов в выборке: {availableIds.length}</p></div>
        <GlassTabs aria-label="Длина раунда" size="sm" value={size} onValueChange={v => setSize(v as Size)}
          options={[{ value: '10', label: '10 шт.' }, { value: '20', label: '20 шт.' }, { value: 'all', label: 'Все' }]} />
      </div>
      <div className="mt-5"><GlassButton size="lg" material="tinted" className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
        disabled={!availableIds.length} onClick={() => start()}>{availableIds.length ? 'Начать раунд' : 'Список «На повторении» пуст'}</GlassButton></div>
    </div> : !current ? <SessionSummaryCard title="Раунд самопроверки завершён" correctCount={round.score}
      totalCount={round.ids.length} missedCount={round.missed.length}
      onRetryMissed={round.missed.length ? () => start(round.missed) : undefined}
      onRestart={() => start(questionId === undefined ? undefined : round.ids)} onBackToSetup={setup} />
    : <div className="space-y-4">
      <SessionProgressHeader current={round.index} total={round.ids.length} correctCount={round.score}
        label="Математический анализ · Самопроверка" onExit={setup} />
      <motion.div key={current.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : .22, ease: [.22, 1, .36, 1] }}
        className="min-w-0 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[26px] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">К вопросу №{current.id}</span>
          {current.status === 'partial' && <span>Есть пробелы в материалах</span>}
        </div>
        <h2 className="mt-4 text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl">{current.title}</h2>
        {shown && <div className="mt-5 min-w-0 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 px-2.5 py-4 sm:p-4">
          <h3 className="mb-1.5 text-xs font-semibold text-[var(--accent-ink)]">Ответ</h3>
          <OfficialAnswer questionId={current.id} />
        </div>}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
          {!shown ? <GlassButton size="lg" material="tinted" className="w-full justify-center bg-[#0071e3] text-white sm:w-auto"
            iconPosition="start" icon={<HugeiconsIcon icon={EyeIcon} />} onClick={() => setRevealedId(current.id)}>Показать ответ</GlassButton>
          : <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <GlassButton size="lg" material="tinted" className="justify-center bg-[#a34800] text-white"
              iconPosition="start" icon={<HugeiconsIcon icon={RefreshIcon} />} onClick={() => grade('repeat')}>На повтор</GlassButton>
            <GlassButton size="lg" material="tinted" className="justify-center bg-[#1f7a36] text-white"
              iconPosition="start" icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />} onClick={() => grade('known')}>Знаю</GlassButton>
          </div>}
          <GlassButton size="md" iconPosition="start" icon={<HugeiconsIcon icon={BookOpen01Icon} />}
            onClick={() => { window.location.hash = officialCalculusUrl(current.id); }}>Теория №{current.id}</GlassButton>
        </div>
      </motion.div>
    </div>}
  </div>;
}
