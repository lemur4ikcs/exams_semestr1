import officialQuestions from '../data/calculus-exam-questions.json' with { type: 'json' };
import type { CalculusDataset, SubjectId } from '../types/study.ts';
import { PHYSICS_DATA, GEOMETRY_DATA } from './datasets.ts';

export type CalculusIndex = {
  [K in keyof CalculusDataset]: Pick<CalculusDataset[K][number], 'id'>[];
};

// The browser uses a small ID-only index. The build checks these same keys
// against the migrated database with the full catalog, including future IDs.
export function progressKeysFor(calculusIndex: CalculusIndex) {
  return {
    physics: [
      ...PHYSICS_DATA.tickets.map(({id}) => `physics:ticket:${id}`),
      ...PHYSICS_DATA.tickets.map(({id}) => `physics:formula:${id}`),
    ],
    'analytic-geometry': GEOMETRY_DATA.questions.map(({id}) => `geometry:ticket:${id}`),
    calculus: [
      ...calculusIndex.tickets.map(({id}) => `calculus:ticket:${id}`),
      ...calculusIndex.cardItems.map(({id}) => `calculus:card:${id}`),
      ...calculusIndex.clozeItems.map(({id}) => `calculus:cloze:${id}`),
      ...calculusIndex.proofItems.map(({id}) => `calculus:proof:${id}`),
    ],
    calculusOfficial: officialQuestions.map(({id}) => `calculus:official:${id}`),
  };
}

export type TrainerResult = 'known' | 'done' | 'repeat';
export type TrainerResults = Record<string, TrainerResult>;

export function isTrainerKey(key: string) {
  return key.length <= 120 && /^result:(physics|analytic-geometry|calculus):[a-z][a-z0-9_-]{0,39}:[A-Za-z0-9_-]+$/.test(key);
}

export function trainerKey(subject: SubjectId, kind: string, id: string | number) {
  const key = `result:${subject}:${kind}:${id}`;
  if (!isTrainerKey(key)) throw new Error('Invalid trainer result key');
  return key;
}

export function trainerResultsFrom(fields: Record<string, unknown>): TrainerResults {
  const results: TrainerResults = {};
  for (const key of Object.keys(fields)) {
    const value = fields[key];
    if (isTrainerKey(key) && (value === 'known' || value === 'repeat' || value === 'done')) results[key] = value;
  }
  return results;
}
