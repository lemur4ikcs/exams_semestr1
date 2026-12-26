import { useEffect, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { BookOpen01Icon, EyeIcon, RefreshIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { MathHtml } from '@/components/MathHtml';
import officialQuestions from '@/data/calculus-exam-questions.json';
import { mapCalculusToOfficial, stripLegacyTicketPrefix } from '@/lib/calculusOfficialMap';
import { GEOMETRY_DATA, PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { CalculusDataset, SubjectId } from '@/types/study';
import { cn } from '@/lib/utils';

interface CheatEntry {
  key: string;
  ticketId: number;
  title: string;
  section?: string;
  isRepeat: boolean;
  answerHtml: string;
  searchText: string;
  promptHtml?: string;
  badge?: string;
}

const PAGE_SIZE = 20;

function clozeToHighlightedHtml(template: string): string {
  return template.replace(
    /\[\[([\s\S]*?)\]\]/g,
    (_m, inner: string) =>
      `<strong class="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent-ink)]">${inner.trim()}</strong>`,
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export default function ExpressCheatSheet({ subject }: { subject: SubjectId }) {
  const {
    physicsRepeat,
    geometryStatuses,
    officialRatings,
    navigateSubject,
  } = useStudy();

  const [curtainOn, setCurtainOn] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [onlyRepeat, setOnlyRepeat] = useState(false);
  const [query, setQuery] = useState('');
  const [physicsSection, setPhysicsSection] = useState('all');
  const [calculusData, setCalculusData] = useState<CalculusDataset | null>(null);
  const [calcLoading, setCalcLoading] = useState(subject === 'calculus');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Only download the 1 MB calculus dataset when the student opens the calculus cheat sheet.
  useEffect(() => {
    if (subject !== 'calculus') return;
    let alive = true;
    setCalcLoading(true);
    import('@/lib/calculusData')
      .then((mod) => {
        if (alive) {
          setCalculusData(mod.CALCULUS_DATA);
          setCalcLoading(false);
        }
      })
      .catch(() => {
        if (alive) setCalcLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [subject]);

  // Reset per-row reveals when switching subject or toggling curtain.
  useEffect(() => {
    setRevealed({});
  }, [subject, curtainOn]);

  const entries = useMemo<CheatEntry[]>(() => {
    if (subject === 'physics') {
      return PHYSICS_DATA.tickets.map((t) => ({
        key: `phys-${t.id}`,
        ticketId: t.id,
        title: t.title,
        section: t.section,
        isRepeat: Boolean(physicsRepeat[t.id]),
        answerHtml: t.cardAnswerHtml,
        searchText: `${t.id} ${t.title} ${t.pages} ${t.search}`.toLowerCase(),
      }));
    }

    if (subject === 'analytic-geometry') {
      const covered = new Set<number>();
      const list: CheatEntry[] = [];
      for (const fc of GEOMETRY_DATA.flashcards) {
        covered.add(fc.qId);
        list.push({
          key: `geo-fc-${fc.id}`,
          ticketId: fc.qId,
          title: GEOMETRY_DATA.questions.find((q) => q.id === fc.qId)?.title ?? fc.front,
          promptHtml: fc.front,
          isRepeat: geometryStatuses[fc.qId] === 'repeat',
          answerHtml: `<p>${fc.back}</p>`,
          searchText: `${fc.qId} ${fc.front} ${fc.back}`.toLowerCase(),
        });
      }
      for (const q of GEOMETRY_DATA.questions) {
        if (covered.has(q.id)) continue;
        const first = q.blocks[0];
        if (!first) continue;
        list.push({
          key: `geo-q-${q.id}`,
          ticketId: q.id,
          title: q.title,
          isRepeat: geometryStatuses[q.id] === 'repeat',
          answerHtml: first.html,
          searchText: `${q.id} ${q.title} ${stripTags(first.html)}`.toLowerCase(),
        });
      }
      return list.sort((a, b) => a.ticketId - b.ticketId);
    }

    if (!calculusData) return [];
    const mapped = mapCalculusToOfficial(officialQuestions, calculusData);
    const byOfficial = new Map<
      number,
      { title: string; blocks: string[]; searchParts: string[] }
    >();

    for (const q of officialQuestions) {
      byOfficial.set(q.id, { title: q.title, blocks: [], searchParts: [String(q.id), q.title] });
    }

    for (const card of mapped.cards) {
      const bucket = byOfficial.get(card.officialId);
      if (!bucket) continue;
      const cleanLabel = stripLegacyTicketPrefix(card.label);
      const heading = cleanLabel ? `<strong>${escapeHtml(cleanLabel)}.</strong> ` : '';
      bucket.blocks.push(`<div class="mb-2 last:mb-0">${heading}${card.answerHtml}</div>`);
      bucket.searchParts.push(cleanLabel, stripTags(card.prompt), stripTags(card.answerHtml));
    }

    for (const cl of mapped.cloze) {
      const bucket = byOfficial.get(cl.officialId);
      if (!bucket) continue;
      if (bucket.blocks.length >= 2) continue;
      const cleanLabel = stripLegacyTicketPrefix(cl.label);
      bucket.blocks.push(
        `<div class="mb-2 last:mb-0"><p>${cleanLabel ? `<strong>${escapeHtml(cleanLabel)}:</strong> ` : ''}${clozeToHighlightedHtml(cl.template)}</p></div>`,
      );
      bucket.searchParts.push(cleanLabel, cl.template);
    }

    return officialQuestions.map((q) => {
      const bucket = byOfficial.get(q.id)!;
      const answerHtml =
        bucket.blocks.length > 0
          ? bucket.blocks.slice(0, 4).join('')
          : `<p class="text-[var(--ink-secondary)]">${escapeHtml(q.notes || 'Откройте полный ответ в теории.')}</p>`;
      return {
        key: `calc-${q.id}`,
        ticketId: q.id,
        title: q.title,
        isRepeat: officialRatings[q.id] === 'repeat',
        answerHtml,
        searchText: bucket.searchParts.join(' ').toLowerCase(),
        badge: q.status === 'partial' ? 'Есть пробелы' : undefined,
      };
    });
  }, [subject, physicsRepeat, geometryStatuses, officialRatings, calculusData]);

  const physicsSectionOptions = useMemo(
    () => [
      { value: 'all', label: 'Все разделы' },
      ...PHYSICS_DATA.sections.map((s) => ({ value: s.id, label: s.title })),
    ],
    [],
  );

  const repeatCount = useMemo(
    () => entries.filter((e) => e.isRepeat).length,
    [entries],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (onlyRepeat && !item.isRepeat) return false;
      if (subject === 'physics' && physicsSection !== 'all' && item.section !== physicsSection) {
        return false;
      }
      if (q && !item.searchText.includes(q)) return false;
      return true;
    });
  }, [entries, onlyRepeat, subject, physicsSection, query]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [subject, onlyRepeat, physicsSection, query]);

  const hasMore = visibleCount < filtered.length;
  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entriesList) => {
        if (entriesList.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, filtered.length]);

  const toggleRow = (key: string) => {
    setRevealed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    for (const item of filtered) next[item.key] = true;
    setRevealed(next);
  };

  const hideAll = () => setRevealed({});

  const openTheory = (ticketId: number) => {
    if (subject === 'calculus') {
      window.location.hash = `#/calculus/exam/${ticketId}`;
    } else {
      navigateSubject(subject, ticketId, subject === 'physics' ? 'notes' : 'theory');
    }
  };

  const subjectLabel =
    subject === 'physics'
      ? 'Физика · 58 билетов'
      : subject === 'analytic-geometry'
        ? 'Аналитическая геометрия · 74 вопроса'
        : `Матанализ · ${officialQuestions.length} вопросов`;

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="type-title text-base font-semibold text-[var(--ink-primary)] sm:text-lg">
              Экспресс-шпаргалка перед аудиторией
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {subjectLabel} · показано {filtered.length} из {entries.length}
            </p>
          </div>
          <Switch
            size="sm"
            label="Режим шторки (скрыть формулы)"
            checked={curtainOn}
            onChange={setCurtainOn}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-0 flex-1 basis-[200px]">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]">
              <HugeiconsIcon icon={Search01Icon} size={16} />
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по номеру или формуле…"
              aria-label="Поиск по шпаргалке"
              className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 pl-9 pr-3 text-sm text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-tertiary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]"
            />
          </div>

          {subject === 'physics' && (
            <GlassSelect
              label="Раздел физики"
              value={physicsSection}
              onValueChange={(v) => setPhysicsSection(v ?? 'all')}
              options={physicsSectionOptions}
            />
          )}

          <GlassButton
            size="sm"
            material={onlyRepeat ? 'tinted' : 'clear'}
            className={cn(onlyRepeat && 'bg-[#a34800] text-white')}
            iconPosition="start"
            icon={<HugeiconsIcon icon={RefreshIcon} />}
            onClick={() => setOnlyRepeat((v) => !v)}
          >
            На повторении ({repeatCount})
          </GlassButton>

          {curtainOn && (
            <div className="flex items-center gap-1.5">
              <GlassButton size="sm" onClick={revealAll}>
                Показать все
              </GlassButton>
              <GlassButton size="sm" onClick={hideAll}>
                Скрыть все
              </GlassButton>
            </div>
          )}
        </div>
      </div>

      {calcLoading ? (
        <div
          role="status"
          className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center text-sm text-[var(--ink-secondary)] shadow-[var(--sheet-shadow)]"
        >
          Готовим формулы по матанализу…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center shadow-[var(--sheet-shadow)]">
          <p className="text-sm font-medium text-[var(--ink-primary)]">По выбранному фильтру ничего не найдено</p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Сбросьте поиск или выключите фильтр «На повторении».
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] shadow-[var(--sheet-shadow)] sm:rounded-[24px]">
          {visibleItems.map((item) => {
            const isOpen = !curtainOn || Boolean(revealed[item.key]);
            return (
              <article
                key={item.key}
                className="min-w-0 p-3.5 [content-visibility:auto] [contain-intrinsic-size:auto_140px] sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="tabular rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--accent-ink)]">
                        №{item.ticketId}
                      </span>
                      {item.isRepeat && (
                        <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 font-semibold text-[var(--warning)]">
                          Повторить
                        </span>
                      )}
                      {item.badge && (
                        <span className="rounded-full border border-dashed border-[var(--border-strong)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.promptHtml ? (
                      <div className="mt-2 text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                        <MathHtml html={item.promptHtml} />
                      </div>
                    ) : (
                      <h3 className="mt-2 text-sm font-semibold leading-snug text-[var(--ink-primary)] sm:text-[15px]">
                        {item.title}
                      </h3>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openTheory(item.ticketId)}
                    className="apple-press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/80 px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-ink)]"
                  >
                    <HugeiconsIcon icon={BookOpen01Icon} size={14} />
                    <span>Теория</span>
                  </button>
                </div>

                {isOpen ? (
                  <div className="mt-3 min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/55 px-3 py-3 text-sm sm:px-4">
                    <MathHtml html={item.answerHtml} />
                    {curtainOn && (
                      <button
                        type="button"
                        onClick={() => toggleRow(item.key)}
                        className="mt-2 inline-flex min-h-9 items-center text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                      >
                        Скрыть снова
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleRow(item.key)}
                    className="apple-press mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)]/55 px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-soft)]"
                  >
                    <HugeiconsIcon icon={EyeIcon} size={16} />
                    <span>Нажмите, чтобы открыть ответ</span>
                  </button>
                )}
              </article>
            );
          })}

          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center p-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE))}
                className="apple-press inline-flex min-h-10 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-ink)]"
              >
                Показать ещё ({filtered.length - visibleCount})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
