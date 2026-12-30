import { memo, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { createPopoverController } from '@ui-sdk/react/popover';
import { motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  Home01Icon,
  LeftToRightListBulletIcon,
  Menu01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';
import { GlassLayer } from '@/components/liquid-glass/glass-layer';
import { DEFAULT_SURFACE } from '@/components/liquid-glass/glass-surface';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { StudyTabBar, modeTab } from './StudyTabBar';
import { AppearancePopover } from '@/components/AppearancePopover';
import { MobileSearchDialog } from '@/components/MobileSearchDialog';
import { useSupport } from '@/components/SupportPopover';
import { usePhoneViewport } from '@/lib/usePhoneViewport';
import { TicketListPanel } from '@/components/TicketListPanel';
import { SUBJECTS, SUBJECT_MAP } from '@/lib/datasets';
import { useStudyNavigation } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

interface MobileChromeProps {
  chromeHidden: boolean;
}

const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({
  value: s.id,
  label: s.shortTitle,
}));

const PHONE_TOOLBAR_OPTICS = { pointerLight: false };

export const MobileChrome = memo(function MobileChrome({ chromeHidden }: MobileChromeProps) {
  const { route, navigateHub, navigateSubject, setMode, selectTicket } = useStudyNavigation();
  const isPhone = usePhoneViewport();
  const { setAnchor, supportOpen } = useSupport();
  const [searchOpen, setSearchOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const tocController = useMemo(() => createPopoverController(), []);

  useEffect(() => {
    setSearchOpen(false);
    tocController.close();
  }, [route.view, route.mode, route.ticketId, tocController]);

  useEffect(() => {
    tocController.close();
    setTocOpen(false);
  }, [isPhone, tocController]);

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
  const tabItems = useMemo(() => meta?.modes.map(modeTab) ?? [], [meta]);

  if (!subject || !meta) return null;

  const hideHeader = chromeHidden && !searchOpen && !tocOpen && !supportOpen;
  const homeLabel = isPhone && !showTicketBtn ? 'Домой' : null;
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
        ? 'mobile-subject-select !w-full min-w-0'
        : 'mobile-subject-select !w-[126px] !gap-0'}
    />
  );
  const ticketControl = showTicketBtn ? (
    <GlassPopover key="tickets" controller={tocController} openGlow={false}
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
          ? 'phone-tickets'
          : 'ml-auto !gap-1.5 !px-3 text-[13.5px]'}
      >
        <HugeiconsIcon icon={isPhone ? LeftToRightListBulletIcon : Menu01Icon} />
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
        <div className="toc-heading flex shrink-0 items-center justify-between pb-2 text-[var(--ink-primary)]">
          <GlassPopoverTitle className="text-[15px] font-semibold">
            Оглавление · {meta.shortTitle}
          </GlassPopoverTitle>
          <GlassPopoverClose aria-label="Закрыть оглавление" className="h-9 w-9 !p-0 !text-[var(--ink-primary)]">
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
          </GlassPopoverClose>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <TicketListPanel
            insideGlass
            open={tocOpen}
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
        data-glass-scope="mobile-header"
        initial={false}
        animate={{
          y: hideHeader ? -88 : 0,
          opacity: hideHeader ? 0 : 1,
        }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-30 px-2 pt-safe pb-2 lg:hidden"
        style={{
          pointerEvents: hideHeader ? 'none' : 'auto',
          // Keep the whole row clear of a landscape notch.
          paddingInline: isPhone ? 'max(0.5rem, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))' : undefined,
        }}
      >
        <div
          data-glass-host={isPhone ? '' : undefined}
          className={isPhone ? 'phone-toolbar' : 'flex items-center gap-2'}
          data-has-tickets={showTicketBtn || undefined}
        >
          {isPhone && (
            <GlassLayer
              surface={DEFAULT_SURFACE}
              floating
              swell={false}
              flash={0}
              optics={PHONE_TOOLBAR_OPTICS}
            />
          )}
          <GlassButton
            size="lg"
            aria-label={homeLabel ?? 'На главный экран'}
            icon={<HugeiconsIcon icon={Home01Icon} />}
            iconPosition="start"
            className={isPhone ? 'phone-action' : 'w-11 shrink-0 !px-0'}
            onClick={navigateHub}
          >
            {homeLabel}
          </GlassButton>
          {/* Keep keyboard order visual and existing popovers mounted across orientation changes. */}
          {isPhone ? [ticketControl, subjectControl] : [subjectControl, ticketControl]}
          <div className={isPhone ? 'contents' : `flex shrink-0 items-center gap-2 ${showTicketBtn ? '' : 'ml-auto'}`}>
            <GlassButton
              size="lg"
              aria-label="Поиск по всем билетам"
              icon={<HugeiconsIcon icon={Search01Icon} />}
              className={isPhone ? 'phone-action' : 'w-11 !px-0'}
              onClick={() => {
                tocController.close();
                setSearchOpen(true);
              }}
            />

            {isPhone && <div ref={setAnchor} data-phone-support="" className="flex" />}
            <AppearancePopover className={isPhone ? 'phone-action' : '!w-11'} hasSupportButton={isPhone} />
          </div>
        </div>
      </motion.header>

      <MobileSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />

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
          <StudyTabBar
            aria-label={`Разделы: ${meta.title}`}
            items={tabItems}
            value={route.mode}
            onValueChange={setMode}
          />
        </div>
      </motion.div>
    </>
  );
});
