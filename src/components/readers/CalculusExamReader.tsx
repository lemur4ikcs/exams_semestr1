import { calculusAnswerOrder } from '@/lib/calculusAnswerOrder';
import { Fragment, useState, type ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkCircle02Icon, RefreshIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { editorialById, EditorialAddition } from './CalculusOfficialNotes';
import { StudyProofBlock, TicketAddedBanner } from './StudyTicketParts';
import { TicketPager } from '@/components/TicketPager';
import questions from '@/data/calculus-exam-questions.json';
import { CALCULUS_DATA } from '@/lib/calculusData';
import { type OfficialRating } from '@/lib/calculusOfficialProgress';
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
const sheet = 'mx-auto w-full max-w-[1240px] overflow-x-clip rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8 lg:p-10';
const heading = 'type-title mt-3 text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]';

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

function SourceBlocks({ blocks, hideProofs, sourceId }: { blocks: CalculusBlock[]; hideProofs: boolean; sourceId: number }) {
  // The archival infinity/infinity argument is replaced by the proof in the
  // marked answer. Do not present an invalid reciprocal-derivative shortcut.
  const visible = sourceId === 63 || sourceId === 65 ? blocks.filter(b => b.type !== 'proof') : blocks;
  return (
    <>
      {visible.map((b, i) => {
        if (b.type === 'proof') {
          const stepsHtml = b.steps?.length
            ? `<ol>${b.steps
                .map((stepHtml) => {
                  const corrected = correctTriangleBound(stepHtml, sourceId);
                  if (corrected !== stepHtml) {
                    return `<li><div class="added-block" data-added-label="Дописано вне лекций · уточнён знак неравенства"><p>${corrected}</p></div></li>`;
                  }
                  return `<li>${corrected}</li>`;
                })
                .join('')}</ol>`
            : '';
          return (
            <StudyProofBlock
              key={`${sourceId}-proof-${i}`}
              title={b.label || 'Доказательство'}
              defaultCollapsed={hideProofs}
            >
              {b.steps?.length ? <MathHtml html={stepsHtml} /> : b.html && <MathHtml html={b.html} />}
            </StudyProofBlock>
          );
        }
        const corrected = b.html ? correctOrderGloss(b.html) : '';
        return (
          <Fragment key={i}>
            {b.label && <h2>{b.label}</h2>}
            {b.html &&
              (corrected !== b.html ? (
                <div
                  className="added-block"
                  data-added-label="Дописано вне лекций · уточнена словесная формулировка"
                >
                  <MathHtml html={corrected} />
                </div>
              ) : (
                <MathHtml html={b.html} />
              ))}
          </Fragment>
        );
      })}
    </>
  );
}

function RelatedMaterial({ id, hideProofs }: { id: number; hideProofs: boolean }) {
  const t = sourceTickets.get(id);
  if (!t) return null;
  return (
    <StudyProofBlock
      title={`Связанный материал: ${t.title.replace(/^\s*\d+[.)]\s*/, '')}`}
      defaultCollapsed={true}
      syncDefault={false}
      lazy={true}
      showLabel="Показать"
      hideLabel="Скрыть"
    >
      <SourceBlocks blocks={t.blocks} sourceId={t.id} hideProofs={hideProofs} />
    </StudyProofBlock>
  );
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
  const archive = (
    <>
      {parts.map((part, i) => {
        if (part.kind === 'definition') return <EditorialAddition key={i} id={q.id} hideProofs={hideProofs} />;
        if (part.kind === 'source') return primary && <SourceBlocks key={i} blocks={part.blocks} sourceId={primary.id} hideProofs={hideProofs} />;
        const excerpt = q.supplements[part.index];
        return (
          <Fragment key={i}>
            <h2>Дополнение из лекций Горячева · стр. {excerpt.pages.join(', ')}</h2>
            <MathHtml html={excerpt.html} />
          </Fragment>
        );
      })}
      {q.oldTickets.slice(1).map(id => <RelatedMaterial key={id} id={id} hideProofs={hideProofs} />)}
    </>
  );
  return (
    <div key={q.id} className="study-prose mt-5 min-w-0">
      {includeGap && q.missing && <Gap text={q.missing} />}
      {hasEditorial && !inlineDefinition && <EditorialAddition id={q.id} hideProofs={hideProofs} />}
      {hasEditorial && !inlineDefinition
        ? <ArchiveMaterial key={q.id}>{archive}</ArchiveMaterial>
        : archive}
      {(q.notes || q.lecturePages.length > 0) && (
        <footer className="source-footnote">
          {q.lecturePages.length > 0 && (
            <div>
              <strong>Лекции Горячева, страницы PDF:</strong> {q.lecturePages.join(', ')}
            </div>
          )}
          {q.notes && (
            <div className="whitespace-pre-line">
              <strong>Примечание об источниках:</strong> {q.notes}
            </div>
          )}
        </footer>
      )}
    </div>
  );
}

function ArchiveMaterial({ children }: { children: ReactNode }) {
  return (
    <StudyProofBlock
      title="Материал конспекта"
      defaultCollapsed={true}
      syncDefault={false}
      lazy={true}
      showLabel="Показать"
      hideLabel="Скрыть"
    >
      {children}
    </StudyProofBlock>
  );
}

function Gap({ text }: { text: string }) {
  return (
    <TicketAddedBanner title="Есть пробелы в материалах" ariaLabel="Пробел в материалах">
      <span className="whitespace-pre-line">{text}</span>
    </TicketAddedBanner>
  );
}

type ReaderProps = { questionId?: number; legacySource?: number; recall?: boolean };

export default function CalculusExamReader({ questionId, legacySource, recall = false }: ReaderProps) {
  const { officialRatings, setOfficialRating, selectTicket } = useStudy();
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
    const next = status === value ? null : value;
    setOfficialRating(q.id, next);
    if (next === 'known') toast.success(`Вопрос №${q.id} отмечен изученным`);
    else if (next === 'repeat') toast.info(`Вопрос №${q.id} добавлен в «Требует повторения»`);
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
      {editorialById.has(q.id) && (
        <TicketAddedBanner title="Дописано вне лекций">
          Пунктиром отмечена самостоятельно написанная часть ответа. Это не цитата из лекций А. П. Горячева.
        </TicketAddedBanner>
      )}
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
