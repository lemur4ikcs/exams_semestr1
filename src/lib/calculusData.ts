import { applyCalculusLectureCorrections } from '@/lib/calculusLectureCorrections';
import calculusRaw from '@/data/calculus.json';
import type { CalculusDataset } from '@/types/study';

export const CALCULUS_DATA = applyCalculusLectureCorrections(calculusRaw as CalculusDataset);
