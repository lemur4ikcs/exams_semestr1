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

test('vector ink does not trigger a scrollbar, but a wider formula does after resize', () => {
  const previous = { window: globalThis.window, ResizeObserver: globalThis.ResizeObserver };
  let resize;
  const observed = new Set();
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = target => callback([{ target, contentRect: { width: target.clientWidth } }]); }
    observe(target) { observed.add(target); }
    disconnect() { observed.clear(); }
  };
  let frame;
  const flush = () => {
    const callback = frame;
    frame = undefined;
    callback();
  };
  globalThis.window = {
    renderMathInElement() {},
    requestAnimationFrame(callback) {
      assert.equal(frame, undefined, 'only one pending update per group');
      frame = callback;
      return 1;
    },
    cancelAnimationFrame() { frame = undefined; },
  };
  const content = { clientWidth: 51 };
  const formula = {
    parentElement: { classList: { contains: () => false } },
    querySelector: () => content,
    clientWidth: 57,
    scrollWidth: 58,
    toggleAttribute(name, state) { this[name] = state; },
  };
  const element = { querySelector: () => formula, querySelectorAll: () => [formula] };
  try {
    // Exercise both initial rendering and the cached markup path.
    for (let i = 0; i < 2; i++) {
      const stop = setStudyMath(element, String.raw`$\vec{\theta}\parallel\vec{d}$`);
      assert.ok(observed.has(formula) && observed.has(content));
      delete formula['data-math-fits'];
      resize(formula);
      resize(content);
      resize(content);
      assert.equal(formula['data-math-fits'], undefined, 'no layout writes in the observer');
      flush();
      assert.equal(formula['data-math-fits'], true);
      assert.equal(formula['data-math-overflow'], false);
      content.clientWidth = 57.4;
      resize(content);
      assert.equal(formula['data-math-fits'], true);
      assert.equal(formula['data-math-overflow'], false);
      assert.equal(frame, undefined, 'same fit requires no write');
      content.clientWidth = 160;
      resize(content);
      flush();
      assert.equal(formula['data-math-fits'], false);
      assert.equal(formula['data-math-overflow'], true);
      content.clientWidth = 51;
      resize(content);
      assert.equal(typeof frame, 'function');
      stop();
      assert.equal(frame, undefined);
      assert.equal(observed.size, 0);
    }
  } finally {
    for (const [key, val] of Object.entries(previous)) {
      if (val === undefined) delete globalThis[key];
      else globalThis[key] = val;
    }
  }
});
