import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  RefreshIcon,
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
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

export function GeometryReader() {
  const { route, selectTicket, geometryStatuses, setGeometryStatus } = useStudy();
  const [hideProofs, setHideProofs] = useState(false);

  const question =
    GEOMETRY_DATA.questions.find((q) => q.id === route.ticketId) ??
    GEOMETRY_DATA.questions[0];
  const prevQ = GEOMETRY_DATA.questions.find((q) => q.id === question.id - 1);
  const nextQ = GEOMETRY_DATA.questions.find((q) => q.id === question.id + 1);
  const status = geometryStatuses[question.id] ?? null;

  const handleStatus = (next: 'learned' | 'repeat') => {
    const resolved = status === next ? null : next;
    setGeometryStatus(question.id, resolved);
    if (resolved === 'learned') {
      toast.success(`Вопрос №${question.id} отмечен изученным`);
    } else if (resolved === 'repeat') {
      toast.info(`Вопрос №${question.id} добавлен на повторение`);
    }
  };

  const diagramKeys = Array.isArray(question.diagrams)
    ? question.diagrams
    : question.diagrams
      ? [question.diagrams]
      : [];

  return (
    <article className="mx-auto w-full max-w-[880px] overflow-x-clip rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-8 lg:p-10">
      <header className="border-b border-[var(--border-hairline)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
              Вопрос {question.id} из {GEOMETRY_DATA.questions.length}
            </span>
            <span>{question.section}</span>
          </div>
          {question.aiAdded && (
            <span className="rounded-full bg-[var(--warning-soft)] px-2.5 py-0.5 font-medium text-[var(--warning)]">
              Содержит дописанный материал
            </span>
          )}
        </div>

        <h1 className="type-title mt-3.5 text-[22px] font-semibold text-[var(--ink-primary)] sm:text-[28px]">
          {question.title}
        </h1>

        {question.aiSummary && (
          <div className="mt-4 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-primary)]">
            <span className="font-semibold text-[var(--accent-ink)]">Дописано: </span>
            {question.aiSummary}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton
              size="md"
              material="tinted"
              className={cn(
                status === 'learned'
                  ? 'bg-[#248a3d] text-white'
                  : 'bg-[#0071e3] text-white',
              )}
              iconPosition="start"
              icon={
                <HugeiconsIcon
                  icon={status === 'learned' ? CheckmarkCircle02Icon : Tick02Icon}
                />
              }
              onClick={() => handleStatus('learned')}
            >
              {status === 'learned' ? 'Изучено' : 'Отметить изученным'}
            </GlassButton>

            <GlassButton
              size="md"
              material={status === 'repeat' ? 'tinted' : 'clear'}
              className={cn(
                status === 'repeat' && 'bg-[#b25000] text-white',
              )}
              iconPosition="start"
              icon={<HugeiconsIcon icon={RefreshIcon} />}
              onClick={() => handleStatus('repeat')}
            >
              {status === 'repeat' ? 'На повторении' : 'Повторить'}
            </GlassButton>
          </div>

          <Switch
            size="sm"
            label="Скрыть доказательства"
            checked={hideProofs}
            onChange={setHideProofs}
          />
        </div>
      </header>

      {/* Diagrams for this question */}
      {diagramKeys.length > 0 && (
        <div className="mt-6 space-y-3">
          {diagramKeys.map((diagKey) => {
            const diagHtml = GEOMETRY_DATA.diagrams[diagKey];
            if (!diagHtml) return null;
            return <MathHtml key={diagKey} html={diagHtml} />;
          })}
        </div>
      )}

      {/* Theory blocks */}
      <div className="mt-6 divide-y divide-[var(--border-hairline)]">
        {question.blocks.map((block, idx) => {
          const isThm = block.type === 'thm';
          return (
            <section
              key={`${question.id}-b-${idx}`}
              className={cn(
                'py-5 first:pt-0 last:pb-0',
                isThm && 'border-l-2 border-l-[var(--accent)] pl-4',
              )}
            >
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={cn(
                    'text-xs font-semibold',
                    isThm ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-secondary)]',
                  )}
                >
                  {block.label}
                </span>
              </div>

              <MathHtml html={block.html} />

              {block.proof && (
                <div className="mt-4 subject-card-backdrop rounded-2xl p-2">
                  <GlassAccordion
                    key={`${question.id}-proof-${idx}-${hideProofs ? 'closed' : 'open'}`}
                    variant="tiles"
                    collapsible
                    defaultValue={hideProofs ? [] : [`proof-${idx}`]}
                  >
                    <GlassAccordionItem value={`proof-${idx}`}>
                      <GlassAccordionTrigger>
                        <span className="text-sm font-semibold">Доказательство</span>
                      </GlassAccordionTrigger>
                      <GlassAccordionContent>
                        <MathHtml html={block.proof} className="pt-1" />
                      </GlassAccordionContent>
                    </GlassAccordionItem>
                  </GlassAccordion>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <TicketPager
        currentId={question.id}
        total={GEOMETRY_DATA.questions.length}
        prevTitle={prevQ?.title}
        nextTitle={nextQ?.title}
        onSelect={selectTicket}
      />
    </article>
  );
}
