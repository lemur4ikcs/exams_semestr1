import { memo, startTransition, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPopoverController } from '@ui-sdk/react/popover';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookOpen01Icon,
  Cancel01Icon,
  CheckListIcon,
  File02Icon,
  FlashIcon,
  Home01Icon,
  Menu01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { GlassTabBar, type GlassTabBarItem } from '@/components/liquid-glass/glass-tab-bar';
import { AppearancePopover } from '@/components/AppearancePopover';
import { GlobalSearch } from '@/components/GlobalSearch';
import { TicketListPanel } from '@/components/TicketListPanel';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudyNavigation } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

interface MobileChromeProps {
  chromeHidden: boolean;
}

// Same phone-only breakpoint as the tab bar sizing in index.css.
const PHONE_VIEWPORT =
  '(width < 768px), (768px <= width < 1024px) and (height <= 480px) and (orientation: landscape) and (pointer: coarse)';
const viewportIsPhone = () => window.matchMedia(PHONE_VIEWPORT).matches;
function subscribeToPhoneViewport(listener: () => void) {
  const query = window.matchMedia(PHONE_VIEWPORT);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({
  value: s.id,
  label: s.shortTitle,
}));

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

export const MobileChrome = memo(function MobileChrome({ chromeHidden }: MobileChromeProps) {
  const { route, navigateHub, navigateSubject, setMode, selectTicket } = useStudyNavigation();
  const isPhone = useSyncExternalStore(subscribeToPhoneViewport, viewportIsPhone, () => false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const tocController = useMemo(() => createPopoverController(), []);

  const subject = route.view === 'hub' ? null : route.view;
  const meta = subject ? SUBJECT_MAP[subject] : null;
  const showTicketBtn = route.mode === 'notes' || route.mode === 'theory';
  const [warmSubject, setWarmSubject] = useState<SubjectId | null>(null);
  const [tocLive, setTocLive] = useState(false);
  const [tocReset, setTocReset] = useState(0);
  const keepTickets = isPhone && !!subject && warmSubject === subject;
  // Prime the native hidden panel (not its glass or any GPU resources) after the reader
  // has painted. A tap before idle still opens immediately, using the normal mount path.
  useEffect(() => {
    if (!isPhone || !subject || !showTicketBtn) return;
    let idle: number | undefined;
    const warm = () => startTransition(() => setWarmSubject(subject));
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function')
        idle = window.requestIdleCallback(warm);
      else warm();
    }, 350);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [isPhone, subject, showTicketBtn]);
  const chooseTicket = useCallback((id: number) => {
    tocController.close();
    requestAnimationFrame(() => startTransition(() => selectTicket(id)));
  }, [tocController, selectTicket]);
  const tabItems: GlassTabBarItem<string>[] = useMemo(
    () =>
      meta
        ? meta.modes.map((m) => ({
            value: m.value,
            label: m.label,
            icon: getModeIcon(m.value),
          }))
        : [],
    [meta],
  );

  if (!subject || !meta) return null;

  const subjectControl = (
    <GlassSelect
      key="subject"
      label="Предмет"
      value={subject}
      onValueChange={(next) => {
        if (next) navigateSubject(next as SubjectId);
      }}
      options={SUBJECT_OPTIONS}
      openDurationScale={isPhone ? 0.6 : undefined}
      compactCentered={isPhone}
      className={isPhone
        ? 'mobile-subject-select phone-subject-select absolute left-1/2 -translate-x-1/2'
        : 'mobile-subject-select !w-[126px] !gap-0'}
    />
  );
  const ticketControl = showTicketBtn ? (
    <GlassPopover key="tickets" controller={tocController}
      onOpenChange={(open) => {
        setTocOpen(open);
        if (open) setTocLive(true);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          setTocLive(false);
          setTocReset((n) => n + 1);
        }
      }}
    >
      <GlassPopoverTrigger
        aria-label="Открыть оглавление билетов"
        className={isPhone
          ? 'min-w-11 !gap-0.5 !px-0 text-[13.5px] max-[375px]:[&_svg]:!size-3.5 min-[375px]:!gap-1 min-[375px]:!px-2.5'
          : 'ml-auto !gap-1.5 !px-3 text-[13.5px]'}
      >
        <HugeiconsIcon icon={Menu01Icon} />
        <span className="tabular">№{route.ticketId}</span>
      </GlassPopoverTrigger>
      <GlassPopoverContent
        keepMounted={keepTickets}
        renderGlass={!keepTickets || tocLive}
        data-glass-viewport-list=""
        over="edge"
        side="bottom"
        align="center"
        className="mobile-toc-popover h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-16px)] !w-[calc(100vw-12px)] !max-w-[calc(100vw-12px)] !rounded-[28px] !p-3"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] pb-2">
          <GlassPopoverTitle className="text-[15px] font-semibold">
            Оглавление · {meta.shortTitle}
          </GlassPopoverTitle>
          <GlassPopoverClose aria-label="Закрыть оглавление" className="h-9 w-9 !p-0">
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
          </GlassPopoverClose>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <TicketListPanel
            insideGlass
            subject={subject}
            activeTicketId={route.ticketId}
            resetAfterClose={tocReset}
            onSelectTicket={chooseTicket}
          />
        </div>
      </GlassPopoverContent>
    </GlassPopover>
  ) : null;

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
        style={{
          pointerEvents: chromeHidden && !searchOpen && !tocOpen ? 'none' : 'auto',
          // Equal insets keep the subject on the screen's midline, even beside a landscape notch.
          paddingInline: isPhone ? 'max(0.5rem, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))' : undefined,
        }}
      >
        <div className={isPhone
          ? 'relative flex items-center gap-1 min-[375px]:gap-2'
          : 'flex items-center gap-2'}>
          <GlassButton
            size="lg"
            aria-label="На главный экран"
            icon={<HugeiconsIcon icon={Home01Icon} />}
            className="w-11 shrink-0 !px-0"
            onClick={navigateHub}
          />
          {/* Keep keyboard order visual and existing popovers mounted across orientation changes. */}
          {isPhone ? [ticketControl, subjectControl] : [subjectControl, ticketControl]}
          <div className={`flex shrink-0 items-center ${isPhone ? 'ml-auto gap-1 min-[375px]:gap-2' : showTicketBtn ? 'gap-2' : 'ml-auto gap-2'}`}>
            <GlassButton
              size="lg"
              aria-label="Поиск по всем билетам"
              icon={<HugeiconsIcon icon={Search01Icon} />}
              className="w-11 !px-0"
              onClick={() => {
                tocController.close();
                setSearchOpen(true);
              }}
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

      {/* Floating bottom iOS 26 Liquid Glass Tab Bar (native touch and lens geometry) */}
      <motion.div
        initial={false}
        animate={{
          y: chromeHidden ? 'max(96px, 100%)' : 'max(0px, 0%)',
          opacity: chromeHidden ? 0 : 1,
        }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-safe lg:hidden"
      >
        <div className="pointer-events-auto">
          <GlassTabBar
            aria-label={`Разделы: ${meta.title}`}
            items={tabItems}
            value={route.mode}
            onValueChange={setMode}
            className="mobile-tabbar-sized"
            style={{ width: tabItems.length * 72 + 16 }}
          />
        </div>
      </motion.div>
    </>
  );
});
