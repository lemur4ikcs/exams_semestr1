import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url), 'utf8'));
const physics = read('physics').tickets;
const geometry = read('geometry');
const calculus = read('calculus').tickets;

function marked(html) {
  return [...html.matchAll(/<text [^>]+>([^<]+)<\/text><path data-vector="([^"]+)" d="([^"]+)"/g)]
    .map(([, label, positions, path]) => {
      const indices = positions.split(',').map(Number);
      assert.equal(indices.length, path.match(/M/g).length);
      return [label, indices.map(i => label[i]).join('')];
    });
}

test('vector accents mark bases only, including composite SVG labels', () => {
  assert.deepEqual(marked(geometry.diagrams.q2), [['a','a'], ['b','b'], ['c = a + b','cab']]);
  assert.deepEqual(marked(geometry.diagrams.q9), [['a','a'], ['Пр_l a','a']]);
  assert.deepEqual(marked(physics[11].bodyHtml), [['F = F_r(r)·e_r','Fe'], ['dr','r']]);
  assert.deepEqual(marked(physics[39].bodyHtml), [
    ["ω'",'ω'], ['M = Iω','Mω'], ['C (r)','r'], ['mg','g'], ['dM = N dt','MN'],
  ]);
  assert.deepEqual(marked(physics[57].bodyHtml), [['v₀','v']]);
  assert.deepEqual(marked(calculus[3].blocks.map(b => b.html).join('')), [['r','r']]);
});

test('zero vectors differ from scalar zero and speed components', () => {
  assert.ok(physics[37].bodyHtml.includes(String.raw`\vec{v}_c(0) = \vec{0}`));
  assert.ok(physics[55].bodyHtml.includes(String.raw`\operatorname{div}\vec{v} = 0`));
  assert.ok(physics[54].bodyHtml.includes(String.raw`\vec{v}_c = ?`));
  assert.ok(physics[54].bodyHtml.includes(String.raw`\frac{v_c}{c^2}`));
  assert.ok(physics[51].cardQuestionHtml.includes(String.raw`\vec{E}`));
});
