import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { MathHtml } from '@/components/MathHtml';
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useChooseStudySubject } from '@/store/useStudyStore';

const NOTATION_HTML = `
<p><strong>Литература:</strong> (осн.) учебное пособие «Основы АГ и ЛА»; (доп.) Беклемишев «Курс АГ и ЛА»; Ильин, Позняк «АГ».</p>
<p><strong>Символы:</strong> $\\exists$ — существует; $\\nexists$ — не существует; $\\exists!$ — существует единственный; $\\forall$ — любой, для любого; $:$ — такой, что; $\\in,\\ni,\\notin,\\not\\ni$ — принадлежность; $\\subset,\\supset$ — включение; $\\Rightarrow$ — следует; $\\Leftrightarrow$ — тогда и только тогда (необх. и достаточно); $\\stackrel{\\text{def}}{=}$ — равно по определению; $\\mathbb{R},\\mathbb{Q},\\mathbb{Z},\\mathbb{N}$ — числовые множества; <code># ... #</code> — начало и конец док-ва; <code># б/д #</code> — без доказательства; <code>БОО</code> — без ограничения общности.</p>
`;

export function GeometryGapsView() {
  const { navigateSubject } = useChooseStudySubject();
  const aiQuestions = GEOMETRY_DATA.questions.filter((q) => q.aiAdded);

  return (
    <section className="mx-auto w-full max-w-[1240px] space-y-5">
      <header className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-7">
        <h1 className="type-title text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          Дописано по аналитической геометрии
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Курс Т. М. Ивановой: закрыты все <strong>74 из 74</strong> вопросов. Ниже перечислены{' '}
          <strong>{aiQuestions.length}</strong> билетов, где были решены упражнения «Упр» / «Сам», восстановлены формулы или дописаны недостающие выводы сверх лекционных досок.
        </p>
      </header>

      <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-7">
        <h2 className="mb-3 text-sm font-semibold text-[var(--accent-ink)]">
          Литература и обозначения с Доски 1
        </h2>
        <MathHtml html={NOTATION_HTML} />
      </div>

      <div className="subject-card-backdrop overflow-hidden rounded-[22px] border border-[var(--border-hairline)] p-2.5 sm:rounded-[26px] sm:p-4">
        <GlassAccordion variant="tiles" multiple collapsible className="w-full">
          {aiQuestions.map((q) => (
            <GlassAccordionItem key={q.id} value={`geo-gap-${q.id}`}>
              <GlassAccordionTrigger className="w-full whitespace-normal text-left">
                <span className="flex min-w-0 flex-1 items-baseline gap-2.5 text-left leading-snug">
                  <span className="tabular shrink-0 font-semibold text-[var(--accent-ink)]">
                    №{q.id}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-medium">{q.title}</span>
                </span>
              </GlassAccordionTrigger>
              <GlassAccordionContent>
                <div className="space-y-3 pt-1">
                  <div className="inline-flex rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                    Дописано вне лекций
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                    {q.aiSummary}
                  </p>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <span className="text-xs text-[var(--ink-tertiary)]">{q.section}</span>
                    <GlassButton
                      size="sm"
                      material="tinted"
                      className="bg-[#0071e3] text-white"
                      onClick={() => navigateSubject('analytic-geometry', q.id, 'theory')}
                    >
                      Открыть вопрос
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
