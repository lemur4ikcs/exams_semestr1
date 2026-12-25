import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GlassButton } from '@/components/liquid-glass';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { DesktopTopBar } from '@/components/DesktopTopBar';
import { HomeHub } from '@/components/HomeHub';
import { MobileChrome } from '@/components/MobileChrome';
import { MobileTicketSheet } from '@/components/MobileTicketSheet';
import { SvgLightbox } from '@/components/SvgLightbox';
import { TicketListPanel } from '@/components/TicketListPanel';
import { CalculusReader } from '@/components/readers/CalculusReader';
import { GeometryGapsView } from '@/components/readers/GeometryGapsView';
import { GeometryReader } from '@/components/readers/GeometryReader';
import { PhysicsLogView } from '@/components/readers/PhysicsLogView';
import { PhysicsReader } from '@/components/readers/PhysicsReader';
import { CalculusTrainers } from '@/components/trainers/CalculusTrainers';
import { GeometryTrainer } from '@/components/trainers/GeometryTrainer';
import { PhysicsCardsTrainer } from '@/components/trainers/PhysicsCardsTrainer';
import { SUBJECT_MAP } from '@/lib/datasets';
import { StudyProvider, useStudy } from '@/store/useStudyStore';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || 'Непредвиденная ошибка' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="apple-ambient-bg flex min-h-dvh items-center justify-center p-6">
          <div className="max-w-md rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center shadow-[var(--sheet-shadow)]">
            <h1 className="type-title text-lg font-semibold text-[var(--ink-primary)]">
              Не удалось отобразить экран
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">{this.state.message}</p>
            <div className="mt-5 flex justify-center">
              <GlassButton
                size="md"
                material="tinted"
                className="bg-[#0071e3] text-white"
                onClick={() => {
                  window.location.hash = '#/';
                  this.setState({ hasError: false, message: '' });
                }}
              >
                Вернуться на рабочий стол
              </GlassButton>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function StudyShell() {
  const {
    route,
    selectTicket,
    sidebarOpen,
  } = useStudy();

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const lastScrollTop = useRef(0);

  // Scroll reading pane to top when changing ticket or mode, and reveal mobile chrome
  useEffect(() => {
    setChromeHidden(false);
    lastScrollTop.current = 0;
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [route.view, route.mode, route.ticketId]);

  // Safari-style mobile auto-hide chrome on scroll down, show on scroll up
  useEffect(() => {
    if (route.view === 'hub') return;
    const scroller = contentScrollRef.current;
    if (!scroller) return;

    const onScroll = () => {
      const y = scroller.scrollTop;
      const delta = y - lastScrollTop.current;
      if (y < 44) {
        setChromeHidden(false);
      } else if (delta > 12) {
        setChromeHidden(true);
      } else if (delta < -8) {
        setChromeHidden(false);
      }
      lastScrollTop.current = y;
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [route.view]);

  // Desktop keyboard prev/next ticket shortcuts (ArrowLeft/Right outside inputs)
  useEffect(() => {
    if (route.view === 'hub') return;
    const isReadingMode = route.mode === 'notes' || route.mode === 'theory';
    if (!isReadingMode) return;
    const total = SUBJECT_MAP[route.view].total;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft' && route.ticketId > 1) {
        selectTicket(route.ticketId - 1);
      } else if (e.key === 'ArrowRight' && route.ticketId < total) {
        selectTicket(route.ticketId + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route, selectTicket]);

  if (route.view === 'hub') {
    return (
      <>
        <HomeHub />
        <SvgLightbox />
      </>
    );
  }

  const subject = route.view;
  const showSidebar =
    sidebarOpen && (route.mode === 'notes' || route.mode === 'theory');

  const renderMainContent = () => {
    if (subject === 'physics') {
      if (route.mode === 'cards') return <PhysicsCardsTrainer />;
      if (route.mode === 'log') return <PhysicsLogView />;
      return <PhysicsReader />;
    }
    if (subject === 'analytic-geometry') {
      if (route.mode === 'trainer') return <GeometryTrainer />;
      if (route.mode === 'gaps') return <GeometryGapsView />;
      return <GeometryReader />;
    }
    if (route.mode === 'trainers') return <CalculusTrainers />;
    return <CalculusReader />;
  };

  return (
    <div className="apple-ambient-bg flex h-dvh flex-col overflow-hidden overflow-x-clip">
      {/* Desktop Top Floating Liquid Glass Bar */}
      <DesktopTopBar />

      {/* Mobile Safari-style Top Bar & Floating Bottom GlassTabBar */}
      <MobileChrome
        chromeHidden={chromeHidden}
        onOpenTicketSheet={() => setMobileSheetOpen(true)}
      />

      {/* Main Split Workspace: Desktop Collapsible Ticket Rail + Scrollable Content */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden lg:gap-4 lg:px-4 lg:pb-4">
        <AnimatePresence initial={false}>
          {showSidebar && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 316, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
              className="hidden min-h-0 shrink-0 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sidebar)] shadow-[var(--sheet-shadow)] lg:flex lg:flex-col"
            >
              <div className="h-full w-[316px]">
                <TicketListPanel
                  subject={subject}
                  activeTicketId={route.ticketId}
                  onSelectTicket={selectTicket}
                />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <main
          ref={contentScrollRef}
          className="apple-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-clip px-3 pb-28 pt-[68px] sm:px-5 lg:px-2 lg:pb-12 lg:pt-2"
        >
          {renderMainContent()}
        </main>
      </div>

      {/* Mobile 1:1 Spring Bottom Sheet for Ticket List */}
      <MobileTicketSheet
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        subject={subject}
        activeTicketId={route.ticketId}
        onSelectTicket={selectTicket}
      />

      <SvgLightbox />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StudyProvider>
        <StudyShell />
        <GlassToaster side="top" align="end" />
      </StudyProvider>
    </AppErrorBoundary>
  );
}
