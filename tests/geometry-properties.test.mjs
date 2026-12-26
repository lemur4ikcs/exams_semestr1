import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geometryProperties } from '../src/lib/geometryProperties.ts';

const { questions } = JSON.parse(readFileSync(new URL('../src/data/geometry.json', import.meta.url)));

test('geometry lists retain property numbers, even when multiple properties share a row', () => {
  for (const id of [2, 65]) {
    const { blocks } = questions.find(q => q.id === id);
    const html = geometryProperties(blocks.find(b => b.label.includes('8 свойств')).html);
    const labels = Array.from(html.matchAll(/class="study-ordinal">(\d+)\./g), m => Number(m[1]));
    assert.deepEqual(labels, [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

test('numbered properties have balanced math and list tags throughout geometry', () => {
  for (const q of questions) {
    for (const block of q.blocks) {
      for (const raw of [block.html, block.proof]) {
        if (!raw?.includes('^\\circ')) continue;
        const html = geometryProperties(raw);
        assert.equal(html.split('$').length % 2, 1, String(q.id));
        assert.equal(html.split('<li').length, html.split('</li>').length, String(q.id));
        assert.doesNotMatch(html, /<li>.*?\$\d+\^\\circ/);
        assert.equal(html.split('\\cdot').length, raw.split('\\cdot').length);
      }
    }
  }
});

test('ordinary angle expressions retain degrees', () => {
  const html = String.raw`<p>При $5^\circ$ угол $\alpha=5^\circ$. Прямой угол равен $90^\circ$.</p>`;
  assert.equal(geometryProperties(html), html);
});
