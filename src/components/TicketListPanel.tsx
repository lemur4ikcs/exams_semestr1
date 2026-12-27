import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { GlassTabs } from '@/components/liquid-glass';
import officialQuestions from '@/data/calculus-exam-questions.json';
import {
  GEOMETRY_DATA,
  PHYSICS_DATA,
  SUBJECT_MAP,
} from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';
import { cn } from '@/lib/utils';

interface TicketListPanelProps {
  subject: SubjectId;
  activeTicketId: number;
  onSelectTicket: (id: number) => void;
  className?: string;
  /** When mounted inside a Liquid Glass popover, use lightweight native pills instead of nested WebGL2 GlassTabs. */
  insideGlass?: boolean;
  open?: boolean;
  /** Closed, retained mobile panels start the next opening in their original state. */
  resetAfterClose?: number;
}

type StatusFilter = 'all' | 'todo' | 'done' | 'repeat';

const filterOptions: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'todo', label: 'Новые' },
  { value: 'repeat', label: 'Повтор' },
  { value: 'done', label: 'Готово' },
];

interface UnifiedRow {
  id: number;
  title: string;
  section?: string;
  searchBlob: string;
  status: 'none' | 'done' | 'repeat';
}

export const TicketListPanel = memo(function TicketListPanel({
  subject,
  activeTicketId,
  onSelectTicket,
  className,
  insideGlass = false,
  open = true,
  resetAfterClose = 0,
}: TicketListPanelProps) {
  const {
    physicsLearned,
    physicsRepeat,
    geometryStatuses,
    officialRatings,
    subjectProgress,
  } = useStudy();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuery('');
    setFilter('all');
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetAfterClose, subject]);

  // Only scroll the list itself. scrollIntoView would also move the
  // surrounding popover or the reading pane in some mobile browsers.
  useEffect(() => {
    if (!open) return;
    const list = scrollRef.current;
    if (!list) return;
    if (query || filter !== 'all') {
      list.scrollTop = 0;
      return;
    }
    const frame = requestAnimationFrame(() => {
      const row = list.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
      if (!row) return;
      const top = row.offsetTop;
      const height = row.offsetHeight;
      if (top < list.scrollTop || top + height > list.scrollTop + list.clientHeight) {
        list.scrollTop = top - Math.max(0, (list.clientHeight - height) / 2);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTicketId, subject, open, filter, query]);

  const meta = SUBJECT_MAP[subject];
  const prog = subjectProgress[subject];

  const rows: UnifiedRow[] = useMemo(() => {
    if (subject === 'physics') {
      const secTitles = new Map(PHYSICS_DATA.sections.map((s) => [s.id, s.title]));
      return PHYSICS_DATA.tickets.map((t) => ({
        id: t.id,
        title: t.title,
        section: secTitles.get(t.section) ?? t.section,
        searchBlob: `${t.id} ${t.title} ${t.search}`.toLowerCase().replace(/ё/g, 'е'),
        status: physicsLearned[t.id] ? 'done' : physicsRepeat[t.id] ? 'repeat' : 'none',
      }));
    }
    if (subject === 'analytic-geometry') {
      return GEOMETRY_DATA.questions.map((q) => {
        const st = geometryStatuses[q.id];
        return {
          id: q.id,
          title: q.title,
          section: q.section,
          searchBlob: `${q.id} ${q.section} ${q.title}`.toLowerCase().replace(/ё/g, 'е'),
          status: st === 'learned' ? 'done' : st === 'repeat' ? 'repeat' : 'none',
        };
      });
    }
    return officialQuestions.map((q) => {
      const start = Math.floor((q.id - 1) / 10) * 10 + 1;
      return {
        id: q.id,
        title: q.title,
        section: `Вопросы ${start}–${Math.min(start + 9, officialQuestions.length)}`,
        searchBlob: `${q.id} ${q.title}`.toLowerCase().replace(/ё/g, 'е'),
        status: officialRatings[q.id] === 'known' ? 'done' : officialRatings[q.id] === 'repeat' ? 'repeat' : 'none',
      };
    });
  }, [subject, physicsLearned, physicsRepeat, geometryStatuses, officialRatings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^№\s*/, '').replace(/ё/g, 'е');
    return rows.filter((r) => {
      if (filter === 'todo' && r.status !== 'none') return false;
      if (filter === 'done' && r.status !== 'done') return false;
      if (filter === 'repeat' && r.status !== 'repeat') return false;
      if (!q) return true;
      if (/^\d+$/.test(q)) return r.id === Number(q);
      return r.searchBlob.includes(q);
    });
  }, [rows, filter, query, subject]);

  // The popover checks focusability of every button when it opens. Skipped
  // content-visibility rows each force a separate layout during that scan.
  let lastSection = '';

  return (
    <div className={cn('flex h-full min-h-0 flex-col', className)}>
      {/* Header & progress */}
      <div className={cn('toc-filters shrink-0 space-y-3 p-3', !insideGlass && 'border-b border-[var(--border-hairline)]')}>
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold tracking-tight text-[var(--ink-primary)]">
              {meta.title}
            </h2>
            <p className="truncate text-xs text-[var(--ink-secondary)]">{meta.lecturer}</p>
          </div>
          <span className="tabular shrink-0 text-xs font-semibold text-[var(--accent-ink)]">
            {prog.done} / {prog.total}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
            style={{ width: `${prog.pct}%` }}
          />
        </div>

        {/* Local filter search */}
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--ink-tertiary)]">
            <HugeiconsIcon icon={Search01Icon} size={16} />
          </span>
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Номер или тема…"
            aria-label="Фильтр списка билетов"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] pl-9 pr-9 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Очистить фильтр"
              className="absolute inset-y-0 right-1.5 my-auto flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={15} />
            </button>
          )}
        </div>

        {insideGlass ? (
          <div
            role="radiogroup"
            aria-label="Фильтр по статусу"
            className="grid grid-flow-col gap-1 rounded-full bg-black/[0.06] p-1 dark:bg-white/[0.09]"
          >
            {filterOptions.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setFilter(opt.value as StatusFilter)}
                  className={cn(
                    'apple-press min-h-[34px] rounded-full px-2 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-[var(--surface-sheet)] text-[var(--ink-primary)] shadow-sm'
                      : 'text-[var(--ink-secondary)]',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <GlassTabs
            aria-label="Фильтр по статусу"
            size="sm"
            value={filter}
            onValueChange={(v) => setFilter(v as StatusFilter)}
            options={filterOptions}
          />
        )}
      </div>

      {/* Scrollable list */}
      <div ref={scrollRef} className="apple-scroll relative min-h-0 flex-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-[var(--ink-secondary)]">
            Ничего не подходит под фильтр.
          </div>
        ) : (
          <div className={insideGlass ? 'space-y-1.5' : 'space-y-0.5'}>
            {filtered.map((item) => {
              const showSection =
                item.section &&
                item.section !== lastSection;
              if (item.section) lastSection = item.section;
              const isActive = item.id === activeTicketId;

              return (
                <div key={item.id} className={insideGlass ? undefined : '[content-visibility:auto] [contain-intrinsic-size:auto_56px]'}>
                  {showSection && (
                    <div className="px-2.5 pb-1 pt-3 text-xs font-semibold text-[var(--ink-secondary)]">
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectTicket(item.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'apple-press flex min-h-[46px] w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                      insideGlass && 'items-center gap-3.5',
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--accent-border)]'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]',
                    )}
                  >
                    <span
                      className={cn(
                        'tabular mt-0.5 flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-lg px-1.5 text-xs font-semibold',
                        insideGlass && 'mt-0 size-8 text-sm',
                        isActive
                          ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                          : item.status === 'done'
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : item.status === 'repeat'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                              : insideGlass
                                ? 'bg-neutral-500/15 text-[var(--ink-primary)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]',
                      )}
                    >
                      {item.id}
                    </span>

                    <span className="min-w-0 flex-1 text-[13.5px] leading-snug font-medium">
                      {item.title}
                    </span>

                    {item.status === 'done' && (
                      <span
                        className="mt-1 shrink-0 text-[var(--success)]"
                        aria-label="Изучено"
                      >
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
