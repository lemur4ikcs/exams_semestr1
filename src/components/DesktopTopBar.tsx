import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  Home01Icon,
  Search01Icon,
  SidebarLeft01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

export function DesktopTopBar() {
  const {
    route,
    navigateHub,
    navigateSubject,
    setMode,
    sidebarOpen,
    setSidebarOpen,
  } = useStudy();
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  if (route.view === 'hub') return null;

  const subject = route.view;
  const meta = SUBJECT_MAP[subject];
  const isTheoryMode = route.mode === 'notes' || route.mode === 'theory';

  return (
    <>
      <header className="sticky top-0 z-30 hidden shrink-0 px-4 pt-3 pb-2 lg:block">
        {/* Uniform 48px control row with >=8px (gap-2) separation between distinct glass buttons */}
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2">
          {/* Left: Home and Sidebar toggle as TWO separate GlassButtons */}
          <div className="flex shrink-0 items-center gap-2">
            <GlassButton
              size="lg"
              aria-label="На главный экран"
              icon={<HugeiconsIcon icon={Home01Icon} />}
              className="w-12 !px-0"
              onClick={navigateHub}
            />

            <GlassButton
              size="lg"
              disabled={!isTheoryMode}
              aria-label={sidebarOpen ? 'Скрыть оглавление' : 'Показать оглавление'}
              aria-pressed={isTheoryMode && sidebarOpen}
              icon={<HugeiconsIcon icon={SidebarLeft01Icon} />}
              className="w-12 !px-0"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            />
          </div>

          {/* Center: Subject switcher + Current subject modes */}
          <div className="flex min-w-0 items-center gap-2">
            <GlassTabs
              aria-label="Предметы"
              size="lg"
              value={subject}
              onValueChange={(next) => navigateSubject(next as SubjectId)}
              options={SUBJECTS.map((s) => ({
                value: s.id,
                label: s.shortTitle,
              }))}
            />

            <GlassTabs
              aria-label={`Режимы: ${meta.title}`}
              size="lg"
              value={route.mode}
              onValueChange={setMode}
              options={meta.modes.map((m) => ({
                value: m.value,
                label: m.label,
              }))}
            />
          </div>

          {/* Right: Wide inline GlassSearch on 2xl, Spotlight Search button on lg..xl, + AppearancePopover */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden w-[330px] 2xl:block">
              <GlobalSearch placeholder="Поиск…" />
            </div>

            <div className="2xl:hidden">
              <GlassButton
                size="lg"
                aria-label="Поиск по всем билетам"
                icon={<HugeiconsIcon icon={Search01Icon} />}
                className="w-12 !px-0"
                onClick={() => setSearchModalOpen(true)}
              />
            </div>

            <AppearancePopover />
          </div>
        </div>
      </header>

      {/* Spotlight overlay for 1024-1535px screens */}
      <AnimatePresence>
        {searchModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSearchModalOpen(false)}
            className="fixed inset-0 z-50 hidden items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-[2px] lg:flex 2xl:hidden"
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
}
