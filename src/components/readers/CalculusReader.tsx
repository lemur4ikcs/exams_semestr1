import { observeReaderActions } from './observeReaderActions';
import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  File02Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { TicketPager } from '@/components/TicketPager';
import { CALCULUS_DATA } from '@/lib/calculusData';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

const THEOREM_TYPES = new Set(['theorem', 'lemma', 'corollary', 'stmt']);
const NOTE_TYPES = new Set(['note', 'remark']);

export function CalculusReader() {
  const { route, selectTicket, calculus, toggleCalculusStudied } = useStudy();
  const [hideProofs, setHideProofs] = useState(false);

  const ticket =
    CALCULUS_DATA.tickets.find((t) => t.id === route.ticketId) ??
    CALCULUS_DATA.tickets[0];
  const prevT = CALCULUS_DATA.tickets.find((t) => t.id === ticket.id - 1);
  const nextT = CALCULUS_DATA.tickets.find((t) => t.id === ticket.id + 1);
  const isStudied = calculus.studiedTickets.includes(ticket.id);

  const handleToggleStudied = () => {
    const next = !isStudied;
    toggleCalculusStudied(ticket.id, next);
    if (next) toast.success(`Билет №${ticket.id} отмечен изученным`);
  };

  return (
    <article className="mx-auto w-full max-w-[1240px] overflow-x-clip rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8 lg:p-10">
      <header className="border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
              Билет {ticket.id} из {CALCULUS_DATA.tickets.length}
            </span>
            <span>МИФИ · А. П. Горячев</span>
            <a href={`#/calculus/exam?from=${ticket.id}`} className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-[var(--accent-ink)] underline underline-offset-4">
              95 вопросов экзамена
            </a>
          </div>
          <span className="tabular text-[var(--ink-tertiary)]">{ticket.pages}</span>
        </div>

        <h1 className="type-title mt-3 text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          {ticket.title}
        </h1>

        {ticket.hasPdfNotes && (
          <div
            role="note"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
          >
            <span className="mt-0.5 shrink-0 text-[var(--ink-primary)]">
              <HugeiconsIcon icon={File02Icon} size={15} />
            </span>
            <span>
              <strong className="text-[var(--ink-primary)]">Есть примечания и уточнения:</strong>{' '}
              дописанные фрагменты выделены пунктирной рамкой.
            </span>
          </div>
        )}

        <div ref={observeReaderActions} className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <GlassButton
            size="md"
            material="tinted"
            className={cn(
              isStudied ? 'bg-[#1f7a36] text-white' : 'bg-[#0071e3] text-white',
            )}
            iconPosition="start"
            icon={
              <HugeiconsIcon icon={isStudied ? CheckmarkCircle02Icon : Tick02Icon} />
            }
            onClick={handleToggleStudied}
          >
            {isStudied ? 'Изучено' : 'Изучил'}
          </GlassButton>

          <Switch
            size="sm"
            label="Скрыть доказательства"
            checked={hideProofs}
            onChange={setHideProofs}
          />
        </div>
      </header>

      <div className="mt-5 space-y-5">
        {ticket.blocks.map((block, idx) => {
          if (block.type === 'proof') {
            const steps = block.steps ?? [];
            return (
              <div
                key={`${ticket.id}-proof-${idx}`}
                className="calc-proof-frame subject-card-backdrop rounded-2xl p-1.5 sm:p-2"
              >
                <GlassAccordion
                  key={`${ticket.id}-acc-${idx}-${hideProofs ? 'closed' : 'open'}`}
                  variant="tiles"
                  collapsible
                  defaultValue={hideProofs ? [] : [`calc-proof-${idx}`]}
                >
                  <GlassAccordionItem value={`calc-proof-${idx}`}>
                    <GlassAccordionTrigger>
                      <span className="text-sm font-semibold">
                        {block.label || 'Доказательство'}
                      </span>
                    </GlassAccordionTrigger>
                    <GlassAccordionContent>
                      <div className="space-y-2.5 pt-1">
                        {steps.length > 0 ? (
                          <ol className="list-none space-y-2.5 pl-0">
                            {steps.map((stepHtml, sIdx) => (
                              <li
                                key={sIdx}
                                className="calc-proof-step flex items-start gap-2.5 rounded-xl bg-[var(--surface-sheet)]/85 p-3 ring-1 ring-[var(--border-hairline)]"
                              >
                                <span className="tabular mt-0.5 flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] px-1 text-xs font-bold text-[var(--accent-ink)]">
                                  {sIdx + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <MathHtml html={stepHtml} />
                                </div>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          block.html && <MathHtml html={block.html} />
                        )}
                      </div>
                    </GlassAccordionContent>
                  </GlassAccordionItem>
                </GlassAccordion>
              </div>
            );
          }

          const isTheorem = THEOREM_TYPES.has(block.type);
          const isNote = NOTE_TYPES.has(block.type);

          return (
            <section
              key={`${ticket.id}-blk-${idx}`}
              className={cn(
                'rounded-2xl transition-colors',
                isTheorem &&
                  'border-l-[3px] border-l-[var(--accent)] bg-[var(--surface-subtle)]/55 px-3.5 py-3.5 sm:px-4 sm:py-4',
                isNote &&
                  'border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 px-3.5 py-3 sm:px-4 sm:py-3.5',
                !isTheorem &&
                  !isNote &&
                  'border-b border-[var(--border-hairline)] pb-5 last:border-b-0',
              )}
            >
              {block.label && (
                <div
                  className={cn(
                    'mb-2 text-xs font-semibold',
                    isTheorem
                      ? 'text-[var(--accent-ink)]'
                      : 'text-[var(--ink-secondary)]',
                  )}
                >
                  {block.label}
                </div>
              )}
              {block.html && <MathHtml html={block.html} />}
            </section>
          );
        })}
      </div>

      <TicketPager
        currentId={ticket.id}
        total={CALCULUS_DATA.tickets.length}
        prevTitle={prevT?.title.replace(/^\d+\.\s*/, '')}
        nextTitle={nextT?.title.replace(/^\d+\.\s*/, '')}
        onSelect={selectTicket}
      />
    </article>
  );
}
