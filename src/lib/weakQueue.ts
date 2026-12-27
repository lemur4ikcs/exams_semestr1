export type WeakQueueMode = 'marked-only' | 'marked-and-unlearned';
export type WeakRoundSize = '5' | '10' | 'all';

export interface WeakQueueResult {
  markedIds: number[];
  unlearnedIds: number[];
  combinedIds: number[];
  activeIds: number[];
}

export function buildWeakQueue(
  orderedIds: readonly number[],
  isMarked: (id: number) => boolean,
  isLearned: (id: number) => boolean,
  mode: WeakQueueMode,
): WeakQueueResult {
  const seen = new Set<number>();
  const markedIds: number[] = [];
  const unlearnedIds: number[] = [];

  for (const id of orderedIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (isMarked(id)) {
      markedIds.push(id);
    } else if (!isLearned(id)) {
      unlearnedIds.push(id);
    }
  }

  const combinedIds = [...markedIds, ...unlearnedIds];
  const activeIds = mode === 'marked-only' ? markedIds : combinedIds;

  return { markedIds, unlearnedIds, combinedIds, activeIds };
}

export function sliceWeakRound(
  sourceIds: readonly number[],
  roundSize: WeakRoundSize,
): number[] {
  if (sourceIds.length === 0) return [];
  if (roundSize === 'all') return [...sourceIds];
  const limit = Math.min(Number(roundSize), sourceIds.length);
  return sourceIds.slice(0, limit);
}
