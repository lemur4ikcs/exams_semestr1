import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'));
const questions = read('calculus-exam-questions.json');
const old = read('calculus.json').tickets;

test('official questions use a complete, distinct 1…95 namespace', () => {
  assert.deepEqual(questions.map(q => q.id), Array.from({ length: 95 }, (_, i) => i + 1));
  assert.deepEqual(old.map(t => t.id), Array.from({ length: 76 }, (_, i) => i + 1));
});

test('each question references identifiable material or explicitly lists gaps', () => {
  const validIds = new Set(old.map(t => t.id));
  for (const q of questions) {
    const at = 'Question #' + q.id;
    assert.ok(q.title.trim() && Number.isInteger(q.page) && q.page > 0, at);
    assert.ok(['full', 'partial'].includes(q.status), at);
    assert.ok(Array.isArray(q.oldTickets) && q.oldTickets.every(id => validIds.has(id)), at);
    assert.equal(new Set(q.oldTickets).size, q.oldTickets.length, at);
    assert.ok(Array.isArray(q.supplements), at);
    for (const s of q.supplements) {
      assert.ok(s.html.trim() && s.pages.length && s.pages.every(n => Number.isInteger(n) && n > 0), at);
    }
    assert.ok(typeof q.notes === 'string' && typeof q.missing === 'string', at);
    if (q.status === 'partial') assert.ok(q.missing.trim(), at);
    else assert.ok(!q.missing.trim() && (q.oldTickets.length || q.supplements.length), at);
  }
});
