import { memo, useEffect, useRef } from 'react';
import { setStudyMath } from '@/lib/math';
import { useStudyLightboxActions } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

const DIAGRAM = '.diagram-box, .diagram-card, figure.svg-figure';

interface MathHtmlProps {
  html: string;
  className?: string;
  /** When true, physics .proof-block nodes start collapsed and toggle cleanly on click. */
  collapseProofs?: boolean;
  /** Allow tapping SVG diagrams to inspect them in a lightbox. */
  zoomableDiagrams?: boolean;
}

export const MathHtml = memo(function MathHtml({
  html,
  className,
  collapseProofs = false,
  zoomableDiagrams = true,
}: MathHtmlProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { openLightbox } = useStudyLightboxActions();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return setStudyMath(el, html);
  }, [html]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Wire native physics .proof-block reveal buttons without re-parsing KaTeX
    const proofBlocks = el.querySelectorAll<HTMLElement>('.proof-block');
    proofBlocks.forEach((block) => {
      const btn = block.querySelector<HTMLButtonElement>('.proof-reveal-btn');
      const showLabel = btn?.dataset.showLabel || 'Показать вывод';
      const hideLabel = btn?.dataset.hideLabel || 'Скрыть вывод';
      if (collapseProofs) {
        block.classList.add('is-collapsed');
        if (btn) {
          btn.textContent = showLabel;
          btn.setAttribute('aria-expanded', 'false');
        }
      } else {
        block.classList.remove('is-collapsed');
        if (btn) {
          btn.textContent = hideLabel;
          btn.setAttribute('aria-expanded', 'true');
        }
      }
    });
  }, [html, collapseProofs]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Toggle physics proof block
      const proofBtn = target.closest<HTMLButtonElement>('.proof-reveal-btn');
      if (proofBtn) {
        const block = proofBtn.closest<HTMLElement>('.proof-block');
        if (block) {
          const collapsed = block.classList.toggle('is-collapsed');
          const showLabel = proofBtn.dataset.showLabel || 'Показать вывод';
          const hideLabel = proofBtn.dataset.hideLabel || 'Скрыть вывод';
          proofBtn.textContent = collapsed ? showLabel : hideLabel;
          proofBtn.setAttribute('aria-expanded', String(!collapsed));
        }
        return;
      }

      // Open SVG diagram lightbox on tap/click
      if (zoomableDiagrams) {
        const diagram = target.closest<HTMLElement>(DIAGRAM);
        if (diagram) {
          const svg = diagram.querySelector('svg');
          if (svg) {
            // Use the authored caption. KaTeX textContent concatenates
            // the MathML, original TeX and visual glyphs without accents.
            const index = Array.from(el.querySelectorAll(DIAGRAM)).indexOf(diagram);
            const source = document.createElement('template');
            source.innerHTML = html;
            const original = source.content.querySelectorAll(DIAGRAM)[index];
            const caption = original?.querySelector('.diagram-caption, figcaption')?.innerHTML;
            openLightbox(svg.outerHTML, caption);
          }
        }
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.matches(DIAGRAM)) {
        e.preventDefault();
        e.target.click();
      }
    };
    if (zoomableDiagrams) {
      for (const diagram of el.querySelectorAll<HTMLElement>(DIAGRAM)) {
        diagram.tabIndex = 0;
        diagram.setAttribute('role', 'button');
        diagram.setAttribute('aria-haspopup', 'dialog');
      }
      el.addEventListener('keydown', handleKey);
    }
    el.addEventListener('click', handleClick);
    return () => {
      el.removeEventListener('click', handleClick);
      el.removeEventListener('keydown', handleKey);
    };
  }, [html, openLightbox, zoomableDiagrams]);

  return <div ref={ref} className={cn('study-prose math-content', className)} />;
});
