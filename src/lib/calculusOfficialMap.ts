import type { OfficialRatings } from './calculusOfficialProgress.ts';
import type {
  CalculusCardItem,
  CalculusClozeItem,
  CalculusDataset,
  CalculusProofItem,
} from '../types/study.ts';

export interface OfficialQuestionRef {
  id: number;
  title: string;
  oldTickets: number[];
}

export interface OfficialMappingMeta {
  officialId: number;
  officialIds: number[];
  officialTitle: string;
  displayLabel: string;
}

export type OfficialCalculusCard = CalculusCardItem & OfficialMappingMeta;
export type OfficialCalculusCloze = CalculusClozeItem & OfficialMappingMeta;
export type OfficialCalculusProof = CalculusProofItem & OfficialMappingMeta;

export interface ClozePart {
  type: 'text' | 'blank';
  content: string;
  blankIndex?: number;
}

export function stripLegacyTicketPrefix(label: string): string {
  return label.replace(/^\s*Билет\s*№?\s*\d+\s*[·.:–-]\s*/i, '').trim() || label.trim();
}

export function formatOfficialBadge(officialIds: number[]): string {
  if (officialIds.length === 0) return 'Вопрос';
  if (officialIds.length === 1) return `Вопрос №${officialIds[0]}`;
  return `Вопросы ${officialIds.map((id) => `№${id}`).join(', ')}`;
}

export function parseClozeTemplate(template: string): ClozePart[] {
  const parts: ClozePart[] = [];
  const re = /\[\[([\s\S]*?)\]\]/g;
  let last = 0;
  let blankIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template)) !== null) {
    if (m.index > last) {
      parts.push({ type: 'text', content: template.slice(last, m.index) });
    }
    parts.push({ type: 'blank', content: m[1].trim(), blankIndex: blankIndex++ });
    last = re.lastIndex;
  }
  if (last < template.length) {
    parts.push({ type: 'text', content: template.slice(last) });
  }
  return parts;
}

export function matchOfficialScope(
  officialIds: number[],
  scope: string,
  ratings: OfficialRatings,
): boolean {
  if (scope === 'all') return true;
  if (officialIds.length === 0) return false;
  if (scope === 'repeat') {
    return officialIds.some((id) => ratings[id] !== 'known');
  }
  const match = /^(\d+)-(\d+)$/.exec(scope);
  if (!match) return true;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return officialIds.some((id) => id >= min && id <= max);
}

export function mapCalculusToOfficial(
  officialQuestions: readonly OfficialQuestionRef[],
  calculusData: Pick<CalculusDataset, 'cardItems' | 'clozeItems' | 'proofItems'>,
): {
  cards: OfficialCalculusCard[];
  cloze: OfficialCalculusCloze[];
  proofs: OfficialCalculusProof[];
} {
  const byOldPrimary = new Map<number, OfficialQuestionRef[]>();
  const byOldAny = new Map<number, OfficialQuestionRef[]>();

  for (const q of officialQuestions) {
    if (q.oldTickets.length > 0) {
      const first = q.oldTickets[0];
      const list = byOldPrimary.get(first) ?? [];
      list.push(q);
      byOldPrimary.set(first, list);
    }
    for (const oldId of q.oldTickets) {
      const list = byOldAny.get(oldId) ?? [];
      list.push(q);
      byOldAny.set(oldId, list);
    }
  }

  const resolve = (oldTicketId: number, fallbackLabel: string): OfficialMappingMeta => {
    const matches = byOldPrimary.get(oldTicketId) ?? byOldAny.get(oldTicketId) ?? [];
    const sorted = [...new Map(matches.map((m) => [m.id, m])).values()].sort((a, b) => a.id - b.id);
    const officialIds = sorted.map((m) => m.id);
    const primary = sorted[0];
    const clean = stripLegacyTicketPrefix(fallbackLabel);
    const officialId = primary?.id ?? oldTicketId;
    return {
      officialId,
      officialIds: officialIds.length ? officialIds : [oldTicketId],
      officialTitle: primary?.title ?? fallbackLabel,
      displayLabel: `${formatOfficialBadge(officialIds.length ? officialIds : [oldTicketId])}${clean ? ` · ${clean}` : ''}`,
    };
  };

  return {
    cards: calculusData.cardItems
      .map((item) => ({ ...item, ...resolve(item.ticketId, item.label) }))
      .sort((a, b) => a.officialId - b.officialId || a.id.localeCompare(b.id)),
    cloze: calculusData.clozeItems
      .map((item) => ({ ...item, ...resolve(item.ticketId, item.label) }))
      .sort((a, b) => a.officialId - b.officialId || a.id.localeCompare(b.id)),
    proofs: calculusData.proofItems
      .map((item) => ({ ...item, ...resolve(item.ticketId, item.label) }))
      .sort((a, b) => a.officialId - b.officialId || a.id.localeCompare(b.id)),
  };
}
