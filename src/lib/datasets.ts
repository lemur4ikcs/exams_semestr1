import calculusRaw from '@/data/calculus.json';
import geometryRaw from '@/data/geometry.json';
import physicsRaw from '@/data/physics.json';
import type {
  CalculusDataset,
  GeometryDataset,
  PhysicsDataset,
  SearchTicketEntry,
  SubjectId,
} from '@/types/study';

export const PHYSICS_DATA = physicsRaw as PhysicsDataset;
export const GEOMETRY_DATA = geometryRaw as GeometryDataset;
export const CALCULUS_DATA = calculusRaw as CalculusDataset;

export interface SubjectMeta {
  id: SubjectId;
  title: string;
  shortTitle: string;
  lecturer: string;
  countLabel: string;
  total: number;
  defaultMode: string;
  modes: ReadonlyArray<{ value: string; label: string }>;
}

export const SUBJECTS: readonly SubjectMeta[] = [
  {
    id: 'physics',
    title: 'Физика',
    shortTitle: 'Физика',
    lecturer: 'Е. В. Хангулян · 1 семестр',
    countLabel: '58 билетов',
    total: PHYSICS_DATA.tickets.length,
    defaultMode: 'notes',
    modes: [
      { value: 'notes', label: 'Конспект' },
      { value: 'cards', label: 'Карточки' },
      { value: 'log', label: 'Дополнения' },
    ],
  },
  {
    id: 'analytic-geometry',
    title: 'Аналитическая геометрия',
    shortTitle: 'Ангем',
    lecturer: 'Е. Б. Сандаков · 1 семестр',
    countLabel: '74 вопроса',
    total: GEOMETRY_DATA.questions.length,
    defaultMode: 'theory',
    modes: [
      { value: 'theory', label: 'Теория' },
      { value: 'trainer', label: 'Тренажёр' },
      { value: 'gaps', label: 'Дописано' },
    ],
  },
  {
    id: 'calculus',
    title: 'Математический анализ',
    shortTitle: 'Матан',
    lecturer: 'А. П. Горячев · МИФИ',
    countLabel: '76 билетов',
    total: CALCULUS_DATA.tickets.length,
    defaultMode: 'theory',
    modes: [
      { value: 'theory', label: 'Теория' },
      { value: 'trainers', label: 'Тренажёры' },
    ],
  },
] as const;

export const SUBJECT_MAP: Record<SubjectId, SubjectMeta> = {
  physics: SUBJECTS[0],
  'analytic-geometry': SUBJECTS[1],
  calculus: SUBJECTS[2],
};

export const TOTAL_TICKETS_COUNT =
  PHYSICS_DATA.tickets.length +
  GEOMETRY_DATA.questions.length +
  CALCULUS_DATA.tickets.length;

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export const ALL_SEARCH_ENTRIES: SearchTicketEntry[] = [
  ...PHYSICS_DATA.tickets.map((t) => ({
    id: `physics:${t.id}`,
    subject: 'physics' as const,
    ticketId: t.id,
    title: `Билет ${t.id}. ${t.title}`,
    subtitle: `Физика · ${t.pages}`,
    searchText: `${t.id} физика ${t.title} ${t.search}`.toLowerCase(),
  })),
  ...GEOMETRY_DATA.questions.map((q) => ({
    id: `analytic-geometry:${q.id}`,
    subject: 'analytic-geometry' as const,
    ticketId: q.id,
    title: `Вопрос ${q.id}. ${q.title}`,
    subtitle: `Аналитическая геометрия · ${q.section}`,
    searchText: `${q.id} ангем геометрия ${q.section} ${q.title} ${q.blocks
      .map((b) => stripHtml(b.label + ' ' + b.html))
      .join(' ')}`.toLowerCase(),
  })),
  ...CALCULUS_DATA.tickets.map((t) => ({
    id: `calculus:${t.id}`,
    subject: 'calculus' as const,
    ticketId: t.id,
    title: t.title,
    subtitle: `Матанализ · ${t.pages}`,
    searchText: `${t.id} матан матанализ ${t.title} ${t.blocks
      .map((b) => stripHtml((b.label ?? '') + ' ' + (b.html ?? '')))
      .join(' ')}`.toLowerCase(),
  })),
];
