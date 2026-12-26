// Positions count lecture blocks in reading order, including proofs even
// when collapsed. Unlisted supplements follow the full answer.
const supplementAfter: Partial<Record<number, number>> = {
  1: 13, // denominator convention before the rational numbers
  2: 6,  // negation of the bound before the existence proof
  7: 6,  // sign before sign preservation
  12: 2, // Pascal identity before the binomial theorem
  13: 4, // example before upper and lower limits
  64: 3, // conventions for infinite derivatives
  75: 5, // clarification of the constant-function corollary
  88: 2, // binomial expansion before the logarithm
};

const definitionAfter: Partial<Record<number, number>> = {
  1: 11, // countable and finite sets
  64: 3, // ordinary, right and left derivatives
};

type Part<T> = { kind: 'source'; blocks: T[] } | { kind: 'definition' } | { kind: 'supplement'; index: number };

export function calculusAnswerOrder<T>(id: number, source: T[], supplementCount: number) {
  const blocks = source.slice();
  // Keep each theorem and its proof together.
  if (id === 5) blocks.splice(6, 0, ...blocks.splice(1, 4)); // boundedness before the last theorem
  if (id === 13) blocks.splice(1, 0, ...blocks.splice(3, 1)); // partial limit before its theorem

  const parts: Part<T>[] = [];
  let start = 0;
  function flush(end: number) {
    if (end > start) parts.push({ kind: 'source', blocks: blocks.slice(start, end) });
    start = end;
  }
  const definition = definitionAfter[id];
  if (definition !== undefined) {
    flush(definition);
    parts.push({ kind: 'definition' });
  }
  for (let index = 0; index < supplementCount; index++) {
    flush(index === 0 ? supplementAfter[id] ?? blocks.length : blocks.length);
    parts.push({ kind: 'supplement', index });
  }
  flush(blocks.length);
  return { parts, inlineDefinition: definition !== undefined };
}
