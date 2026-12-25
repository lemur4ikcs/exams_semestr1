import corrections from '@/data/calculus-lecture-corrections.json';
import type { CalculusDataset } from '@/types/study';

// Keep exercise IDs and the raw reference dataset intact. Apply verified source
// corrections to both the reader and every matching study-mode copy.
function patch<T>(value: T, rules: { old: string; new: string }[]): T {
  if (typeof value === 'string') {
    return rules.reduce<string>((text, rule) => text.replaceAll(rule.old, () => rule.new), value) as T;
  }
  if (Array.isArray(value)) return value.map((child) => patch(child, rules)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, patch(child, rules)])) as T;
  }
  return value;
}

export function applyCalculusLectureCorrections(dataset: CalculusDataset): CalculusDataset {
  const sources = corrections as Record<string, { old: string; new: string }[] | undefined>;
  const one = <T>(item: T, ticket: number) => {
    const rules = sources[ticket];
    return rules ? patch(item, rules) : item;
  };
  return {
    tickets: dataset.tickets.map((ticket) => one(ticket, ticket.id)),
    cardItems: dataset.cardItems.map((item) => one(item, item.ticketId)),
    clozeItems: dataset.clozeItems.map((item) => one(item, item.ticketId)),
    proofItems: dataset.proofItems.map((item) => one(item, item.ticketId)),
  };
}
