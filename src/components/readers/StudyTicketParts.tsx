import { useEffect, useState, type ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { File02Icon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';

interface TicketAddedBannerProps {
  title: string;
  children: ReactNode;
  ariaLabel?: string;
}

export function TicketAddedBanner({
  title,
  children,
  ariaLabel,
}: TicketAddedBannerProps) {
  return (
    <div
      role="note"
      aria-label={ariaLabel}
      className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
    >
      <span className="mt-0.5 shrink-0 text-[var(--ink-primary)]">
        <HugeiconsIcon icon={File02Icon} size={15} />
      </span>
      <span>
        <strong className="text-[var(--ink-primary)]">{title}:</strong>{' '}
        {children}
      </span>
    </div>
  );
}

interface StudyProofBlockProps {
  title: string;
  defaultCollapsed?: boolean;
  /** When true (default), syncs open/collapsed state whenever defaultCollapsed changes (e.g. header hideProofs switch). */
  syncDefault?: boolean;
  /** When true, only mounts children while expanded (used for ArchiveMaterial / RelatedMaterial). */
  lazy?: boolean;
  showLabel?: string;
  hideLabel?: string;
  children: ReactNode;
}

export function StudyProofBlock({
  title,
  defaultCollapsed = false,
  syncDefault = true,
  lazy = false,
  showLabel = 'Показать доказательство',
  hideLabel = 'Скрыть доказательство',
  children,
}: StudyProofBlockProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  useEffect(() => {
    if (syncDefault) setCollapsed(defaultCollapsed);
  }, [defaultCollapsed, syncDefault]);

  return (
    <div className={cn('proof-block', collapsed && 'is-collapsed')}>
      <div className="proof-head">
        <span>{title}</span>
        <button
          type="button"
          className="proof-reveal-btn pressable"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((prev) => !prev)}
        >
          {collapsed ? showLabel : hideLabel}
        </button>
      </div>
      {(!lazy || !collapsed) && <div className="proof-body">{children}</div>}
    </div>
  );
}
