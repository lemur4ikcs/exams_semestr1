import { useEffect, useState } from 'react';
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
  GlassMenuGroup,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu';
import { GlassTabBar, type GlassTabBarItem } from '@/components/liquid-glass/glass-tab-bar';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import { TicketListPanel } from '@/components/TicketListPanel';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

interface MobileChromeProps {
  chromeHidden: boolean;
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

export function MobileChrome({ chromeHidden }: MobileChromeProps) {
  const { route, navigateHub, navigateSubject, setMode, selectTicket } = useStudy();
  const [searchOpen, setSearchOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);

  // Close TOC on Escape
  useEffect(() => {
    if (!tocOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTocOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tocOpen]);

  if (route.view === 'hub') return null;

  const subject = route.view;
  const meta = SUBJECT_MAP[subject];
  const tabItems: GlassTabBarItem<string>[] = meta.modes.map((m) => ({
    value: m.value,
    label: m.label,
    icon: getModeIcon(m.value),
  }));

  const showTicketBtn = route.mode === 'notes' || route.mode === 'theory';

  return (
    <>
      {/* Safari-style auto-hiding compact mobile top bar (compositor-only translateY + opacity) */}
      <motion.header
        initial={false}
        animate={{
          y: chromeHidden && !searchOpen && !tocOpen ? -88 : 0,
          opacity: chromeHidden && !searchOpen && !tocOpen ? 0 : 1,
        }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-30 px-2 pt-safe pb-2 lg:hidden"
        style={{ pointerEvents: chromeHidden && !searchOpen && !tocOpen ? 'none' : 'auto' }}
      >
        <div className="flex items-center justify-between gap-2">
          {/* Left cluster: Home + Working GlassMenu Subject Switcher */}
          <div className="flex min-w-0 items-center gap-2">
            <GlassButton
              size="lg"
              aria-label="На главный экран"
              icon={<HugeiconsIcon icon={Home01Icon} />}
              className="w-11 shrink-0 !px-0"
              onClick={navigateHub}
            />

            <GlassMenu tempo="quick">
              <GlassMenuTrigger className="max-w-[114px] shrink truncate !gap-1 !px-3 text-[13.5px]">
                <span className="truncate">{meta.shortTitle}</span>
                <HugeiconsIcon icon={ArrowDown01Icon} />
              </GlassMenuTrigger>
              <GlassMenuContent side="bottom" align="start">
                <GlassMenuGroup>
                  <GlassMenuLabel>Предмет</GlassMenuLabel>
                  <GlassMenuRadioGroup
                    value={subject}
                    onValueChange={(next) => {
                      if (next) navigateSubject(next as SubjectId);
                    }}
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
                </GlassMenuGroup>
              </GlassMenuContent>
            </GlassMenu>
          </div>

          {/* Right cluster: Liquid Glass TOC trigger + Search + Appearance */}
          <div className="flex shrink-0 items-center gap-2">
            {showTicketBtn && (
              <GlassButton
                size="lg"
                aria-label="Открыть оглавление билетов"
                aria-expanded={tocOpen}
                iconPosition="start"
                icon={<HugeiconsIcon icon={Menu01Icon} />}
                className="!gap-1.5 !px-3 text-[13.5px]"
                onClick={() => setTocOpen((v) => !v)}
              >
                <span className="tabular">№{route.ticketId}</span>
              </GlassButton>
            )}

            <GlassButton
              size="lg"
              aria-label="Поиск по всем билетам"
              icon={<HugeiconsIcon icon={Search01Icon} />}
              className="w-11 !px-0"
              onClick={() => {
                setTocOpen(false);
                setSearchOpen(true);
              }}
            />

            <AppearancePopover className="!w-11" />
          </div>
        </div>
      </motion.header>

      {/* Anchored Liquid Glass Morph Table of Contents Panel (fast GPU transform + opacity) */}
      <AnimatePresence>
        {tocOpen && showTicketBtn && (
          <div
            className="fixed inset-0 z-40 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={`Оглавление · ${meta.title}`}
          >
            {/* Subtle dimming scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setTocOpen(false)}
              className="absolute inset-0 bg-black/32 backdrop-blur-[3px]"
            />

            {/* Liquid Glass translucent morph card anchored to top-right №X button */}
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -8 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
              style={{
                transformOrigin: 'calc(100% - 110px) top',
                backdropFilter: 'blur(26px) saturate(185%)',
                WebkitBackdropFilter: 'blur(26px) saturate(185%)',
              }}
              className="absolute inset-x-2.5 top-[calc(env(safe-area-inset-top,0px)+64px)] mx-auto flex h-[min(74dvh,560px)] max-w-[390px] flex-col overflow-hidden rounded-[26px] border border-white/55 bg-white/82 shadow-[0_24px_60px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/15 dark:bg-[#161a24]/84 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14)]"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4 py-2.5">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Оглавление · {meta.shortTitle}
                </h2>
                <button
                  type="button"
                  aria-label="Закрыть оглавление"
                  onClick={() => setTocOpen(false)}
                  className="apple-press flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.06] text-[var(--ink-primary)] dark:bg-white/[0.1]"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={16} />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <TicketListPanel
                  insideGlass
                  subject={subject}
                  activeTicketId={route.ticketId}
                  onSelectTicket={(id) => {
                    selectTicket(id);
                    setTocOpen(false);
                  }}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile full-width GlassSearch spotlight overlay */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 flex items-start bg-black/45 px-2.5 pt-safe backdrop-blur-[2px] lg:hidden"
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

      {/* Floating bottom iOS 26 Liquid Glass Tab Bar — 20% more compact */}
      <motion.div
        initial={false}
        animate={{
          y: chromeHidden ? 96 : 0,
          opacity: chromeHidden ? 0 : 1,
        }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-safe lg:hidden"
      >
        <div className="mobile-tabbar-compact pointer-events-auto">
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
