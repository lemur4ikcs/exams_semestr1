import { calculusAnswerOrder } from '@/lib/calculusAnswerOrder';
import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkCircle02Icon, File02Icon, RefreshIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { editorialById, EditorialAddition } from './CalculusOfficialNotes';
import { TicketPager } from '@/components/TicketPager';
import questions from '@/data/calculus-exam-questions.json';
import { CALCULUS_DATA } from '@/lib/calculusData';
import { writeOfficialRatings, type OfficialRating } from '@/lib/calculusOfficialProgress';
import { officialCalculusUrl } from '@/lib/calculusOfficialRoute';
import { useStudy } from '@/store/useStudyStore';
import type { CalculusBlock } from '@/types/study';
import { cn } from '@/lib/utils';

const sourceTickets = new Map(CALCULUS_DATA.tickets.map(t => [t.id, t]));
const byId = new Map(questions.map(q => [q.id, q]));
// Documented block ranges in the source notes for the two pairs of directions.
const directionBlocks: Partial<Record<number, readonly number[]>> = {
  17: [0, 1], 18: [2, 3], 20: [0, 1], 21: [2, 3],
};
const theoremTypes = new Set(['theorem', 'lemma', 'corollary', 'stmt']);
const sheet = 'mx-auto w-full max-w-[1240px] overflow-x-clip rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8 lg:p-10';
const heading = 'type-title mt-3 text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]';
const note = 'mt-4 rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]';

// These historical sources contain a reversed verbal gloss next to the correct
// big-O inequality. Keep the archived JSON intact and flag the edited wording.
function correctOrderGloss(html: string) {
  return html.replace('не меньший порядок роста (не больший порядок малости)', 'не больший порядок роста (не меньший порядок малости)');
}

function correctTriangleBound(html: string, sourceId: number) {
  if (sourceId !== 62 && sourceId !== 63) return html;
  const left = String.raw`- K\right)\right| < \left|\frac{f(x_0) - K g(x_0)}{g(x)}`;
  return html.replace(left, () => left.replace(' < ', String.raw` \le `));
}

function EditedLabel({reason}: {reason: string}) {
  return <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
    <HugeiconsIcon icon={File02Icon} size={13} />Дописано вне лекций · {reason}
  </span>;
}

function SourceBlocks({ blocks, hideProofs, sourceId }: { blocks: CalculusBlock[]; hideProofs: boolean; sourceId: number }) {
  // The archival infinity/infinity argument is replaced by the proof in the
  // marked answer. Do not present an invalid reciprocal-derivative shortcut.
  const visible = sourceId === 63 || sourceId === 65 ? blocks.filter(b => b.type !== 'proof') : blocks;
  return <div className="divide-y divide-[var(--border-hairline)]">
    {visible.map((b, i) => <section key={i} className={cn('min-w-0 py-5 first:pt-0 last:pb-0',
      theoremTypes.has(b.type) && 'border-l-2 border-l-[var(--accent)] pl-3.5 sm:pl-4')}>
      {b.type === 'proof' ? (
        <div className="calc-proof-frame subject-card-backdrop rounded-2xl p-1.5 sm:p-2">
          <GlassAccordion key={String(hideProofs)} variant="tiles" collapsible defaultValue={hideProofs ? [] : ['proof']}>
            <GlassAccordionItem value="proof">
              <GlassAccordionTrigger><span className="text-sm font-semibold">{b.label || 'Доказательство'}</span></GlassAccordionTrigger>
              <GlassAccordionContent>
                {b.steps?.length ? <ol className="list-none space-y-2.5 pl-0 pt-1">
                  {b.steps.map((html, s) => <li key={s} className="calc-proof-step flex items-start gap-2.5 rounded-xl bg-[var(--surface-sheet)]/85 p-3 ring-1 ring-[var(--border-hairline)]">
                    <span className="tabular mt-0.5 flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] px-1 text-xs font-bold text-[var(--accent-ink)]">{s + 1}</span>
                    <div className="min-w-0 flex-1">
                      {correctTriangleBound(html, sourceId) !== html && <EditedLabel reason="уточнён знак неравенства" />}
                      <MathHtml html={correctTriangleBound(html, sourceId)} />
                    </div>
                  </li>)}
                </ol> : b.html && <MathHtml html={b.html} className="pt-1" />}
              </GlassAccordionContent>
            </GlassAccordionItem>
          </GlassAccordion>
        </div>
      ) : <>
        {b.label && <h3 className={cn('mb-2 text-xs font-semibold', theoremTypes.has(b.type) ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-secondary)]')}>{b.label}</h3>}
        {b.html && <>
          {correctOrderGloss(b.html) !== b.html && <EditedLabel reason="уточнена словесная формулировка" />}
          <MathHtml html={correctOrderGloss(b.html)} />
        </>}
      </>}
    </section>)}
  </div>;
}

function RelatedMaterial({ id, hideProofs }: { id: number; hideProofs: boolean }) {
  const [open, setOpen] = useState(false);
  const t = sourceTickets.get(id);
  if (!t) return null;
  return <details onToggle={event => setOpen(event.currentTarget.open)} className="min-w-0 rounded-xl border border-[var(--border-hairline)] px-3.5">
    <summary className="cursor-pointer py-3 text-sm font-semibold text-[var(--ink-secondary)]">Связанный материал: {t.title.replace(/^\s*\d+[.)]\s*/, '')}</summary>
    {open && <div className="pb-4"><SourceBlocks blocks={t.blocks} sourceId={t.id} hideProofs={hideProofs}/></div>}
  </details>;
}

// Intentionally renders no shell or title. Both theory and the trainer use this
// exact material; the trainer mounts it only after the learner requests it.
export function OfficialAnswer({ questionId, hideProofs = false, includeGap = true }: {
  questionId: number; hideProofs?: boolean; includeGap?: boolean;
}) {
  const q = byId.get(questionId);
  if (!q) return null;
  const primary = sourceTickets.get(q.oldTickets[0]);
  const indices = directionBlocks[q.id];
  const blocks = primary?.blocks.filter((_, i) => !indices || indices.includes(i)) ?? [];
  const hasEditorial = editorialById.has(q.id);
  const { parts, inlineDefinition } = calculusAnswerOrder(q.id, blocks, q.supplements.length);
  const archive = <>
    {parts.map((part, i) => {
      if (part.kind === 'definition') return <EditorialAddition key={i} id={q.id} hideProofs={hideProofs} />;
      if (part.kind === 'source') return primary && <SourceBlocks key={i} blocks={part.blocks} sourceId={primary.id} hideProofs={hideProofs} />;
      const excerpt = q.supplements[part.index];
      return <section key={i} className="min-w-0 border-t border-[var(--border-hairline)] pt-5">
        <h3 className="mb-2 text-xs font-semibold text-[var(--accent-ink)]">Дополнение из лекций Горячева · стр. {excerpt.pages.join(', ')}</h3>
        <MathHtml html={excerpt.html} />
      </section>;
    })}
    {q.oldTickets.slice(1).map(id => <RelatedMaterial key={id} id={id} hideProofs={hideProofs} />)}
  </>;
  return <div key={q.id} className="mt-5 min-w-0 space-y-5">
    {includeGap && q.missing && <Gap text={q.missing} />}
    {hasEditorial && !inlineDefinition && <EditorialAddition id={q.id} hideProofs={hideProofs} />}
    {hasEditorial && !inlineDefinition
      ? <ArchiveMaterial key={q.id}>{archive}</ArchiveMaterial>
      : archive}
    {(q.notes || q.lecturePages.length > 0) && <details className="rounded-xl border border-[var(--border-hairline)] px-3.5">
      <summary className="cursor-pointer py-3 text-sm font-semibold text-[var(--ink-secondary)]">Примечание об источниках</summary>
      <div className="space-y-2 pb-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
        {q.lecturePages.length > 0 && <p>Лекции Горячева, страницы PDF: {q.lecturePages.join(', ')}</p>}
        {q.notes && <p className="whitespace-pre-line">{q.notes}</p>}
      </div>
    </details>}
  </div>;
}

function ArchiveMaterial({children}: {children: React.ReactNode}) {
  const [open, setOpen] = useState(false);
  return <details className="min-w-0 rounded-xl border border-[var(--border-hairline)] px-3.5"
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer py-3 text-sm font-semibold text-[var(--ink-secondary)]">Материал конспекта</summary>
    {open && <div className="min-w-0 space-y-5 pb-4">{children}</div>}
  </details>;
}

function Gap({text}: {text: string}) {
  return <aside role="note" aria-label="Пробел в материалах" className={note}>
    <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
      <HugeiconsIcon icon={File02Icon} size={14} /><span>Есть пробелы в материалах</span>
    </div>
    <p className="m-0 whitespace-pre-line">{text}</p>
  </aside>;
}

type ReaderProps = { questionId?: number; legacySource?: number; recall?: boolean };

export default function CalculusExamReader({ questionId, legacySource, recall = false }: ReaderProps) {
  const { officialRatings, selectTicket } = useStudy();
  const [hideProofs, setHideProofs] = useState(false);
  const q = byId.get(questionId ?? 1);
  if (legacySource !== undefined && questionId === undefined) {
    const matches = questions.filter(x => x.oldTickets[0] === legacySource);
    return <article className={sheet}>
      <header className="border-b border-[var(--border-hairline)] pb-5">
        <p className="text-xs text-[var(--ink-secondary)]">Математический анализ · Официальный список</p>
        <h1 className={heading}>Выберите вопрос</h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">Эта старая ссылка относится к нескольким официальным вопросам.</p>
      </header>
      <ul className="divide-y divide-[var(--border-hairline)]">{matches.map(item => <li key={item.id}>
        <a href={officialCalculusUrl(item.id, recall)} className="flex min-h-11 items-baseline gap-2 py-3 text-sm">
          <span className="font-semibold text-[var(--accent-ink)]">№{item.id}</span>{item.title}
        </a>
      </li>)}</ul>
      <GlassButton size="md" onClick={() => { window.location.hash = officialCalculusUrl(undefined, recall); }}>К курсу</GlassButton>
    </article>;
  }
  if (!q) return <article className={sheet}><h1 className={heading}>Вопрос не найден</h1>
    <GlassButton size="md" onClick={() => selectTicket(1)}>К первому вопросу</GlassButton></article>;

  const status = officialRatings[q.id];
  const rate = (value: OfficialRating) => {
    const updated = { ...officialRatings };
    if (status === value) delete updated[q.id];
    else updated[q.id] = value;
    if (!writeOfficialRatings(updated)) { toast.error('Не удалось сохранить отметку в этом браузере'); return; }
    if (updated[q.id] === 'known') toast.success(`Вопрос №${q.id} отмечен изученным`);
    else if (updated[q.id] === 'repeat') toast.info(`Вопрос №${q.id} добавлен в «Требует повторения»`);
  };
  return <article className={sheet}>
    <header className="border-b border-[var(--border-hairline)] pb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">Вопрос {q.id} из {questions.length}</span>
          <span>Матанализ · А. П. Горячев</span>
        </div>
        <span className="tabular text-[var(--ink-tertiary)]">Экзаменационный список, стр. {q.page}</span>
      </div>
      <h1 className={heading}>{q.title}</h1>
      {q.missing && <Gap text={q.missing} />}
      {editorialById.has(q.id) && <aside role="note" className={note}>
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
          <HugeiconsIcon icon={File02Icon} size={14} /><span>Дописано вне лекций</span>
        </div>
        <p className="m-0">Пунктиром отмечена самостоятельно написанная часть ответа. Это не цитата из лекций А. П. Горячева.</p>
      </aside>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <GlassButton size="md" material="tinted" className={status === 'known' ? 'bg-[#1f7a36] text-white' : 'bg-[#0071e3] text-white'}
            iconPosition="start" icon={<HugeiconsIcon icon={status === 'known' ? CheckmarkCircle02Icon : Tick02Icon} />} onClick={() => rate('known')}>
            {status === 'known' ? 'Изучено' : 'Изучил'}
          </GlassButton>
          <GlassButton size="md" material={status === 'repeat' ? 'tinted' : 'clear'} className={cn(status === 'repeat' && 'bg-[#a34800] text-white')}
            iconPosition="start" icon={<HugeiconsIcon icon={RefreshIcon} />} onClick={() => rate('repeat')}>
            {status === 'repeat' ? 'На повторении' : 'Повторить'}
          </GlassButton>
        </div>
        <Switch size="sm" label="Скрыть доказательства" checked={hideProofs} onChange={setHideProofs} />
      </div>
    </header>
    <OfficialAnswer questionId={q.id} hideProofs={hideProofs} includeGap={false} />
    <TicketPager currentId={q.id} total={questions.length} prevTitle={byId.get(q.id - 1)?.title}
      nextTitle={byId.get(q.id + 1)?.title} onSelect={selectTicket}/>
  </article>;
}
