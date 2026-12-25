import { applyCalculusLectureCorrections } from '@/lib/calculusLectureCorrections';
import officialQuestions from '@/data/calculus-exam-questions.json';
import calculusRaw from '@/data/calculus.json';
import geometryRaw from '@/data/geometry.json';
import physicsRaw from '@/data/physics.json';
import type {
  CalculusDataset,
  GeometryDataset,
  PhysicsDataset,
  SubjectId,
} from '@/types/study';

export const PHYSICS_DATA = physicsRaw as PhysicsDataset;
export const GEOMETRY_DATA = geometryRaw as GeometryDataset;
export const CALCULUS_OFFICIAL_COUNT = officialQuestions.length;
export const CALCULUS_DATA = applyCalculusLectureCorrections(calculusRaw as CalculusDataset);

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
      { value: 'notes', label: 'Теория' },
      { value: 'cards', label: 'Тренажёр' },
      { value: 'log', label: 'Дописано' },
    ],
  },
  {
    id: 'analytic-geometry',
    title: 'Аналитическая геометрия',
    shortTitle: 'Ангем',
    lecturer: 'Т. М. Иванова · 1 семестр',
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
    countLabel: `${CALCULUS_OFFICIAL_COUNT} вопросов`,
    total: CALCULUS_OFFICIAL_COUNT,
    defaultMode: 'theory',
    modes: [
      { value: 'theory', label: 'Теория' },
      { value: 'trainers', label: 'Тренажёр' },
      { value: 'gaps', label: 'Дописано' },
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
  CALCULUS_OFFICIAL_COUNT;
