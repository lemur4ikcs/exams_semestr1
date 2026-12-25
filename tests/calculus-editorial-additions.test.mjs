import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const load = name => JSON.parse(readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'));
const additions = load('calculus-editorial-additions.json');
const catalog = load('calculus-exam-questions.json');
const covered = [1,17,18,20,21,32,33,35,36,38,39,43,44,46,47,50,51,53,54,55,64,78,80,82,84];

test('the 25 previously incomplete questions now have separately stored editorial answers', () => {
  assert.deepEqual(additions.map(x => x.id), covered);
  assert.equal(catalog.length, 95);
  assert.ok(catalog.every(x => x.status === 'full' && x.missing === ''));
  assert.equal(catalog.filter(x => x.supplements.length > 0).length, 33);
  for (const x of additions) {
    assert.ok(x.html.length > 150, x.id);
    assert.ok(!/<(?!\/?(?:p|strong|em|div|ul|li|ol|br)(?:[\s>]))/i.test(x.html), 'Invalid markup in #' + x.id);
    if (![1,64].includes(x.id)) assert.ok(x.html.includes('data-editorial-proof'), x.id);
  }
});

test('all editorial TeX renders in strict mode with the bundled KaTeX', () => {
  const katex = { module: { exports: {} } };
  katex.exports = katex.module.exports;
  runInNewContext(readFileSync(new URL('../public/katex/katex.min.js', import.meta.url), 'utf8'), katex);
  let count = 0;
  for (const item of additions) {
    for (const match of item.html.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$]+?)\$|\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g)) {
      const tex = (match[1] ?? match[2] ?? match[3] ?? match[4]).replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
      assert.doesNotThrow(() => katex.module.exports.renderToString(tex, { strict: 'error', throwOnError: true, displayMode: Boolean(match[1] || match[3]) }), 'Question #' + item.id + ': ' + tex);
      count++;
    }
  }
  assert.ok(count >= 900);
  console.log(`Rendered ${count} editorial formulae`);
});
