import { memo, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Atom01Icon,
  Compass01Icon,
  FunctionIcon,
  Cancel01Icon,
  Home01Icon,
  Search01Icon,
  SidebarLeft01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { GlassLayer } from '@/components/liquid-glass/glass-layer';
import { DEFAULT_SURFACE } from '@/components/liquid-glass/glass-surface';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import { useSupport } from '@/components/SupportPopover';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudyNavigation } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';
import { modeTab } from './StudyTabBar';

const DESKTOP_TOOLBAR_OPTICS = { pointerLight: false };

const subjectIcons = { physics: Atom01Icon, 'analytic-geometry': Compass01Icon, calculus: FunctionIcon };
const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({
  value: s.id,
  label: s.shortTitle,
  icon: <HugeiconsIcon icon={subjectIcons[s.id]} />,
}));

type ModeSlot = 'theory' | 'trainer' | 'cheat' | 'gaps';
const MODE_SLOTS = [
  modeTab({ value: 'theory', label: 'Теория' }),
  modeTab({ value: 'trainer', label: 'Тренажёр' }),
  modeTab({ value: 'cheat', label: 'Шпаргалка' }),
  modeTab({ value: 'gaps', label: 'Дописано' }),
];

function slotForMode(mode: string): ModeSlot {
  if (mode === 'cards' || mode === 'trainer' || mode === 'trainers') return 'trainer';
  if (mode === 'cheat') return 'cheat';
  if (mode === 'log' || mode === 'gaps') return 'gaps';
  return 'theory';
}

const MODE_BY_SUBJECT: Record<SubjectId, Record<ModeSlot, string>> = {
  physics: { theory: 'notes', trainer: 'cards', cheat: 'cheat', gaps: 'log' },
  'analytic-geometry': { theory: 'theory', trainer: 'trainer', cheat: 'cheat', gaps: 'gaps' },
  calculus: { theory: 'theory', trainer: 'trainers', cheat: 'cheat', gaps: 'gaps' },
};

export const DesktopTopBar = memo(function DesktopTopBar() {
  const {
    route,
    navigateHub,
    navigateSubject,
    setMode,
    sidebarOpen,
    setSidebarOpen,
  } = useStudyNavigation();
  const { setAnchor } = useSupport();
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  useEffect(() => {
    setSearchModalOpen(false);
  }, [route.view, route.mode, route.ticketId]);

  const subject = route.view === 'hub' ? null : route.view;
  const meta = subject ? SUBJECT_MAP[subject] : null;
  const activeSlot = slotForMode(route.mode);
  const modeLabel = useMemo(() => `Режимы: ${meta?.title ?? ''}`, [meta?.title]);

  if (!subject || !meta) return null;

  const isTheoryMode = route.mode === 'notes' || route.mode === 'theory';

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden px-4 pt-3 pb-2 lg:block">
        <div className="mx-auto w-full max-w-[1720px]">
          <div
            data-glass-host=""
            className="desktop-toolbar pointer-events-auto grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 min-[1360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          >
            <GlassLayer
              surface={DEFAULT_SURFACE}
              floating
              swell={false}
              flash={0}
              optics={DESKTOP_TOOLBAR_OPTICS}
            />

            {/* Column 1: Home, Sidebar toggle, and Search pinned to the left (uniform 48px) */}
            <div className="relative z-10 flex min-w-0 items-center gap-2 justify-self-start">
              <GlassButton
                size="lg"
                aria-label="На главный экран"
                icon={<HugeiconsIcon icon={Home01Icon} />}
                className="desktop-bar-action w-12 !px-0"
                onClick={navigateHub}
              />

              <GlassButton
                size="lg"
                disabled={!isTheoryMode}
                aria-label={sidebarOpen ? 'Скрыть оглавление' : 'Показать оглавление'}
                aria-pressed={isTheoryMode && sidebarOpen}
                icon={<HugeiconsIcon icon={SidebarLeft01Icon} />}
                className="desktop-bar-action desktop-sidebar-toggle w-12 !px-0"
                onClick={() => setSidebarOpen(!sidebarOpen)}
              />

              <div className="hidden w-[200px] min-[1520px]:block min-[1660px]:w-[216px]">
                <GlobalSearch className="desktop-bar-search" placeholder="Поиск…" />
              </div>

              <div className="min-[1520px]:hidden">
                <GlassButton
                  size="lg"
                  aria-label="Поиск по всем билетам"
                  icon={<HugeiconsIcon icon={Search01Icon} />}
                  className="desktop-bar-action w-12 !px-0"
                  onClick={() => setSearchModalOpen(true)}
                />
              </div>
            </div>

            {/* Column 2: Centered Subjects + Modes with sliding WebGL2 GlassLens */}
            <div className="relative z-10 flex items-center gap-2 justify-self-center">
              <GlassTabs
                aria-label="Предметы"
                size="lg"
                surface="liquid"
                highlightClassName="bg-[#dcecff] dark:bg-[#1a3350]"
                value={subject}
                onValueChange={(next) => navigateSubject(next as SubjectId)}
                options={SUBJECT_OPTIONS}
                className="desktop-bar-tabs desktop-subject-tabs !bg-transparent"
              />

              <span aria-hidden="true" className="desktop-bar-divider" />

              <GlassTabs
                aria-label={modeLabel}
                size="lg"
                surface="liquid"
                highlightClassName="bg-white dark:bg-[#2a3140]"
                value={activeSlot}
                onValueChange={(next) => setMode(MODE_BY_SUBJECT[subject][next as ModeSlot])}
                options={MODE_SLOTS}
                className="desktop-bar-tabs desktop-mode-tabs !bg-transparent"
              />
            </div>

            {/* Column 3: Support & Settings pinned to the right (uniform 48px) */}
            <div className="relative z-10 flex shrink-0 items-center gap-2 justify-self-end">
              <div ref={setAnchor} className="desktop-bar-support flex h-12 shrink-0" />
              <AppearancePopover className="desktop-bar-action" hasSupportButton />
            </div>
          </div>
        </div>
      </header>

      {/* Spotlight overlay for 1024-1519px screens */}
      <AnimatePresence>
        {searchModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label="Поиск по всем билетам"
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.defaultPrevented) setSearchModalOpen(false);
            }}
            onClick={() => setSearchModalOpen(false)}
            className="fixed inset-0 z-50 hidden items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-[2px] lg:flex min-[1520px]:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-xl items-start gap-2"
            >
              <GlobalSearch
                arrive
                placeholder="Найти билет по всем предметам…"
                onSelectComplete={() => setSearchModalOpen(false)}
              />
              <GlassButton
                size="lg"
                aria-label="Закрыть поиск"
                icon={<HugeiconsIcon icon={Cancel01Icon} />}
                className="w-12 shrink-0 !px-0"
                onClick={() => setSearchModalOpen(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});
