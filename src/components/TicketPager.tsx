import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';

interface TicketPagerProps {
  currentId: number;
  total: number;
  prevTitle?: string;
  nextTitle?: string;
  onSelect: (id: number) => void;
}

export function TicketPager({
  currentId,
  total,
  prevTitle,
  nextTitle,
  onSelect,
}: TicketPagerProps) {
  const hasPrev = currentId > 1;
  const hasNext = currentId < total;

  return (
    <nav
      aria-label="Переход между билетами"
      className="mt-8 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-6"
    >
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <GlassButton
          size="md"
          disabled={!hasPrev}
          iconPosition="start"
          icon={<HugeiconsIcon icon={ArrowLeft01Icon} />}
          onClick={() => hasPrev && onSelect(currentId - 1)}
          className="w-full justify-start !px-3.5 sm:w-auto sm:!px-5"
        >
          <span className="sm:hidden">Назад</span>
          <span className="hidden sm:inline">Предыдущий</span>
        </GlassButton>
        {hasPrev && prevTitle && (
          <p className="line-clamp-1 max-w-full px-1 text-xs text-[var(--ink-tertiary)]">
            №{currentId - 1}. {prevTitle}
          </p>
        )}
      </div>

      <div className="flex min-w-0 flex-col items-end gap-1.5 text-right">
        <GlassButton
          size="md"
          disabled={!hasNext}
          iconPosition="end"
          icon={<HugeiconsIcon icon={ArrowRight01Icon} />}
          onClick={() => hasNext && onSelect(currentId + 1)}
          className="w-full justify-end !px-3.5 sm:w-auto sm:!px-5"
        >
          <span className="sm:hidden">Далее</span>
          <span className="hidden sm:inline">Следующий</span>
        </GlassButton>
        {hasNext && nextTitle && (
          <p className="line-clamp-1 max-w-full px-1 text-xs text-[var(--ink-tertiary)]">
            №{currentId + 1}. {nextTitle}
          </p>
        )}
      </div>
    </nav>
  );
}
