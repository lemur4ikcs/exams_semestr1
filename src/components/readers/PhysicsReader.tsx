import { observeReaderActions } from './observeReaderActions';
import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  File02Icon,
  RefreshIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { TicketPager } from '@/components/TicketPager';
import { PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

export function PhysicsReader() {
  const {
    route,
    selectTicket,
    physicsLearned,
    physicsRepeat,
    togglePhysicsLearned,
    togglePhysicsRepeat,
  } = useStudy();
  const [hideProofs, setHideProofs] = useState(false);

  const ticket =
    PHYSICS_DATA.tickets.find((t) => t.id === route.ticketId) ?? PHYSICS_DATA.tickets[0];
  const prevTicket = PHYSICS_DATA.tickets.find((t) => t.id === ticket.id - 1);
  const nextTicket = PHYSICS_DATA.tickets.find((t) => t.id === ticket.id + 1);
  const section = PHYSICS_DATA.sections.find((s) => s.id === ticket.section);
  const isLearned = Boolean(physicsLearned[ticket.id]);
  const isRepeat = Boolean(physicsRepeat[ticket.id]);
  const hasAddedBlocks = ticket.bodyHtml.includes('added-block');

  const handleToggleLearned = () => {
    const next = !isLearned;
    togglePhysicsLearned(ticket.id, next);
    if (next) toast.success(`Билет №${ticket.id} отмечен изученным`);
  };

  const handleToggleRepeat = () => {
    const next = !isRepeat;
    togglePhysicsRepeat(ticket.id, next);
    if (next) toast.info(`Билет №${ticket.id} добавлен в «Требует повторения»`);
  };

  return (
    <article className="mx-auto w-full max-w-[1240px] overflow-x-clip rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8 lg:p-10">
      <header className="border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
              Билет {ticket.id} из {PHYSICS_DATA.tickets.length}
            </span>
            {section && <span>{section.title}</span>}
          </div>
          <span className="tabular text-[var(--ink-tertiary)]">{ticket.pages}</span>
        </div>

        <h1 className="type-title mt-3 text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          {ticket.title}
        </h1>

        {hasAddedBlocks && (
          <div
            role="note"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
          >
            <span className="mt-0.5 shrink-0 text-[var(--ink-primary)]">
              <HugeiconsIcon icon={File02Icon} size={15} />
            </span>
            <span>
              <strong className="text-[var(--ink-primary)]">Есть дописанный материал:</strong>{' '}
              блоки вне конспекта лекций отмечены пунктирной рамкой с заголовком «Дописано вне лекций».
            </span>
          </div>
        )}

        <div ref={observeReaderActions} className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton
              size="md"
              material="tinted"
              className={cn(
                isLearned ? 'bg-[#1f7a36] text-white' : 'bg-[#0071e3] text-white',
              )}
              iconPosition="start"
              icon={
                <HugeiconsIcon icon={isLearned ? CheckmarkCircle02Icon : Tick02Icon} />
              }
              onClick={handleToggleLearned}
            >
              {isLearned ? 'Изучено' : 'Изучил'}
            </GlassButton>

            <GlassButton
              size="md"
              material={isRepeat ? 'tinted' : 'clear'}
              className={cn(isRepeat && 'bg-[#a34800] text-white')}
              iconPosition="start"
              icon={<HugeiconsIcon icon={RefreshIcon} />}
              onClick={handleToggleRepeat}
            >
              {isRepeat ? 'На повторении' : 'Повторить'}
            </GlassButton>
          </div>

          <Switch
            size="sm"
            label="Скрыть выводы"
            checked={hideProofs}
            onChange={setHideProofs}
          />
        </div>
      </header>

      <div className="mt-5">
        <MathHtml html={ticket.bodyHtml} collapseProofs={hideProofs} />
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
