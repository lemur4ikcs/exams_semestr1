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
const pending = new Map<HTMLElement, number>();
let timer: number | undefined;

function render(el: HTMLElement) {
  try {
    window.renderMathInElement!(el, {
      delimiters: DELIMITERS, throwOnError: false, strict: 'ignore',
    });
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
    return;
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
    }
    return;
  }

  // Deferred script not ready. Share one clock rather than starting a timer for
  // each proof step; cleanup prevents late work on an old ticket or detached node.
  pending.set(el, 0);
  if (timer === undefined) {
    timer = window.setInterval(() => {
      for (const [node, attempts] of pending) {
        if (typeof window.renderMathInElement === 'function') {
          render(node);
          pending.delete(node);
        } else if (attempts + 1 >= 40) pending.delete(node);
        else pending.set(node, attempts + 1);
      }
      stopIfIdle();
    }, 120);
  }
  return () => { pending.delete(el); stopIfIdle(); };
}
