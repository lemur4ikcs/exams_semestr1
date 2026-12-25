import { memo, useEffect, useRef } from 'react';
import { renderMathInContainer } from '@/lib/math';
import { useStudy } from '@/store/useStudyStore';
import { cn } from '@/lib/utils';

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
  const { openLightbox } = useStudy();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html;
    renderMathInContainer(el);
  }, [html]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Wire native physics .proof-block reveal buttons without re-parsing KaTeX
    const proofBlocks = el.querySelectorAll<HTMLElement>('.proof-block');
    proofBlocks.forEach((block) => {
      const btn = block.querySelector<HTMLButtonElement>('.proof-reveal-btn');
      if (collapseProofs) {
        block.classList.add('is-collapsed');
        if (btn) {
          btn.textContent = 'Показать вывод';
          btn.setAttribute('aria-expanded', 'false');
        }
      } else {
        block.classList.remove('is-collapsed');
        if (btn) {
          btn.textContent = 'Скрыть вывод';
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
          proofBtn.textContent = collapsed ? 'Показать вывод' : 'Скрыть вывод';
          proofBtn.setAttribute('aria-expanded', String(!collapsed));
        }
        return;
      }

      // Open SVG diagram lightbox on tap/click
      if (zoomableDiagrams) {
        const diagram = target.closest<HTMLElement>('.diagram-box, .diagram-card');
        if (diagram) {
          const svg = diagram.querySelector('svg');
          if (svg) {
            const caption = diagram.querySelector('.diagram-caption, figcaption')?.textContent ?? undefined;
            openLightbox(svg.outerHTML, caption);
          }
        }
      }
    };

    el.addEventListener('click', handleClick);
    return () => el.removeEventListener('click', handleClick);
  }, [openLightbox, zoomableDiagrams]);

  return <div ref={ref} className={cn('study-prose math-content', className)} />;
});
