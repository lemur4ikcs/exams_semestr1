import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWeakQueue, sliceWeakRound } from '../src/lib/weakQueue.ts';

const physics = JSON.parse(
  readFileSync(new URL('../src/data/physics.json', import.meta.url), 'utf8'),
);
const geometry = JSON.parse(
  readFileSync(new URL('../src/data/geometry.json', import.meta.url), 'utf8'),
);
const calculusOfficial = JSON.parse(
  readFileSync(
    new URL('../src/data/calculus-exam-questions.json', import.meta.url),
    'utf8',
  ),
);

test('marked-only mode returns empty queue when zero items are marked', () => {
  const ids = [1, 2, 3, 4, 5, 6];
  const queue = buildWeakQueue(ids, () => false, () => false, 'marked-only');
  assert.deepEqual(queue.markedIds, []);
  assert.deepEqual(queue.activeIds, []);
  assert.deepEqual(sliceWeakRound(queue.activeIds, '5'), []);
  assert.deepEqual(queue.combinedIds, ids);
});

test('marked-only mode with 2 marks and round size 5 never pads with unlearned items', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7];
  const marked = new Set([3, 6]);
  const learned = new Set([1]);
  const queue = buildWeakQueue(
    ids,
    (id) => marked.has(id),
    (id) => learned.has(id),
    'marked-only',
  );
  assert.deepEqual(queue.markedIds, [3, 6]);
  assert.deepEqual(queue.activeIds, [3, 6]);
  assert.deepEqual(sliceWeakRound(queue.activeIds, '5'), [3, 6]);
  assert.deepEqual(sliceWeakRound(queue.activeIds, '10'), [3, 6]);
  assert.deepEqual(sliceWeakRound(queue.activeIds, 'all'), [3, 6]);
});

test('marked-and-unlearned puts marked first, then unlearned, without duplicates', () => {
  const ids = [1, 2, 3, 4, 5, 3, 6, 2, 7];
  const marked = new Set([5, 2]);
  const learned = new Set([1, 4, 5]); // 5 is both marked and learned -> stays in marked only
  const queue = buildWeakQueue(
    ids,
    (id) => marked.has(id),
    (id) => learned.has(id),
    'marked-and-unlearned',
  );
  assert.deepEqual(queue.markedIds, [2, 5]);
  assert.deepEqual(queue.unlearnedIds, [3, 6, 7]);
  assert.deepEqual(queue.combinedIds, [2, 5, 3, 6, 7]);
  assert.deepEqual(queue.activeIds, [2, 5, 3, 6, 7]);
  assert.equal(new Set(queue.combinedIds).size, queue.combinedIds.length);
  assert.deepEqual(sliceWeakRound(queue.activeIds, '5'), [2, 5, 3, 6, 7]);
});

test('weak queue covers all 58 physics tickets, 74 geometry questions, and 95 calculus questions', () => {
  const physIds = physics.tickets.map((t) => t.id);
  const geoIds = geometry.questions.map((q) => q.id);
  const calcIds = calculusOfficial.map((q) => q.id);

  assert.equal(physIds.length, 58);
  assert.equal(geoIds.length, 74);
  assert.equal(calcIds.length, 95);

  // Geometry questions №3 and №7 have no flashcards but must still appear in weak queue
  const geoMarked = new Set([3, 7]);
  const geoQueueMarked = buildWeakQueue(
    geoIds,
    (id) => geoMarked.has(id),
    () => false,
    'marked-only',
  );
  assert.deepEqual(sliceWeakRound(geoQueueMarked.activeIds, '5'), [3, 7]);

  const geoQueueAll = buildWeakQueue(
    geoIds,
    (id) => geoMarked.has(id),
    () => false,
    'marked-and-unlearned',
  );
  assert.equal(geoQueueAll.combinedIds.length, 74);
  assert.deepEqual(geoQueueAll.combinedIds.slice(0, 2), [3, 7]);

  const calcMarked = new Set([1, 95]);
  const calcQueueAll = buildWeakQueue(
    calcIds,
    (id) => calcMarked.has(id),
    () => false,
    'marked-and-unlearned',
  );
  assert.equal(calcQueueAll.combinedIds.length, 95);
  assert.deepEqual(calcQueueAll.combinedIds.slice(0, 2), [1, 95]);
});
