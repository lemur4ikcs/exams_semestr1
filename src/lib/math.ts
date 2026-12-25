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

export function renderMathInContainer(el: HTMLElement | null): void {
  if (!el) return;
  const run = () => {
    if (typeof window.renderMathInElement !== 'function') return false;
    try {
      window.renderMathInElement(el, {
        delimiters: DELIMITERS,
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      // keep raw text fallback if an isolated formula fails
    }
    return true;
  };

  if (run()) return;

  // Retry briefly if defer katex script is still loading
  let attempts = 0;
  const timer = window.setInterval(() => {
    attempts += 1;
    if (run() || attempts >= 40) {
      window.clearInterval(timer);
    }
  }, 120);
}
