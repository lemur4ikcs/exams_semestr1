import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { MathHtml } from '@/components/MathHtml';
import { GEOMETRY_DATA } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';

const NOTATION_HTML = `
<p><strong>Литература:</strong> (осн.) Сандаков Е.Б. «Основы АГ и ЛА»; (доп.) Беклемишев «Курс АГ и ЛА»; Ильин, Позняк «АГ».</p>
<p><strong>Символы:</strong> $\\exists$ — существует; $\\nexists$ — не существует; $\\exists!$ — существует единственный; $\\forall$ — любой, для любого; $:$ — такой, что; $\\in,\\ni,\\notin,\\not\\ni$ — принадлежность; $\\subset,\\supset$ — включение; $\\Rightarrow$ — следует; $\\Leftrightarrow$ — тогда и только тогда (необх. и достаточно); $\\stackrel{\\text{def}}{=}$ — равно по определению; $\\mathbb{R},\\mathbb{Q},\\mathbb{Z},\\mathbb{N}$ — числовые множества; <code># ... #</code> — начало и конец док-ва; <code># б/д #</code> — без доказательства; <code>БОО</code> — без ограничения общности.</p>
`;

export function GeometryGapsView() {
  const { navigateSubject } = useStudy();
  const aiQuestions = GEOMETRY_DATA.questions.filter((q) => q.aiAdded);

  return (
    <section className="mx-auto w-full max-w-[900px] space-y-5">
      <header className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
        <h1 className="type-title text-[22px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          Обозначения и реестр дописанного
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Все <strong>74 из 74</strong> экзаменационных вопросов полностью закрыты. Ниже перечислены{' '}
          <strong>{aiQuestions.length}</strong> билетов, где были решены «Упр»/«Сам», восстановлены повреждённые формулы из файлов лектора или дописаны недостающие выводы строго в стиле и обозначениях Е. Б. Сандакова.
        </p>
      </header>

      <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-5 shadow-[var(--sheet-shadow)] sm:p-7">
        <h2 className="mb-3 text-sm font-semibold text-[var(--accent-ink)]">
          Литература и обозначения с Доски 1
        </h2>
        <MathHtml html={NOTATION_HTML} />
      </div>

      <div className="subject-card-backdrop overflow-hidden rounded-[26px] border border-[var(--border-hairline)] p-3 sm:p-4">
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
