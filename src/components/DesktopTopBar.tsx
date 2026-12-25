import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  Home01Icon,
  Search01Icon,
  SidebarLeft01Icon,
} from '@hugeicons/core-free-icons';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from '@/components/liquid-glass';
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

  return (
    <>
      <header className="sticky top-0 z-30 hidden shrink-0 px-4 pt-3 pb-2 lg:block">
        {/* One uniform 48px control row (all lg + 48px GlassSearch) with >=8px gaps between glass controls */}
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2">
          {/* Left: Home & Sidebar toggle in one GlassButtonGroup */}
          <GlassButtonGroup size="lg" aria-label="Навигация и панель билетов">
            <GlassButtonGroupItem
              aria-label="На рабочий стол"
              onClick={navigateHub}
            >
              <HugeiconsIcon icon={Home01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-label={sidebarOpen ? 'Свернуть список билетов' : 'Показать список билетов'}
              aria-pressed={sidebarOpen}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <HugeiconsIcon icon={SidebarLeft01Icon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>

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

          {/* Right: Inline GlassSearch on xl, Search trigger button on lg, + AppearancePopover */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden w-[264px] xl:block 2xl:w-[310px]">
              <GlobalSearch placeholder="Поиск билетов…" />
            </div>

            <div className="xl:hidden">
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

      {/* Spotlight overlay for 1024-1279px screens */}
      <AnimatePresence>
        {searchModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSearchModalOpen(false)}
            className="fixed inset-0 z-50 hidden items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-[2px] lg:flex xl:hidden"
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
