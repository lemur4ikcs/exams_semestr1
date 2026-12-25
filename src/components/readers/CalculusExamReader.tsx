import { useEffect, useRef, useState } from 'react';
import { MathHtml } from '@/components/MathHtml';
import questionsJson from '@/data/calculus-exam-questions.json';
import { CALCULUS_DATA } from '@/lib/datasets';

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
const textLink = 'inline-flex min-h-11 items-center font-semibold text-[var(--accent-ink)] underline decoration-[var(--border-strong)] underline-offset-4';
const sheet = 'min-w-0 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-5 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8';
const small = 'text-sm leading-relaxed text-[var(--ink-secondary)]';
const normalize = (text: string) => text.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
const byLegacyId = new Map(CALCULUS_DATA.tickets.map(ticket => [ticket.id, ticket]));

function Coverage({ partial }: { partial: boolean }) {
  return <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">{partial ? 'Есть пробелы' : 'Материал найден'}</span>;
}

// Use the original blocks and proof steps verbatim; expand them only on request
// so large tickets do not parse hidden KaTeX or consume the phone's frame budget.
function OldTicket({ id, primary }: { id: number; primary: boolean }) {
  const [open, setOpen] = useState(false);
  const ticket = byLegacyId.get(id);
  if (!ticket) return null;
  const title = ticket.title.replace(/^\s*\d+[.)]\s*/, '');
  return <details onToggle={event => setOpen(event.currentTarget.open)}
    className="min-w-0 rounded-xl border border-[var(--border-hairline)] px-2.5 sm:px-4">
    <summary className="cursor-pointer py-3 leading-relaxed">
      <span className="font-semibold">{primary ? 'Основной материал' : 'Связанный материал'} · Билет №{id}</span>
      <span className="mt-1 block pl-1 text-sm text-[var(--ink-secondary)]">{title}</span>
    </summary>
    {open && <div className="space-y-4 pb-4">
      <a href={'#/calculus/' + id} className={textLink + ' text-sm'}>Открыть исходный билет №{id}</a>
      {ticket.blocks.map((block, i) => <section key={i} className="min-w-0 border-t border-[var(--border-hairline)] pt-3">
        {block.label && <h3 className="mb-2 text-sm font-semibold text-[var(--accent-ink)]">{block.label}</h3>}
        {block.type === 'proof' && block.steps?.length
          ? <ol className="list-decimal space-y-2 pl-5">{block.steps.map((step, j) => <li key={j} className="min-w-0"><MathHtml html={step} zoomableDiagrams={false} /></li>)}</ol>
          : block.html && <MathHtml html={block.html} zoomableDiagrams={false} />}
      </section>)}
    </div>}
  </details>;
}

export default function CalculusExamReader({ questionId, legacyTicketId }: { questionId?: number; legacyTicketId: number }) {
  const back = '?from=' + legacyTicketId;
  const base = '#/calculus/exam' + back;
  const url = (id: number) => '#/calculus/exam/' + id + back;
  const [query, setQuery] = useState('');
  const [onlyPartial, setOnlyPartial] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const listY = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = questions.findIndex(q => q.id === questionId);
  const question = questions[index];
  const needle = normalize(query).replace(/^№\s*/, '');
  const filtered = questions.filter(q =>
    (!onlyPartial || q.status === 'partial') &&
    (!needle || (/^\d+$/.test(needle) ? q.id === Number(needle) : normalize(q.title).includes(needle))),
  );
  useEffect(() => {
    const pane = scroller.current;
    if (pane) pane.scrollTop = questionId === undefined ? listY.current : 0;
    heading.current?.focus({ preventScroll: true });
  }, [questionId]);

  return (
    <div ref={scroller} onScroll={e => { if (questionId === undefined) listY.current = e.currentTarget.scrollTop; }}
      className="apple-ambient-bg apple-scroll h-dvh overflow-y-auto overscroll-contain text-[var(--ink-primary)]">
      <main className="mx-auto w-full max-w-[920px] px-2 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-[calc(.6rem+env(safe-area-inset-top,0px))] sm:px-5 sm:pt-4">
        <nav aria-label="Навигация по вопросам" className="mb-2 flex flex-wrap items-center gap-x-5 px-2 text-sm sm:mb-4">
          <a className={textLink} href={questionId === undefined ? '#/calculus/' + legacyTicketId : base}>{questionId === undefined ? '← К теории' : '← Все вопросы'}</a>
          <a className={textLink} href="#/">На главную</a>
        </nav>

        {questionId === undefined ? (
          <section className={sheet}>
            <p className={small}>Математический анализ · Первый семестр</p>
            <h1 tabIndex={-1} ref={heading} className="type-title mt-2 text-2xl font-semibold sm:text-3xl">{questions.length} вопросов экзамена</h1>
            <p className={'mt-2 ' + small}>Вопросы идут по экзаменационному списку. Внутри каждого указаны соответствующие старые билеты, дополнения из лекций и то, чего не удалось найти.</p>
            <div className="mt-5 grid gap-3">
              <label className="grid gap-1 text-sm font-medium">Поиск по номеру или теме
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 text-base" />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={onlyPartial} onChange={e => setOnlyPartial(e.target.checked)} /> Только с пробелами
              </label>
            </div>
            <p role="status" className={'mb-2 ' + small}>Найдено: {filtered.length} из {questions.length}</p>
            {filtered.length ? <ol className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
              {filtered.map(q => <li key={q.id}>
                <a href={url(q.id)} className="flex items-start gap-3 rounded-lg px-1 py-3 hover:bg-[var(--surface-subtle)]">
                  <span className="tabular min-w-8 shrink-0 rounded-lg bg-[var(--accent-soft)] p-1 text-center text-sm font-semibold text-[var(--accent-ink)]">{q.id}</span>
                  <span className="min-w-0 flex-1 text-sm leading-relaxed sm:text-base">{q.title}{q.status === 'partial' && <span className="ml-1 inline-block"><Coverage partial /></span>}</span>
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
            {question.lecturePages.length > 0 && <p className={small}>Лекции Горячева, страницы PDF: {question.lecturePages.join(', ')}</p>}
            {question.notes && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed">{question.notes}</p>}
            {question.oldTickets.length > 0 && <section className="mt-6">
              <h2 className="text-lg font-semibold">Материал в прежних билетах</h2>
              <div className="mt-2 space-y-2">
                {question.oldTickets.map((id, i) => <OldTicket key={question.id + ':' + id} id={id} primary={i === 0} />)}
              </div>
            </section>}
            {question.supplements.length > 0 && <section className="mt-6">
              <h2 className="text-lg font-semibold">Дополнения из лекций Горячева</h2>
              {question.supplements.map((excerpt, i) => <section key={question.id + ':' + i} className="mt-3 min-w-0 rounded-xl border border-[var(--border-hairline)] px-2.5 py-3 sm:p-4">
                <h3 className="mb-2 text-sm font-semibold text-[var(--accent-ink)]">Лекции, страницы PDF: {excerpt.pages.join(', ')}</h3>
                <MathHtml html={excerpt.html} zoomableDiagrams={false} />
              </section>)}
            </section>}
            {question.missing && <aside aria-label="Пробел в материалах" className="mt-5 rounded-xl border border-dashed border-[var(--border-strong)] p-3.5">
              <h2 className="font-semibold">Чего не хватает</h2><p className={'mt-1 whitespace-pre-line ' + small}>{question.missing}</p>
            </aside>}
            <nav aria-label="Соседние вопросы" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-2 text-sm">
              {index > 0 && <a className={textLink} href={url(questions[index - 1].id)}>← Вопрос {questions[index - 1].id}</a>}
              {index + 1 < questions.length && <a className={textLink + ' ml-auto'} href={url(questions[index + 1].id)}>Вопрос {questions[index + 1].id} →</a>}
            </nav>
          </article>
        )}
      </main>
    </div>
  );
}
