import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { CustomerService01Icon } from '@hugeicons/core-free-icons';
import { GlassPopover, GlassPopoverContent, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover';
import { GlassPopupAnchor, GlassPopupContext } from '@/components/liquid-glass/glass-popup';
import { connectSupport, type Widget } from '@/lib/siteFeedback';

const SupportContext = createContext<{
  setAnchor: (node: HTMLDivElement | null) => void;
  openSupport: () => void;
  supportOpen: boolean;
} | null>(null);

export function useSupport() {
  return useContext(SupportContext)!;
}

// In a reader the menu item disappears when Settings closes. Morph from the
// persistent Settings control without adding a second interactive button.
function SettingsAnchor() {
  const popup = useContext(GlassPopupContext);
  return popup && (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full opacity-0">
      <GlassPopupAnchor popup={popup} />
    </div>
  );
}

export function SupportProvider({ children }: { children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [widget, setWidget] = useState<Widget | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const slot = useRef<HTMLDivElement>(null);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt(n => n + 1);
  }, []);

  useEffect(() => {
    const error = () => {
      setFailed(true);
      window.addEventListener('online', retry, { once: true });
    };
    const dispose = connectSupport(slot.current!, setWidget, () => setOpen(false), error);
    return () => {
      window.removeEventListener('online', retry);
      dispose();
    };
  }, [attempt, retry]);

  useEffect(() => {
    if (!open) return;
    widget?.open();
    const viewport = window.visualViewport;
    if (!viewport) return;
    // On iOS the keyboard shrinks the visual viewport, but not 100dvh.
    const resize = () => slot.current?.style.setProperty('--chat-viewport', `${viewport.height}px`);
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, [widget, open]);

  const openSupport = () => setOpen(true);
  const phoneIcon = anchor?.hasAttribute('data-phone-support');
  const desktopIcon = anchor?.hasAttribute('data-desktop-support');
  const iconOnly = phoneIcon || desktopIcon;
  const fromSettings = anchor?.hasAttribute('data-settings-anchor');
  return (
    <SupportContext.Provider value={{ setAnchor, openSupport, supportOpen: open }}>
      {children}
      <GlassPopover
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(visible) => { if (!visible) widget?.close(); }}
      >
        {anchor && createPortal(fromSettings ? <SettingsAnchor /> : (
          <GlassPopoverTrigger
            aria-label="Техническая поддержка"
            title="Техническая поддержка"
            className={phoneIcon ? 'phone-action' : desktopIcon ? 'w-12 !px-0' : 'support-trigger'}
          >
            <HugeiconsIcon icon={CustomerService01Icon} size={20} />
            {!iconOnly && <span>Поддержка</span>}
          </GlassPopoverTrigger>
        ), anchor)}
        <GlassPopoverContent
          keepMounted
          data-glass-inset=""
          over="edge"
          side="bottom"
          align="end"
          anchor={fromSettings ? anchor : undefined}
          finalFocus={fromSettings ? () => anchor?.querySelector('button') : 'trigger'}
          aria-label="Техническая поддержка"
          className="!w-[400px] !max-w-[calc(100vw-24px)] !p-[6px]"
        >
          <div className="relative overflow-hidden rounded-[20px]">
            {!widget && (
              <div role="status" className="absolute inset-0 grid place-content-center gap-3 p-5 text-center">
                {failed ? <>
                  <span>Не удалось подключиться к поддержке</span>
                  <button type="button" className="min-h-11 rounded-full bg-[var(--accent)] text-[var(--on-accent)]"
                    onClick={retry}>Повторить</button>
                </> : <span aria-label="Загрузка чата" className="size-7 rounded-full border-2 border-[var(--accent)] border-t-transparent motion-safe:animate-spin" />}
              </div>
            )}
            <div ref={slot} className="support-frame" />
          </div>
        </GlassPopoverContent>
      </GlassPopover>
    </SupportContext.Provider>
  );
}
