import questions from '../data/calculus-exam-questions.json' with { type: 'json' };

export type OfficialRating = 'repeat' | 'known';
export type OfficialRatings = Partial<Record<number, OfficialRating>>;
export const OFFICIAL_RATINGS_KEY = 'exam_calculus_official95_self_check_v1';

export function decodeOfficialRatings(raw: string | null): OfficialRatings {
  try {
    const input: unknown = JSON.parse(raw ?? '{}');
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    return Object.fromEntries(Object.entries(input).filter(([id, value]) =>
      /^[1-9]\d*$/.test(id) && Number(id) <= questions.length && (value === 'repeat' || value === 'known'),
    ));
  } catch {
    return {};
  }
}

export function readOfficialRatings(): OfficialRatings {
  try {
    return decodeOfficialRatings(localStorage.getItem(OFFICIAL_RATINGS_KEY));
  } catch {
    return {};
  }
}

export function writeOfficialRatings(ratings: OfficialRatings): boolean {
  try {
    localStorage.setItem(OFFICIAL_RATINGS_KEY, JSON.stringify(ratings));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(OFFICIAL_RATINGS_CHANGED));
    return true;
  } catch {
    return false;
  }
}

export function pickOfficialRecall(ids: number[], ratings: OfficialRatings, exclude?: number, random = Math.random): number | undefined {
  const available = ids.filter(id => id !== exclude);
  const repeat = available.filter(id => ratings[id] === 'repeat');
  const unseen = available.filter(id => !ratings[id]);
  const pool = repeat.length ? repeat : unseen.length ? unseen : available;
  return pool[Math.floor(random() * pool.length)];
}

export const OFFICIAL_RATINGS_CHANGED = 'exam:official-calculus-ratings-changed';
