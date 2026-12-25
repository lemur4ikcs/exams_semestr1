import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, useMotionValue, motion, AnimatePresence } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { TicketListPanel } from '@/components/TicketListPanel';
import type { SubjectId } from '@/types/study';

interface MobileTicketSheetProps {
  open: boolean;
  onClose: () => void;
  subject: SubjectId;
  activeTicketId: number;
  onSelectTicket: (id: number) => void;
}

/** Apple's exact exponential-decay momentum projection (WWDC Designing Fluid Interfaces). */
function project(initialVelocityPxPerSec: number, decelerationRate = 0.998): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Apple's progressive rubber-banding resistance past the top boundary. */
function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export function MobileTicketSheet({
  open,
  onClose,
  subject,
  activeTicketId,
  onSelectTicket,
}: MobileTicketSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const draggingRef = useRef(false);
  const startPointerY = useRef(0);
  const startSheetY = useRef(0);
  const samplesRef = useRef<Array<{ y: number; t: number }>>([]);
  const activeAnimRef = useRef<ReturnType<typeof animate> | null>(null);

  useEffect(() => {
    if (!open) return;
    y.set(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, y]);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      activeAnimRef.current?.stop();
      draggingRef.current = true;
      startPointerY.current = e.clientY;
      startSheetY.current = y.get();
      samplesRef.current = [{ y: e.clientY, t: performance.now() }];
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [y],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      const sheetHeight = sheetRef.current?.offsetHeight || 520;
      const raw = startSheetY.current + (e.clientY - startPointerY.current);
      const next = raw < 0 ? -rubberband(-raw, sheetHeight, 0.35) : raw;
      y.set(next);

      const now = performance.now();
      samplesRef.current.push({ y: e.clientY, t: now });
      if (samplesRef.current.length > 6) samplesRef.current.shift();
    },
    [y],
  );

  const handlePointerUp = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    const samples = samplesRef.current;
    let velocity = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(1, last.t - first.t);
      velocity = ((last.y - first.y) / dt) * 1000;
    }

    const currentY = y.get();
    const sheetHeight = sheetRef.current?.offsetHeight || 520;
    const projectedY = currentY + project(velocity, 0.992);

    if (projectedY > sheetHeight * 0.32 || currentY > sheetHeight * 0.42) {
      activeAnimRef.current = animate(y, sheetHeight, {
        type: 'spring',
        bounce: 0,
        duration: 0.32,
        velocity,
        onComplete: () => onClose(),
      });
    } else {
      activeAnimRef.current = animate(y, 0, {
        type: 'spring',
        bounce: 0.14,
        duration: 0.36,
        velocity,
      });
    }
  }, [onClose, y]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Список билетов"
        >
          {/* Dimming scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Interactive 1:1 Spring Bottom Sheet */}
          <motion.div
            ref={sheetRef}
            style={{ y }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
            className="absolute inset-x-0 bottom-0 flex h-[86dvh] max-h-[820px] flex-col overflow-hidden rounded-t-[28px] border-t border-[var(--border-strong)] bg-[var(--surface-sheet)] shadow-2xl pb-safe"
          >
            {/* Drag handle area */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="flex shrink-0 cursor-grab touch-none items-center justify-between px-4 pb-2 pt-3 active:cursor-grabbing"
            >
              <div className="w-10" />
              <div className="h-1.5 w-11 rounded-full bg-[var(--border-strong)]" />
              <GlassButton
                size="sm"
                aria-label="Закрыть список билетов"
                icon={<HugeiconsIcon icon={Cancel01Icon} />}
                className="w-8 !px-0"
                onClick={onClose}
              />
            </div>

            <div className="min-h-0 flex-1">
              <TicketListPanel
                subject={subject}
                activeTicketId={activeTicketId}
                onSelectTicket={(id) => {
                  onSelectTicket(id);
                  onClose();
                }}
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
