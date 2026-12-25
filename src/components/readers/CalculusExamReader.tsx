import { AppearancePopover } from '@/components/AppearancePopover';
import { useEffect, useRef, useState } from 'react';
import { MathHtml } from '@/components/MathHtml';
import questionsJson from '@/data/calculus-exam-questions.json';
import { CALCULUS_DATA } from '@/lib/datasets';
import { readOfficialRatings, writeOfficialRatings, pickOfficialRecall, OFFICIAL_RATINGS_KEY, OFFICIAL_RATINGS_CHANGED, type OfficialRating } from '@/lib/calculusOfficialProgress';
import { officialCalculusUrl } from '@/lib/calculusOfficialRoute';
import CalculusExamRecall from './CalculusExamRecall';

type Question = {
  id: number;
  page: number;
  title: string;
  status: 'full' | 'partial';
  oldTickets: number[];
  lecturePages: number[];
  notes: string;
  missing: string;
  supplements: { pages: number[]; html: string }[];
};

const questions = questionsJson as Question[];
const allQuestionIds = questions.map(q => q.id);
const textLink = 'inline-flex min-h-11 items-center font-semibold text-[var(--accent-ink)] underline decoration-[var(--border-strong)] underline-offset-4';
const sheet = 'min-w-0 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8';
const small = 'text-sm leading-relaxed text-[var(--ink-secondary)]';
const normalize = (text: string) => text.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
const byLegacyId = new Map(CALCULUS_DATA.tickets.map(ticket => [ticket.id, ticket]));
// These ranges are explicitly identified in the corresponding catalog notes.
const directionBlocks: Partial<Record<number, readonly number[]>> = {
  17: [0, 1], 18: [2, 3], 20: [0, 1], 21: [2, 3],
};

function Coverage({ partial }: { partial: boolean }) {
  return <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">{partial ? 'Есть пробелы' : 'Материал найден'}</span>;
}

// Keep original blocks and proof steps intact. Related sources stay collapsed.
function SourceExcerpt({ id, primary, blockIndices }: { id: number; primary: boolean; blockIndices?: readonly number[] }) {
  const [open, setOpen] = useState(primary);
  const ticket = byLegacyId.get(id);
  if (!ticket) return null;
  const title = ticket.title.replace(/^\s*\d+[.)]\s*/, '');
  return <details open={open} onToggle={event => setOpen(event.currentTarget.open)}
    className="min-w-0 rounded-xl border border-[var(--border-hairline)] px-2.5 sm:px-4">
    <summary className="cursor-pointer py-3 leading-relaxed">
      <span className="font-semibold">{blockIndices ? 'Фрагмент по вопросу' : primary ? 'Основной материал' : 'Связанный материал'}</span>
      <span className="mt-1 block pl-1 text-sm text-[var(--ink-secondary)]">{title}</span>
    </summary>
    {open && <div className="space-y-4 pb-4">
      {ticket.blocks.filter((_, i) => !blockIndices || blockIndices.includes(i)).map((block, i) => <section key={i} className="min-w-0 border-t border-[var(--border-hairline)] pt-3">
        {block.label && <h3 className="mb-2 text-sm font-semibold text-[var(--accent-ink)]">{block.label}</h3>}
        {block.type === 'proof' && block.steps?.length
          ? <ol className="list-decimal space-y-2 pl-5">{block.steps.map((step, j) => <li key={j} className="min-w-0"><MathHtml html={step} zoomableDiagrams={false} /></li>)}</ol>
          : block.html && <MathHtml html={block.html} zoomableDiagrams={false} />}
      </section>)}
    </div>}
  </details>;
}

export default function CalculusExamReader({ questionId, legacySource, recall = false }: { questionId?: number; legacySource?: number; recall?: boolean }) {
  const base = officialCalculusUrl(undefined, recall, legacySource);
  const url = (id: number, practice = false) => officialCalculusUrl(id, practice, legacySource);
  const [ratings, setRatings] = useState(readOfficialRatings);
  const [saveError, setSaveError] = useState(false);
  const [onlyRepeat, setOnlyRepeat] = useState(false);
  const [query, setQuery] = useState('');
  const [onlyPartial, setOnlyPartial] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const listY = useRef(0);
  const practiceQueue = useRef<number[]>(allQuestionIds);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = questions.findIndex(q => q.id === questionId);
  const question = questions[index];
  const needle = normalize(query).replace(/^№\s*/, '');
  const filtered = questions.filter(q =>
    (legacySource === undefined || q.oldTickets[0] === legacySource) &&
    (!onlyPartial || q.status === 'partial') &&
    (!onlyRepeat || ratings[q.id] === 'repeat') &&
    (!needle || (/^\d+$/.test(needle) ? q.id === Number(needle) : normalize(q.title).includes(needle))),
  );
  const knownCount = questions.filter(q => ratings[q.id] === 'known').length;
  const repeatCount = questions.filter(q => ratings[q.id] === 'repeat').length;
  const next = questions[index + 1];
  const previous = index > 0 ? questions[index - 1] : undefined;
  const pool = practiceQueue.current.includes(questionId ?? -1) ? practiceQueue.current : allQuestionIds;
  const practiceIndex = pool.indexOf(questionId ?? -1);
  const practicePrevious = pool[practiceIndex - 1];
  const practiceNext = pool[practiceIndex + 1];
  const randomRecall = (ids: number[], current?: number) => {
    const id = pickOfficialRecall(ids, ratings, current);
    if (id !== undefined) window.location.hash = url(id, true);
  };
  const rate = (id: number, value: OfficialRating) => {
    const updated = { ...ratings, [id]: value };
    setRatings(updated);
    setSaveError(!writeOfficialRatings(updated));
  };
  useEffect(() => {
    const pane = scroller.current;
    if (pane) pane.scrollTop = questionId === undefined ? listY.current : 0;
    heading.current?.focus({ preventScroll: true });
  }, [questionId, recall, legacySource]);

  useEffect(() => {
    const refresh = () => setRatings(readOfficialRatings());
    const onStorage = (event: StorageEvent) => {
      if (event.key === OFFICIAL_RATINGS_KEY || event.key === null) refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(OFFICIAL_RATINGS_CHANGED, refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(OFFICIAL_RATINGS_CHANGED, refresh);
    };
  }, []);

  return (
    <div ref={scroller} onScroll={e => { if (questionId === undefined) listY.current = e.currentTarget.scrollTop; }}
      className="apple-ambient-bg apple-scroll h-dvh overflow-y-auto overscroll-contain text-[var(--ink-primary)]">
      <main className="mx-auto w-full max-w-[920px] px-2 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-[calc(.6rem+env(safe-area-inset-top,0px))] sm:px-5 sm:pt-4">
        <nav aria-label="Навигация по вопросам" className="mb-2 flex flex-wrap items-center gap-x-5 px-2 text-sm sm:mb-4">
          <a className={textLink} href="#/">← На главную</a>
          {questionId !== undefined && <a className={textLink} href={base}>К списку вопросов</a>}
          <span className="flex flex-wrap gap-x-4">
            <a className={textLink} aria-current={!recall ? 'page' : undefined} href={officialCalculusUrl(questionId, false, legacySource)}>Теория</a>
            <a className={textLink} aria-current={recall ? 'page' : undefined} href={officialCalculusUrl(questionId, true, legacySource)}>Самопроверка</a>
          </span>
          <AppearancePopover className="ml-auto" />
        </nav>

        {saveError && <p role="status" className={'mb-2 ' + small}>Не удалось сохранить отметки в браузере. Они действуют только пока открыт этот раздел.</p>}
        {questionId === undefined ? (
          <section className={sheet}>
            <p className={small}>Математический анализ · Первый семестр</p>
            <h1 tabIndex={-1} ref={heading} className="type-title mt-2 text-2xl font-semibold sm:text-3xl">{questions.length} вопросов экзамена</h1>
            <p className={'mt-2 ' + small}>Единый список в экзаменационном порядке. Теория собрана из конспекта и лекций Горячева; где материала не хватает, это отмечено.</p>
            {legacySource !== undefined && <aside className="mt-4 rounded-xl border border-[var(--border-hairline)] p-3">
              <p className={small}>Эта старая ссылка относится к нескольким официальным вопросам.</p>
              <a className={textLink + ' text-sm'} href={officialCalculusUrl(undefined, recall)}>Показать все 95 вопросов</a>
            </aside>}
            <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
              <h2 className="font-semibold">Самопроверка</h2>
              <p className={'mt-1 ' + small}>Ответь вслух, открой материал и отметь, что ещё нужно повторить.</p>
              <p className={'mt-1 ' + small}>Знаю: {knownCount} · Повторить: {repeatCount}. Отметки сохраняются только в этом браузере.</p>
              <button type="button" disabled={!filtered.length} onClick={() => { practiceQueue.current = filtered.map(q => q.id); randomRecall(practiceQueue.current); }}
                className="mt-2 min-h-11 rounded-xl bg-[var(--accent-soft)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-50">
                Начать самопроверку
              </button>
              <p className={'mt-1 ' + small}>В этой сессии будут вопросы из текущего списка. Сначала предложим то, что ты отметил к повторению.</p>
            </div>
            <div className="mt-5 grid gap-3">
              <label className="grid gap-1 text-sm font-medium">Поиск по номеру или теме
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-base" />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={onlyPartial} onChange={e => setOnlyPartial(e.target.checked)} /> Только с пробелами
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={onlyRepeat} onChange={e => setOnlyRepeat(e.target.checked)} /> Только к повторению
              </label>
            </div>
            <p role="status" className={'mb-2 ' + small}>Найдено: {filtered.length} из {questions.length}</p>
            {filtered.length ? <ol className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
              {filtered.map(q => <li key={q.id}>
                <a href={url(q.id, recall)} onClick={() => { if (recall) practiceQueue.current = filtered.map(item => item.id); }} className="flex items-start gap-3 rounded-lg px-1 py-3 hover:bg-[var(--surface-subtle)]">
                  <span className="tabular min-w-8 shrink-0 rounded-lg bg-[var(--accent-soft)] p-1 text-center text-sm font-semibold text-[var(--accent-ink)]">{q.id}</span>
                  <span className="min-w-0 flex-1 text-sm leading-relaxed sm:text-base">{q.title}{ratings[q.id] && <span className="ml-2 inline-block text-xs font-medium text-[var(--accent-ink)]">{ratings[q.id] === 'known' ? 'Знаю' : 'Повторить'}</span>}{q.status === 'partial' && <span className="ml-1 inline-block"><Coverage partial /></span>}</span>
                </a>
              </li>)}
            </ol> : <p className="py-3">Попробуй другой запрос или сними фильтр.</p>}
          </section>
        ) : !question ? (
          <section className={sheet}><h1 ref={heading} tabIndex={-1} className="text-xl font-semibold">Вопрос не найден</h1><a href={base} className={textLink}>Открыть экзаменационный список</a></section>
        ) : (
          <article className={sheet}>
            <div className="flex flex-wrap items-center gap-2"><span className="tabular rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-semibold text-[var(--accent-ink)]">Вопрос {question.id} из {questions.length}</span><Coverage partial={question.status === 'partial'} /></div>
            <h1 ref={heading} tabIndex={-1} className="type-title mt-3 text-[21px] font-semibold leading-snug sm:text-[27px]">{question.title}</h1>
            <p className={'mt-2 ' + small}>Экзаменационный список, стр. {question.page}</p>
            <a href={url(question.id, !recall)} onClick={() => { if (!recall) practiceQueue.current = allQuestionIds; }} className={textLink + ' mt-2 text-sm'}>
              {recall ? 'Перейти к теории' : 'Проверить себя по этому вопросу'}
            </a>
            {recall ? <CalculusExamRecall key={question.id} questionId={question.id} rating={ratings[question.id]}
              onRate={rating => rate(question.id, rating)}
              onPrevious={practicePrevious !== undefined ? () => { window.location.hash = url(practicePrevious, true); } : undefined}
              onNext={practiceNext !== undefined ? () => { window.location.hash = url(practiceNext, true); } : undefined}
              onShuffle={pool.length > 1 ? () => randomRecall(pool, question.id) : undefined}>
              <OfficialAnswer question={question} />
            </CalculusExamRecall> : <>
              <OfficialAnswer question={question} />
            <nav aria-label="Соседние вопросы" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-2 text-sm">
              {previous && <a className={textLink} href={url(previous.id)}>← Вопрос {previous.id}</a>}
              {next && <a className={textLink + ' ml-auto'} href={url(next.id)}>Вопрос {next.id} →</a>}
            </nav>
            </>}
          </article>
        )}
      </main>
    </div>
  );
}

function OfficialAnswer({ question }: { question: Question }) {
  return <>
            {question.lecturePages.length > 0 && <p className={small}>Лекции Горячева, страницы PDF: {question.lecturePages.join(', ')}</p>}

            {question.oldTickets.length > 0 && <section className="mt-6">
              <h2 className="text-lg font-semibold">Теория по вопросу</h2>
              <div className="mt-2 space-y-2">
                {question.oldTickets.map((id, i) => <SourceExcerpt key={question.id + ':' + id} id={id} primary={i === 0} blockIndices={i === 0 ? directionBlocks[question.id] : undefined} />)}
              </div>
            </section>}
            {question.supplements.length > 0 && <section className="mt-6">
              <h2 className="text-lg font-semibold">Дополнения из лекций Горячева</h2>
              {question.supplements.map((excerpt, i) => <section key={question.id + ':' + i} className="mt-3 min-w-0 rounded-xl border border-[var(--border-hairline)] px-2.5 py-3 sm:p-4">
                <h3 className="mb-2 text-sm font-semibold text-[var(--accent-ink)]">Лекции, страницы PDF: {excerpt.pages.join(', ')}</h3>
                <MathHtml html={excerpt.html} zoomableDiagrams={false} />
              </section>)}
            </section>}
            {question.notes && <details className="mt-5 rounded-xl border border-[var(--border-hairline)] px-3">
              <summary className="cursor-pointer py-3 text-sm font-semibold">Примечание об источниках</summary>
              <p className="whitespace-pre-line pb-3 text-sm leading-relaxed">{question.notes}</p>
            </details>}
            {question.missing && <aside aria-label="Пробел в материалах" className="mt-5 rounded-xl border border-dashed border-[var(--border-strong)] p-3.5">
              <h2 className="font-semibold">Чего не хватает</h2><p className={'mt-1 whitespace-pre-line ' + small}>{question.missing}</p>
            </aside>}
  </>;
}
