import { useMemo, useState } from 'react';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { MathHtml } from '@/components/MathHtml';
import { PHYSICS_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';

export function PhysicsLogView() {
  const { navigateSubject } = useStudy();
  const [sectionFilter, setSectionFilter] = useState<string>('all');

  const items = useMemo(() => {
    return PHYSICS_DATA.tickets.filter(
      (t) => t.logHtml && (sectionFilter === 'all' || t.section === sectionFilter),
    );
  }, [sectionFilter]);

  return (
    <section className="mx-auto w-full max-w-[900px] space-y-5">
      <header className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-7">
        <h1 className="type-title text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          Дописано по физике
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Полный реестр выводов, формул и пояснений, дописанных сверх лекционного конспекта по {PHYSICS_DATA.tickets.length} билетам курса Е. В. Хангуляна.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`apple-press min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors ${
              sectionFilter === 'all'
                ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Все разделы ({PHYSICS_DATA.tickets.length})
          </button>
          {PHYSICS_DATA.sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSectionFilter(sec.id)}
              className={`apple-press min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors ${
                sectionFilter === sec.id
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {sec.title}
            </button>
          ))}
        </div>
      </header>

      <div className="subject-card-backdrop overflow-hidden rounded-[22px] border border-[var(--border-hairline)] p-2.5 sm:rounded-[26px] sm:p-4">
        <GlassAccordion variant="tiles" multiple collapsible className="w-full">
          {items.map((t) => (
            <GlassAccordionItem key={t.id} value={`phys-log-${t.id}`}>
              <GlassAccordionTrigger className="w-full whitespace-normal text-left">
                <span className="flex min-w-0 flex-1 items-baseline gap-2.5 text-left leading-snug">
                  <span className="tabular shrink-0 font-semibold text-[var(--accent-ink)]">
                    №{t.id}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-medium">{t.title}</span>
                </span>
              </GlassAccordionTrigger>
              <GlassAccordionContent>
                <div className="space-y-3 pt-1">
                  <div className="inline-flex rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                    Дописано вне лекций
                  </div>
                  <MathHtml html={t.logHtml} className="text-[15px]" />
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <span className="tabular text-xs text-[var(--ink-tertiary)]">
                      {t.pages}
                    </span>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className="bg-[#0071e3] text-white"
                      onClick={() => navigateSubject('physics', t.id, 'notes')}
                    >
                      Открыть теорию
                    </GlassButton>
                  </div>
                </div>
              </GlassAccordionContent>
            </GlassAccordionItem>
          ))}
        </GlassAccordion>
      </div>
    </section>
  );
}
