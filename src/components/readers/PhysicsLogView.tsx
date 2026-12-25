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
      (t) =>
        t.logHtml &&
        (sectionFilter === 'all' || t.section === sectionFilter),
    );
  }, [sectionFilter]);

  return (
    <section className="mx-auto w-full max-w-[900px] space-y-6">
      <header className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
        <h1 className="type-title text-[22px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          Дополнения к конспекту по физике
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Журнал расширенных выводов, формул и уточнений по всем {PHYSICS_DATA.tickets.length} билетам курса Е. В. Хангуляна. Нажмите на билет, чтобы раскрыть подробности.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`apple-press min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors ${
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
              className={`apple-press min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors ${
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

      <div className="subject-card-backdrop overflow-hidden rounded-[26px] border border-[var(--border-hairline)] p-3 sm:p-4">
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
                      Открыть билет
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
