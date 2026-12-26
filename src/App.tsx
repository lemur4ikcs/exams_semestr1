import { Component, lazy, Suspense, memo, startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { GlassButton } from '@/components/liquid-glass';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { DesktopTopBar } from '@/components/DesktopTopBar';
import { HomeHub } from '@/components/HomeHub';
import { MobileChrome } from '@/components/MobileChrome';
import { SvgLightbox } from '@/components/SvgLightbox';
import { TicketListPanel } from '@/components/TicketListPanel';
import { SUBJECT_MAP } from '@/lib/datasets';
import { StudyProvider, useStudyNavigation } from '@/store/useStudyStore';
import type { SubjectId } from '@/types/study';

// Lazy-load readers and trainers per subject/mode so initial mobile load stays lean.
const PhysicsReader = lazy(() => import('@/components/readers/PhysicsReader').then((m) => ({ default: m.PhysicsReader })));
const PhysicsCardsTrainer = lazy(() => import('@/components/trainers/PhysicsCardsTrainer').then((m) => ({ default: m.PhysicsCardsTrainer })));
const PhysicsLogView = lazy(() => import('@/components/readers/PhysicsLogView').then((m) => ({ default: m.PhysicsLogView })));
const GeometryReader = lazy(() => import('@/components/readers/GeometryReader').then((m) => ({ default: m.GeometryReader })));
const GeometryTrainer = lazy(() => import('@/components/trainers/GeometryTrainer').then((m) => ({ default: m.GeometryTrainer })));
const GeometryGapsView = lazy(() => import('@/components/readers/GeometryGapsView').then((m) => ({ default: m.GeometryGapsView })));
const CalculusExamReader = lazy(() => import('@/components/readers/CalculusExamReader'));
const CalculusOfficialNotes = lazy(() => import('@/components/readers/CalculusOfficialNotes'));
const CalculusOfficialTrainer = lazy(() => import('@/components/trainers/CalculusOfficialTrainer'));
const ExpressCheatSheet = lazy(() => import('@/components/trainers/ExpressCheatSheet'));

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(min-width: 1024px)').matches
      : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

const StudyMainContent = memo(function StudyMainContent({
  subject,
  mode,
  officialQuestion,
  officialLegacySource,
}: {
  subject: SubjectId;
  mode: string;
  officialQuestion?: number;
  officialLegacySource?: number;
}) {
  if (mode === 'cheat') {
    return (
      <Suspense fallback={<p role="status" className="p-6">Загружаем шпаргалку…</p>}>
        <div className="mx-auto w-full max-w-[1240px]">
          <ExpressCheatSheet subject={subject} />
        </div>
      </Suspense>
    );
  }
  if (subject === 'physics') {
    return (
      <Suspense fallback={<p role="status" className="p-6">Открываем физику…</p>}>
        {mode === 'cards' ? <PhysicsCardsTrainer /> : mode === 'log' ? <PhysicsLogView /> : <PhysicsReader />}
      </Suspense>
    );
  }
  if (subject === 'analytic-geometry') {
    return (
      <Suspense fallback={<p role="status" className="p-6">Открываем аналитическую геометрию…</p>}>
        {mode === 'trainer' ? <GeometryTrainer /> : mode === 'gaps' ? <GeometryGapsView /> : <GeometryReader />}
      </Suspense>
    );
  }
  const recall = mode === 'trainers';
  const chooseLegacyQuestion = officialLegacySource !== undefined && officialQuestion === undefined;
  return (
    <Suspense fallback={<p role="status" className="p-6">Открываем матанализ…</p>}>
      {mode === 'gaps' ? <CalculusOfficialNotes /> : recall && !chooseLegacyQuestion
        ? <CalculusOfficialTrainer questionId={officialQuestion} legacySource={officialLegacySource} />
        : <CalculusExamReader questionId={officialQuestion} legacySource={officialLegacySource} recall={recall} />}
    </Suspense>
  );
});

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
                На главный экран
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
  } = useStudyNavigation();

  const isDesktop = useIsDesktop();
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
  }, [route.view, route.mode, route.ticketId, route.officialQuestion]);

  // Safari-style mobile auto-hide chrome on scroll down, show on scroll up (mobile only)
  useEffect(() => {
    if (isDesktop || route.view === 'hub') return;
    const scroller = contentScrollRef.current;
    if (!scroller) return;

    const onScroll = () => {
      const y = scroller.scrollTop;
      const delta = y - lastScrollTop.current;
      if (y < 48) {
        setChromeHidden(false);
      } else if (delta > 14) {
        setChromeHidden(true);
      } else if (delta < -8) {
        setChromeHidden(false);
      }
      lastScrollTop.current = y;
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [isDesktop, route.view]);

  // Desktop keyboard prev/next ticket shortcuts (ArrowLeft/Right outside inputs)
  useEffect(() => {
    if (route.view === 'hub') return;
    const isReadingMode = route.mode === 'notes' || route.mode === 'theory';
    if (!isReadingMode || (route.view === 'calculus' && route.officialLegacySource && !route.officialQuestion)) return;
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

  // Keep the outer document locked to viewport height inside the study shell
  // so no stray inner element can ever grow html.scrollHeight or trigger a body scrollbar.
  const isStudy = route.view !== 'hub';
  useEffect(() => {
    document.documentElement.classList.toggle('in-study-shell', isStudy);
    if (isStudy) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    return () => {
      document.documentElement.classList.remove('in-study-shell');
    };
  }, [isStudy]);

  const contentTarget = useMemo(
    () =>
      route.view === 'hub'
        ? null
        : {
            subject: route.view,
            mode: route.mode,
            officialQuestion: route.officialQuestion,
            officialLegacySource: route.officialLegacySource,
          },
    [route.view, route.mode, route.officialQuestion, route.officialLegacySource],
  );

  // Warm the lightweight Physics and Geometry reader chunks once the student is inside the study shell.
  useEffect(() => {
    if (!isStudy) return;
    let idle: number | undefined;
    const warm = () => {
      void import('@/components/readers/PhysicsReader');
      void import('@/components/readers/GeometryReader');
    };
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(warm);
      else warm();
    }, 800);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [isStudy]);

  // Let the GlassTabBar lens glide finish (~260ms) before mounting the next subject's heavy DOM/KaTeX tree.
  // Rapid clicks across subjects coalesce so intermediate subjects are never mounted.
  const [displayed, setDisplayed] = useState(contentTarget);
  useEffect(() => {
    if (!contentTarget || !displayed) {
      setDisplayed(contentTarget);
      return;
    }
    if (displayed.subject === contentTarget.subject) {
      setDisplayed(contentTarget);
      return;
    }
    const timer = window.setTimeout(() => {
      startTransition(() => setDisplayed(contentTarget));
    }, 260);
    return () => clearTimeout(timer);
  }, [contentTarget, displayed?.subject]);

  const deferredContent = useDeferredValue(displayed);

  if (route.view === 'hub' || !deferredContent) {
    return (
      <>
        <HomeHub />
        <SvgLightbox />
      </>
    );
  }

  const isTheoryMode = route.mode === 'notes' || route.mode === 'theory';
  const showSidebar = isDesktop && isTheoryMode && sidebarOpen;

  return (
    <div className="apple-ambient-bg relative flex h-dvh flex-col overflow-hidden">
      {/* Mount only active viewport chrome to avoid duplicate hidden WebGL2 canvases */}
      {isDesktop ? <DesktopTopBar /> : <MobileChrome chromeHidden={chromeHidden} />}

      {/* Main Split Workspace: relative + overflow containers trap absolute children & prevent html scroll bleed */}
      <div className="relative flex min-h-0 w-full flex-1 overflow-hidden lg:pl-3 lg:pr-4 lg:[--study-bar:calc(62.4px+1.25rem)]">
        {showSidebar && (
          <motion.aside
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative hidden min-h-0 w-[312px] shrink-0 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sidebar)] shadow-[var(--sheet-shadow)] lg:mt-[var(--study-bar)] lg:mr-4 lg:mb-4 lg:flex lg:flex-col"
          >
            <TicketListPanel
              subject={deferredContent.subject}
              activeTicketId={route.ticketId}
              onSelectTicket={selectTicket}
            />
          </motion.aside>
        )}

        <main
          ref={contentScrollRef}
          className="apple-scroll relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-clip px-1.5 pb-[calc(6rem+var(--phone-tabbar-extra,0px))] pt-[calc(env(safe-area-inset-top,0px)+76px)] sm:px-5 lg:px-1 lg:pb-16 lg:pt-[calc(var(--study-bar)+0.25rem)] lg:scroll-pt-[calc(var(--study-bar)+0.25rem)]"
        >
          <motion.div
            key={`${deferredContent.subject}-${deferredContent.mode}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative min-w-0"
          >
            <StudyMainContent
              subject={deferredContent.subject}
              mode={deferredContent.mode}
              officialQuestion={deferredContent.officialQuestion}
              officialLegacySource={deferredContent.officialLegacySource}
            />
          </motion.div>
        </main>
      </div>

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
