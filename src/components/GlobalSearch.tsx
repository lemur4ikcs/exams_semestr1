import { useMemo } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Atom01Icon, Compass01Icon, FunctionIcon } from '@hugeicons/core-free-icons';
import { GlassSearch, type GlassSearchLayer } from '@/components/liquid-glass/glass-search';
import { GEOMETRY_DATA, PHYSICS_DATA } from '@/lib/datasets';
import officialQuestions from '@/data/calculus-exam-questions.json';
import { useChooseStudySubject } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';
import { cn } from '@/lib/utils';

interface GlobalSearchProps {
  className?: string;
  placeholder?: string;
  onSelectComplete?: () => void;
  arrive?: boolean;
}

export function GlobalSearch({
  className,
  placeholder = 'Найти билет, теорему или формулу…',
  onSelectComplete,
  arrive = false,
}: GlobalSearchProps) {
  const { navigateSubject } = useChooseStudySubject();

  const layers: GlassSearchLayer[] = useMemo(() => {
    const physicsSections = new Map(PHYSICS_DATA.sections.map((s) => [s.id, s.title]));
    return [
      {
        value: 'physics',
        label: 'Физика',
        icon: <HugeiconsIcon icon={Atom01Icon} />,
        items: PHYSICS_DATA.tickets.map((t) => ({
          value: String(t.id),
          label: `№${t.id}. ${t.title}`,
          description: `Физика · ${t.pages}`,
          keywords: [
            String(t.id),
            'физика',
            t.section,
            physicsSections.get(t.section) ?? '',
            t.search.slice(0, 260),
          ],
        })),
      },
      {
        value: 'analytic-geometry',
        label: 'Ангем',
        icon: <HugeiconsIcon icon={Compass01Icon} />,
        items: GEOMETRY_DATA.questions.map((q) => ({
          value: String(q.id),
          label: `№${q.id}. ${q.title}`,
          description: `Аналитическая геометрия · ${q.section}`,
          keywords: [String(q.id), 'ангем', 'геометрия', q.section],
        })),
      },
      {
        value: 'calculus',
        label: 'Матан',
        icon: <HugeiconsIcon icon={FunctionIcon} />,
        items: officialQuestions.map((q) => ({
          value: String(q.id),
          label: `№${q.id}. ${q.title}`,
          description: `Матанализ · экзаменационный вопрос · стр. ${q.page}`,
          keywords: [String(q.id), `матан ${q.id}`, `матанализ ${q.id}`, `вопрос ${q.id}`, 'математический анализ'],
        })),
      },
    ];
  }, []);

  return (
    <GlassSearch
      label={`Сквозной поиск по всем предметам: ${layers.reduce((n, layer) => n + (layer.items?.length ?? 0), 0)} билетов и вопросов`}
      placeholder={placeholder}
      layers={layers}
      tint={0.88}
      blur={6}
      arrive={arrive}
      limit={30}
      empty="Ничего не найдено. Попробуйте номер билета или ключевое слово."
      className={cn('w-full', className)}
      onAction={(item, layer) => {
        const subject = layer.value as SubjectId;
        const ticketId = Number(item.value);
        if (Number.isFinite(ticketId)) {
          navigateSubject(subject, ticketId);
          onSelectComplete?.();
        }
      }}
    />
  );
}
