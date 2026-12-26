import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPhysicsFormulaCloze } from '../src/lib/physicsFormulaCloze.ts';

const { tickets } = JSON.parse(readFileSync(new URL('../src/data/physics.json', import.meta.url)));

test('a short variable cannot turn prose into a formula blank', () => {
  const { segments } = buildPhysicsFormulaCloze('На $N$ равных интервалов $t_2=t_1+h$');
  assert.deepEqual(segments.filter(s => s.type === 'blank').map(s => s.content), ['$t_2=t_1+h$']);
});

test('blanks in all physics cards respect the original math boundaries', () => {
  for (const { id, cardAnswerHtml } of tickets) {
    const { segments, blankCount } = buildPhysicsFormulaCloze(cardAnswerHtml);
    assert.equal(segments.map(s => s.content).join(''), cardAnswerHtml);
    assert.ok(blankCount <= 3);
    let offset = 0;
    for (const segment of segments) {
      if (segment.type === 'blank') {
        assert.equal((cardAnswerHtml.slice(0, offset).match(/\$/g) ?? []).length % 2, 0, String(id));
        assert.doesNotMatch(segment.content, /<\/?[a-z]+>/i);
      }
      offset += segment.content.length;
    }
  }
});
