import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkCircle02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { TicketPager } from '@/components/TicketPager';
import { PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

export function PhysicsReader() {
  const { route, selectTicket, physicsLearned, togglePhysicsLearned } = useStudy();
  const [hideProofs, setHideProofs] = useState(false);
  const [highlightAdded, setHighlightAdded] = useState(true);

  const ticket =
    PHYSICS_DATA.tickets.find((t) => t.id === route.ticketId) ?? PHYSICS_DATA.tickets[0];
  const prevTicket = PHYSICS_DATA.tickets.find((t) => t.id === ticket.id - 1);
  const nextTicket = PHYSICS_DATA.tickets.find((t) => t.id === ticket.id + 1);
  const section = PHYSICS_DATA.sections.find((s) => s.id === ticket.section);
  const isLearned = Boolean(physicsLearned[ticket.id]);

  const handleToggleLearned = () => {
    const next = !isLearned;
    togglePhysicsLearned(ticket.id, next);
    if (next) {
      toast.success(`Билет №${ticket.id} отмечен изученным`);
    }
  };

  return (
    <article className="mx-auto w-full max-w-[880px] overflow-x-clip rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8 lg:p-10">
      <header className="border-b border-[var(--border-hairline)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
              Билет {ticket.id} из {PHYSICS_DATA.tickets.length}
            </span>
            {section && <span>{section.title}</span>}
          </div>
          <span className="tabular text-[var(--ink-tertiary)]">{ticket.pages}</span>
        </div>

        <h1 className="type-title mt-3.5 text-[22px] font-semibold text-[var(--ink-primary)] sm:text-[28px]">
          {ticket.title}
        </h1>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <GlassButton
            size="md"
            material="tinted"
            className={cn(
              isLearned
                ? 'bg-[#248a3d] text-white'
                : 'bg-[#0071e3] text-white',
            )}
            iconPosition="start"
            icon={
              <HugeiconsIcon
                icon={isLearned ? CheckmarkCircle02Icon : Tick02Icon}
              />
            }
            onClick={handleToggleLearned}
          >
            {isLearned ? 'Изучено' : 'Отметить изученным'}
          </GlassButton>

          <div className="flex flex-wrap items-center gap-4">
            <Switch
              size="sm"
              label="Скрыть выводы"
              checked={hideProofs}
              onChange={setHideProofs}
            />

            <Switch
              size="sm"
              label="Дополнения"
              checked={highlightAdded}
              onChange={setHighlightAdded}
            />
          </div>
        </div>
      </header>

      <div className="mt-6">
        <MathHtml
          html={ticket.bodyHtml}
          collapseProofs={hideProofs}
          className={cn(!highlightAdded && 'hide-added-highlight')}
        />
      </div>

      <TicketPager
        currentId={ticket.id}
        total={PHYSICS_DATA.tickets.length}
        prevTitle={prevTicket?.title}
        nextTitle={nextTicket?.title}
        onSelect={selectTicket}
      />
    </article>
  );
}
