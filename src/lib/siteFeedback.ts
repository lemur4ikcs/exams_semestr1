const origin = 'https://site-feedback.csgoosnowa.workers.dev';
const site = 'exams_semestr1';

// SiteFeedback accepts hex colors, not CSS variables or rgba values.
function appearance() {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark';
  const styles = getComputedStyle(root);
  const token = (name: string) => styles.getPropertyValue('--' + name).trim();
  return {
    launcher: false,
    theme: dark ? 'dark' : 'light',
    glass: true,
    animation: 'none',
    shadow: 'none',
    borderRadius: 0,
    attachIcon: '📎',
    messageRadius: 18,
    inputRadius: 24,
    buttonRadius: 24,
    fontFamily: '-apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI',
    fontSize: 15,
    avatarIcon: '?',
    accentColor: token('accent'),
    accentTextColor: token('on-accent'),
    headerColor: token('accent'),
    headerTextColor: token('on-accent'),
    backgroundColor: token('surface-canvas'),
    textColor: token('ink-primary'),
    mutedColor: token('ink-tertiary'),
    messageColor: token('surface-sheet'),
    visitorColor: dark ? '#122d4e' : '#dcecff',
    inputColor: token('surface-sheet'),
    borderColor: dark ? '#353b49' : '#cdd5e2',
    telegramColor: dark ? '#142945' : '#deecff',
    telegramTextColor: token('accent-ink'),
    linkColor: token('accent-ink'),
    errorColor: token('danger'),
  };
}

type Design = ReturnType<typeof appearance>;
export type Widget = { open(): void; close(): void; update(settings: Design): void; destroy(): void };

declare global {
  interface Window {
    SiteFeedback?: { mount(site: string, expanded: boolean, settings: Design): Widget };
  }
}

// The loader appends its iframe to body. Place it in its permanent slot before
// the first navigation completes. Moving it again would reset the conversation.
export function connectSupport(
  slot: HTMLElement,
  onReady: (widget: Widget) => void,
  onClose: () => void,
  onError: () => void,
) {
  const script = document.createElement('script');
  let widget: Widget | undefined;
  let frame: HTMLIFrameElement | null = null;
  const sync = () => widget?.update(appearance());
  const observer = new MutationObserver(sync);
  const timeout = window.setTimeout(failed, 30000);

  function dispose() {
    clearTimeout(timeout);
    window.removeEventListener('message', receive);
    observer.disconnect();
    script.onload = script.onerror = null;
    script.remove();
    widget?.destroy();
  }

  function failed() {
    dispose();
    onError();
  }

  function receive(event: MessageEvent) {
    if (!frame || event.origin !== origin || event.source !== frame.contentWindow) return;
    if (event.data === 'ready' && widget) {
      clearTimeout(timeout);
      sync();
      onReady(widget);
    } else if (event.data?.expanded === false) {
      onClose();
    }
  }

  function mount() {
    if (!window.SiteFeedback) return failed();
    try {
      widget = window.SiteFeedback.mount(site, false, appearance());
      frame = document.querySelector<HTMLIFrameElement>(`body > iframe[src^="${origin}/embed?"]`);
      if (!frame) return failed();
      slot.append(frame);
      window.addEventListener('message', receive);
      observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    } catch {
      failed();
    }
  }

  if (window.SiteFeedback) {
    mount();
  } else {
    script.src = origin + '/widget.js';
    script.onload = mount;
    script.onerror = failed;
    document.head.append(script);
  }
  return dispose;
}
