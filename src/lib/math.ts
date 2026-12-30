declare global {
  interface Window {
    katex?: {
      renderToString: (tex: string, opts?: Record<string, unknown>) => string;
    };
    renderMathInElement?: (
      el: HTMLElement,
      opts?: {
        delimiters: Array<{ left: string; right: string; display: boolean }>;
        throwOnError?: boolean;
        strict?: string | boolean;
      },
    ) => void;
  }
}

const DELIMITERS = [
  { left: '$$', right: '$$', display: true },
  { left: '\\[', right: '\\]', display: true },
  { left: '$', right: '$', display: false },
  { left: '\\(', right: '\\)', display: false },
];

// Only immutable authored course markup, not DOM nodes, handlers or study state.
// Bound both the LRU's number of entries and its combined UTF-16 code units.
const cache = new Map<string, string>();
const maxChars = 1_000_000;
let chars = 0;
type RenderJob = { attempts: number; stop?: () => void };
const pending = new Map<HTMLElement, RenderJob>();
let timer: number | undefined;

// A vector accent can extend beyond the KaTeX layout by a pixel. Compare
// layout boxes, not scrollWidth (which includes that ink). Watch both sides
// for font loading, text size changes, opening a proof and pane resizing.
function watchEquations(root: HTMLElement) {
  if (typeof ResizeObserver === 'undefined') return;
  type Measurement = { box: HTMLElement; available?: number; required?: number; fits?: boolean };
  const boxes = new Map<Element, Measurement>();
  const changed = new Set<Measurement>();
  let frame: number | undefined;

  // Overflow changes padding and therefore the size being observed. Finish
  // measuring the whole group before applying its final state on the next frame.
  const applySizes = () => {
    frame = undefined;
    for (const pair of changed) {
      pair.box.toggleAttribute('data-math-fits', pair.fits);
      pair.box.toggleAttribute('data-math-overflow', !pair.fits);
    }
    changed.clear();
  };
  const observer = new ResizeObserver(entries => {
    // contentRect excludes padding and preserves fractional CSS pixels.
    for (const { target, contentRect } of entries) {
      const pair = boxes.get(target)!;
      if (target === pair.box) pair.available = contentRect.width;
      else pair.required = contentRect.width;
      if (!pair.available || !pair.required) continue;
      const fits = pair.required <= pair.available + 0.5;
      if (pair.fits === fits) continue;
      pair.fits = fits;
      changed.add(pair);
    }
    if (changed.size && frame === undefined) frame = window.requestAnimationFrame(applySizes);
  });

  for (const formula of root.querySelectorAll<HTMLElement>('.katex')) {
    const parent = formula.parentElement!;
    const display = parent.classList.contains('katex-display');
    const box = display ? parent : formula;
    const content = display ? formula : formula.querySelector('.study-formula-body, .katex-html');
    if (!content) continue;
    const pair = { box };
    boxes.set(box, pair);
    boxes.set(content, pair);
    observer.observe(box);
    observer.observe(content);
  }
  return () => {
    observer.disconnect();
    if (frame !== undefined) window.cancelAnimationFrame(frame);
  };
}

// KaTeX auto-render emits an anonymous span followed by a text node.
// Bind closing punctuation to the end of the expression, including when
// the last symbol is only reachable by scrolling horizontally.
function bindPunctuation(el: HTMLElement) {
  for (const formula of el.querySelectorAll<HTMLElement>('.katex')) {
    const wrapper = formula.parentElement;
    if (!wrapper || wrapper.classList.contains('katex-display')) continue;
    const next = wrapper.nextSibling ?? (wrapper.parentElement?.matches('strong, b, em, i')
      ? wrapper.parentElement.nextSibling : null);
    if (!next || next.nodeType !== Node.TEXT_NODE) continue;
    const tail = next.textContent?.match(/^[)\]»”.,;:!?…]+/)?.[0];
    const visible = tail && formula.querySelector('.katex-html');
    if (!tail || !visible) continue;
    const suffix = document.createElement('span');
    suffix.className = 'study-punctuation';
    suffix.textContent = tail;
    // Leave punctuation outside KaTeX's aria-hidden visual layer.
    const body = document.createElement('span');
    body.className = 'study-formula-body';
    visible.replaceWith(body);
    body.append(visible, suffix);
    (next as Text).deleteData(0, tail.length);
  }
}

function render(el: HTMLElement) {
  try {
    window.renderMathInElement!(el, {
      delimiters: DELIMITERS, throwOnError: false, strict: 'ignore',
    });
    if (el.querySelector('.katex')) bindPunctuation(el);
    return true;
  } catch {
    return false; // Preserve the original raw-text fallback. Never cache failure.
  }
}

function stopIfIdle() {
  if (!pending.size && timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

export function setStudyMath(el: HTMLElement, html: string): void | (() => void) {
  const warm = cache.get(html);
  if (warm !== undefined) {
    cache.delete(html);
    cache.set(html, warm);
    el.innerHTML = warm;
    return watchEquations(el);
  }

  // The HTML parser treats i<j in a sum as the beginning of a tag. Escape
  // comparisons only inside TeX, before parsing the surrounding course HTML.
  el.innerHTML = html.includes('<') && html.includes('$')
    ? html.replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, tex => tex.replace(/<(?=[a-zA-Z])/g, '&lt;'))
    : html;
  // An entity can encode a delimiter, so retain the normal renderer for '&'.
  if (!/[$\\&]/.test(html)) return;
  if (typeof window.renderMathInElement === 'function') {
    if (render(el) && el.querySelector('.katex')) {
      // Take the snapshot before React applies collapsed proofs or a user interacts.
      const markup = el.innerHTML;
      const size = html.length + markup.length;
      if (size <= maxChars / 2) {
        while (cache.size && (cache.size >= 96 || chars + size > maxChars)) {
          const first = cache.keys().next().value!;
          chars -= first.length + cache.get(first)!.length;
          cache.delete(first);
        }
        cache.set(html, markup);
        chars += size;
      }
      return watchEquations(el);
    }
    return;
  }

  // Deferred script not ready. Share one clock rather than starting a timer for
  // each proof step; cleanup prevents late work on an old ticket or detached node.
  const job: RenderJob = { attempts: 0 };
  pending.set(el, job);
  if (timer === undefined) {
    timer = window.setInterval(() => {
      for (const [node, task] of pending) {
        if (typeof window.renderMathInElement === 'function') {
          if (render(node)) task.stop = watchEquations(node);
          pending.delete(node);
        } else if (++task.attempts >= 40) pending.delete(node);
      }
      stopIfIdle();
    }, 120);
  }
  return () => { pending.delete(el); job.stop?.(); stopIfIdle(); };
}
