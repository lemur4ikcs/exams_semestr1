import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { GlobalSearch } from '@/components/GlobalSearch';

export function MobileSearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label="Поиск по всем билетам"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !e.defaultPrevented) onClose();
          }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start bg-black/45 px-2.5 pt-safe backdrop-blur-[2px] lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-2 flex w-full items-start gap-2"
          >
            <GlobalSearch
              arrive
              placeholder="Поиск по билетам…"
              onSelectComplete={onClose}
            />
            <GlassButton
              size="lg"
              aria-label="Закрыть поиск"
              icon={<HugeiconsIcon icon={Cancel01Icon} />}
              className="w-12 shrink-0 !px-0"
              onClick={onClose}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
