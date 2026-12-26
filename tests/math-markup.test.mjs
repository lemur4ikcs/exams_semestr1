import test from 'node:test';
import assert from 'node:assert/strict';
import { setStudyMath } from '../src/lib/math.ts';

test('escape less-than comparisons before the HTML parser sees the TeX', () => {
  const previous = globalThis.window;
  const element = { innerHTML: '', querySelector: () => null };
  globalThis.window = { renderMathInElement() {} };
  try {
    setStudyMath(element, '<p>$i<j$ <b>или</b> $$a<b<c$$ $a&lt;b$</p>');
    assert.equal(element.innerHTML, '<p>$i&lt;j$ <b>или</b> $$a&lt;b&lt;c$$ $a&lt;b$</p>');
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
