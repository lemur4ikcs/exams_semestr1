import { MathHtml } from './MathHtml';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { useStudyLightbox } from '@/store/useStudyStore';

export function SvgLightbox() {
  const dialog = useRef<HTMLDivElement>(null);
  const { lightboxSvg, closeLightbox } = useStudyLightbox();

  useEffect(() => {
    if (!lightboxSvg) return;
    const previous = document.activeElement;
    const close = dialog.current?.querySelector('button');
    close?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        close?.focus({ preventScroll: true });
      }
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [lightboxSvg, closeLightbox]);

  return (
    <AnimatePresence>
      {lightboxSvg && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={closeLightbox}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-1 sm:p-4 backdrop-blur-sm"
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр схемы"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-3xl flex-col gap-3 overflow-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-sheet)] p-2 sm:p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <MathHtml
                html={lightboxSvg.caption || 'Схема к билету'}
                className="min-w-0 !text-sm font-medium !text-[var(--ink-secondary)]"
                zoomableDiagrams={false}
              />
              <GlassButton
                size="sm"
                aria-label="Закрыть схему"
                icon={<HugeiconsIcon icon={Cancel01Icon} />}
                className="w-8 !px-0"
                onClick={closeLightbox}
              />
            </div>
            <div
              className="-mx-2 flex min-h-[240px] items-center justify-center rounded-2xl bg-[var(--surface-subtle)] py-1 sm:mx-0 sm:p-4 [&_svg]:h-auto [&_svg]:max-h-[68dvh] [&_svg]:w-full [&_svg]:max-w-[680px]"
              dangerouslySetInnerHTML={{ __html: lightboxSvg.svgHtml }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
