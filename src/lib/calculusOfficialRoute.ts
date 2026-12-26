export type OfficialRoute = { questionId?: number; legacySource?: number; recall: boolean; notes?: true; cheat?: true };

type SourceMatch = { id: number; oldTickets: readonly number[] };

const positive = (value: string | null | undefined) =>
  value !== null && value !== undefined && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : undefined;

export function officialCalculusUrl(questionId?: number, recall = false, legacySource?: number, notes = false, cheat = false): string {
  const params = new URLSearchParams();
  if (notes) params.set('view', 'notes');
  else if (cheat) params.set('view', 'cheat');
  else if (recall) params.set('recall', '1');
  if (legacySource !== undefined) params.set('source', String(legacySource));
  return '#/calculus/exam' + (questionId === undefined ? '' : '/' + questionId) + (params.size ? '?' + params : '');
}

export function parseOfficialCalculus(segments: string[], query: string, questions: readonly SourceMatch[]): OfficialRoute {
  const params = new URLSearchParams(query);
  if (segments[1] === 'exam') {
    const source = positive(params.get('source'));
    const view = params.get('view');
    return {
      questionId: segments[2] === undefined ? undefined : positive(segments[2]) ?? -1,
      legacySource: source !== undefined && questions.some(q => q.oldTickets[0] === source) ? source : undefined,
      recall: view !== 'notes' && view !== 'cheat' && params.get('recall') === '1',
      ...(view === 'notes' ? { notes: true as const } : {}),
      ...(view === 'cheat' ? { cheat: true as const } : {}),
    };
  }
  const oldNumber = positive(segments[1]);
  const matches = oldNumber === undefined ? [] : questions.filter(q => q.oldTickets[0] === oldNumber);
  return {
    questionId: matches.length === 1 ? matches[0].id : undefined,
    legacySource: matches.length > 1 ? oldNumber : undefined,
    recall: ['trainers', 'recall'].includes(params.get('mode') ?? ''),
  };
}
