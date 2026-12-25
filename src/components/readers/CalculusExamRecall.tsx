import { useId, useState, type ReactNode } from 'react';

export type RecallRating = 'repeat' | 'known';
export type RecallProps = {
  questionId: number;
  children: ReactNode;
  onPrevious?: () => void;
  onNext?: () => void;
  onShuffle?: () => void;
  onRate?: (rating: RecallRating) => void;
  rating?: RecallRating;
};

const button = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-strong)] px-3 py-2 text-center text-sm font-medium leading-snug text-[var(--ink-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-ink)]';
const accent = ' bg-[var(--accent-soft)] text-[var(--accent-ink)]';
const plain = ' bg-[var(--surface-sheet)]';

// Key the session itself: history Back, sequential and shuffled navigation all
// start concealed on the first render, including a return to a seen question.
export default function CalculusExamRecall(props: RecallProps) {
  return <RecallSession key={props.questionId} {...props} />;
}

function RecallSession({ questionId, children, rating, onRate, onPrevious, onNext, onShuffle }: RecallProps) {
  const [shown, setShown] = useState(false);
  const panelId = useId();
  return <section aria-label={'Самопроверка по вопросу ' + questionId} className="mt-5 min-w-0">
    <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 sm:p-4">
      <h2 className="text-base font-semibold">Самопроверка</h2>
      <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">Попробуй ответить без подсказок, а затем сверься с материалом.</p>
      <button type="button" className={button + accent} aria-controls={panelId} aria-expanded={shown} onClick={() => setShown(v => !v)}>{shown ? 'Скрыть ответ' : 'Показать ответ'}</button>
    </div>
    <div id={panelId} hidden={!shown} className="min-w-0">{shown && children}</div>
    {shown && onRate && <fieldset className="mt-4 min-w-0 rounded-xl border border-[var(--border-hairline)] p-3.5">
      <legend className="px-1 text-sm font-semibold">Как вспомнилось?</legend>
      <div className="flex flex-wrap gap-2">
        {(['repeat', 'known'] as const).map(value => <button key={value} type="button" aria-pressed={rating === value} className={button + (rating === value ? accent : plain)} onClick={() => onRate(value)}>{rating === value && <span aria-hidden="true" className="mr-1">✓</span>}{value === 'repeat' ? 'Повторить' : 'Знаю'}</button>)}
      </div>
    </fieldset>}
    {(onPrevious || onNext || onShuffle) && <nav aria-label="Вопросы для самопроверки" className="mt-4 flex flex-wrap gap-2">
      {onPrevious && <button type="button" className={button + plain} onClick={onPrevious}>← Предыдущий</button>}
      {onNext && <button type="button" className={button + plain} onClick={onNext}>Следующий →</button>}
      {onShuffle && <button type="button" className={button + plain} onClick={onShuffle}>Случайный вопрос</button>}
    </nav>}
  </section>;
}
