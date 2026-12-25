import { useState } from 'react';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { MathHtml } from '@/components/MathHtml';
import questions from '@/data/calculus-exam-questions.json';
import { useChooseStudySubject } from '@/store/useStudyStore';

const additions = questions.filter(question => question.supplements.length > 0);
const incomplete = questions.filter(question => question.status === 'partial' && question.missing.trim());
const categories = [
  { value: 'additions', label: `Дополнения · ${additions.length}` },
  { value: 'gaps', label: `Пробелы · ${incomplete.length}` },
] as const;

export default function CalculusOfficialNotes() {
  const { navigateSubject } = useChooseStudySubject();
  const [category, setCategory] = useState<'additions' | 'gaps'>('additions');
  const gaps = category === 'gaps';
  const items = gaps ? incomplete : additions;

  return (
    <section className="mx-auto w-full max-w-[1240px] space-y-5">
      <header className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3.5 py-4 shadow-[var(--sheet-shadow)] sm:rounded-[24px] sm:p-7">
        <h1 className="type-title text-[21px] font-semibold text-[var(--ink-primary)] sm:text-[27px]">
          Дополнения и пробелы
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          К <strong>{additions.length}</strong> вопросам добавлены фрагменты из лекций А. П. Горячева.
          Ещё у <strong>{incomplete.length}</strong> из {questions.length} вопросов отмечено, какого материала не хватает.
          Один вопрос может быть в обоих списках.
        </p>
        <div className="apple-scroll mt-4 overflow-x-auto pb-1">
          <GlassTabs aria-label="Материалы по матанализу" size="sm" value={category}
            onValueChange={setCategory} options={categories} />
        </div>
      </header>

      <div className="subject-card-backdrop overflow-hidden rounded-[22px] border border-[var(--border-hairline)] p-2.5 sm:rounded-[26px] sm:p-4">
        <GlassAccordion key={category} variant="tiles" multiple collapsible className="w-full">
          {items.map(question => (
            <GlassAccordionItem key={question.id} value={`math-${category}-${question.id}`}>
              <GlassAccordionTrigger className="w-full whitespace-normal text-left">
                <span className="flex min-w-0 flex-1 items-baseline gap-2.5 text-left leading-snug">
                  <span className="tabular shrink-0 font-semibold text-[var(--accent-ink)]">№{question.id}</span>
                  <span className="min-w-0 flex-1 break-words font-medium">{question.title}</span>
                </span>
              </GlassAccordionTrigger>
              <GlassAccordionContent>
                <div className="space-y-3 pt-1">
                  {gaps ? (
                    <>
                      <span className="inline-flex rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                        Чего не хватает
                      </span>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-primary)]">
                        {question.missing}
                      </p>
                    </>
                  ) : question.supplements.map((excerpt, index) => (
                    <section key={index} className="space-y-1">
                      <h2 className="text-xs font-semibold text-[var(--ink-secondary)]">
                        Лекции Горячева, стр. {excerpt.pages.join(', ')}
                      </h2>
                      <MathHtml html={excerpt.html} zoomableDiagrams={false} />
                    </section>
                  ))}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <span className="text-xs text-[var(--ink-tertiary)]">Экзаменационный список, стр. {question.page}</span>
                    <GlassButton size="sm" material="tinted" className="bg-[#0071e3] text-white"
                      onClick={() => navigateSubject('calculus', question.id, 'theory')}>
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

export { CalculusOfficialNotes };
