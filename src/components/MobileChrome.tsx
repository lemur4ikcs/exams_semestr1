import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  Atom01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  CheckListIcon,
  Compass01Icon,
  File02Icon,
  FlashIcon,
  FunctionIcon,
  Home01Icon,
  Menu01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu';
import { GlassTabBar, type GlassTabBarItem } from '@/components/liquid-glass/glass-tab-bar';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

interface MobileChromeProps {
  chromeHidden: boolean;
  onOpenTicketSheet: () => void;
}

function getModeIcon(mode: string) {
  switch (mode) {
    case 'notes':
    case 'theory':
      return <HugeiconsIcon icon={BookOpen01Icon} />;
    case 'cards':
    case 'trainer':
    case 'trainers':
      return <HugeiconsIcon icon={FlashIcon} />;
    case 'log':
    case 'gaps':
      return <HugeiconsIcon icon={File02Icon} />;
    default:
      return <HugeiconsIcon icon={CheckListIcon} />;
  }
}

function getSubjectIcon(id: SubjectId) {
  if (id === 'physics') return <HugeiconsIcon icon={Atom01Icon} size={16} />;
  if (id === 'analytic-geometry') return <HugeiconsIcon icon={Compass01Icon} size={16} />;
  return <HugeiconsIcon icon={FunctionIcon} size={16} />;
}

export function MobileChrome({ chromeHidden, onOpenTicketSheet }: MobileChromeProps) {
  const { route, navigateHub, navigateSubject, setMode } = useStudy();
  const [searchOpen, setSearchOpen] = useState(false);

  if (route.view === 'hub') return null;

  const subject = route.view;
  const meta = SUBJECT_MAP[subject];
  const tabItems: GlassTabBarItem<string>[] = meta.modes.map((m) => ({
    value: m.value,
    label: m.label,
    icon: getModeIcon(m.value),
  }));

  const showTicketBtn =
    route.mode === 'notes' || route.mode === 'theory';

  return (
    <>
      {/* Safari-style auto-hiding compact mobile top bar (uniform 48px controls with >=8px gaps) */}
      <motion.header
        initial={false}
        animate={{
          y: chromeHidden && !searchOpen ? -96 : 0,
          opacity: chromeHidden && !searchOpen ? 0 : 1,
        }}
        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
        className="fixed inset-x-0 top-0 z-30 px-2.5 pt-safe pb-2 lg:hidden"
        style={{ pointerEvents: chromeHidden && !searchOpen ? 'none' : 'auto' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <GlassButton
              size="lg"
              aria-label="На рабочий стол"
              icon={<HugeiconsIcon icon={Home01Icon} />}
              className="w-11 shrink-0 !px-0"
              onClick={navigateHub}
            />

            <GlassMenu>
              <GlassMenuTrigger className="max-w-[116px] shrink truncate !gap-1 !px-3 text-[13.5px]">
                <span className="truncate">{meta.shortTitle}</span>
                <HugeiconsIcon icon={ArrowDown01Icon} />
              </GlassMenuTrigger>
              <GlassMenuContent side="bottom" align="start">
                <GlassMenuLabel>Выбрать предмет</GlassMenuLabel>
                <GlassMenuRadioGroup
                  value={subject}
                  onValueChange={(next) => navigateSubject(next as SubjectId)}
                >
                  {SUBJECTS.map((s) => (
                    <GlassMenuRadioItem key={s.id} value={s.id}>
                      <span className="inline-flex items-center gap-2">
                        {getSubjectIcon(s.id)}
                        <span>{s.title}</span>
                      </span>
                    </GlassMenuRadioItem>
                  ))}
                </GlassMenuRadioGroup>
              </GlassMenuContent>
            </GlassMenu>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showTicketBtn && (
              <GlassButton
                size="lg"
                aria-label="Открыть список билетов"
                iconPosition="start"
                icon={<HugeiconsIcon icon={Menu01Icon} />}
                className="!gap-1.5 !px-3 text-[13.5px]"
                onClick={onOpenTicketSheet}
              >
                <span className="tabular">№{route.ticketId}</span>
              </GlassButton>
            )}

            <GlassButton
              size="lg"
              aria-label="Поиск по всем билетам"
              icon={<HugeiconsIcon icon={Search01Icon} />}
              className="w-11 !px-0"
              onClick={() => setSearchOpen(true)}
            />

            <AppearancePopover className="!w-11" />
          </div>
        </div>
      </motion.header>

      {/* Mobile full-width GlassSearch spotlight overlay */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 flex items-start bg-black/45 px-3 pt-safe backdrop-blur-[2px] lg:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-2 flex w-full items-start gap-2"
            >
              <GlobalSearch
                arrive
                placeholder="Билет, тема или формула…"
                onSelectComplete={() => setSearchOpen(false)}
              />
              <GlassButton
                size="lg"
                aria-label="Закрыть поиск"
                icon={<HugeiconsIcon icon={Cancel01Icon} />}
                className="w-12 shrink-0 !px-0"
                onClick={() => setSearchOpen(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating bottom iOS 26 Liquid Glass Tab Bar */}
      <motion.div
        initial={false}
        animate={{
          y: chromeHidden ? 110 : 0,
          opacity: chromeHidden ? 0 : 1,
        }}
        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-safe lg:hidden"
      >
        <div className="pointer-events-auto">
          <GlassTabBar
            aria-label={`Разделы: ${meta.title}`}
            items={tabItems}
            value={route.mode}
            onValueChange={setMode}
          />
        </div>
      </motion.div>
    </>
  );
}
