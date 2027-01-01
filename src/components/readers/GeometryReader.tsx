import { Fragment, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  RefreshIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import { MathHtml } from '@/components/MathHtml';
import { TicketPager } from '@/components/TicketPager';
import { geometryProperties } from '@/lib/geometryProperties';
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';
import { StudyProofBlock, TicketAddedBanner } from './StudyTicketParts';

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
      toast.info(`Вопрос №${question.id} добавлен в «Требует повторения»`);
    }
  };

  const diagramKeys = Array.isArray(question.diagrams)
    ? question.diagrams
    : question.diagrams
      ? [question.diagrams]
      : [];

  // Construction sketches follow the definitions. For conics and surfaces
  // the title asks for the sketch after the properties or section analysis.
  const diagramBlock = question.id >= 48 ? question.blocks.length - 1 : 0;

  return (
    <article className="mx-auto w-full max-w-[1240px] overflow-x-clip rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-8 lg:p-10">
      <header className="border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-ink)]">
              Вопрос {question.id} из {GEOMETRY_DATA.questions.length}
            </span>
            <span>{question.section} · Т. М. Иванова</span>
          </div>
        </div>

        <h1 className="type-title mt-3 text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          {question.title}
        </h1>

        {question.aiAdded && (
          <TicketAddedBanner title="Дописано вне лекций">
            {question.aiSummary ||
              'Часть выводов или упражнений в этом вопросе восстановлена и дописана сверх досок лекции.'}
          </TicketAddedBanner>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton
              size="md"
              material="tinted"
              className={cn(
                status === 'learned' ? 'bg-[#1f7a36] text-white' : 'bg-[#0071e3] text-white',
              )}
              iconPosition="start"
              icon={
                <HugeiconsIcon
                  icon={status === 'learned' ? CheckmarkCircle02Icon : Tick02Icon}
                />
              }
              onClick={() => handleStatus('learned')}
            >
              {status === 'learned' ? 'Изучено' : 'Изучил'}
            </GlassButton>

            <GlassButton
              size="md"
              material={status === 'repeat' ? 'tinted' : 'clear'}
              className={cn(status === 'repeat' && 'bg-[#a34800] text-white')}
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

      {/* Theory blocks */}
      <div className="study-prose mt-5">
        {question.blocks.map((block, idx) => {
          const isSupplementedBlock =
            /дописано|упр|сам|восстановлено/i.test(block.label);
          const content = (
            <>
              <h2>{block.label}</h2>
              <MathHtml html={geometryProperties(block.html)} />
              {block.proof && (
                <StudyProofBlock
                  key={`${question.id}-proof-${idx}`}
                  title="Доказательство"
                  defaultCollapsed={hideProofs}
                >
                  <MathHtml html={geometryProperties(block.proof)} />
                </StudyProofBlock>
              )}
            </>
          );

          return (
            <Fragment key={`${question.id}-b-${idx}`}>
              {isSupplementedBlock ? (
                <div className="added-block">{content}</div>
              ) : (
                content
              )}
              {idx === diagramBlock &&
                diagramKeys.map((key) => {
                  const html = GEOMETRY_DATA.diagrams[key];
                  return html ? <MathHtml key={key} html={html} /> : null;
                })}
            </Fragment>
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
