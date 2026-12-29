import { toast } from '@/components/liquid-glass/glass-toast';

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
    animation: 'slide',
    shadow: dark ? 'strong' : 'soft',
    width: 400,
    borderRadius: 28,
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
type Widget = { open(): void; update(settings: Design): void; destroy(): void };

declare global {
  interface Window {
    SiteFeedback?: { mount(site: string, expanded: boolean, settings: Design): Widget };
  }
}

// Load on demand, then keep one conversation across hash routes and theme changes.
let widget: Widget | undefined;
let loading = false;

export function openSupport() {
  if (widget) return widget.open();
  if (loading) return;
  loading = true;
  const script = document.createElement('script');
  let pending: Widget | undefined;
  const notice = toast.loading('Подключаем поддержку…');
  const timeout = window.setTimeout(failed, 16000);

  function finish() {
    loading = false;
    toast.dismiss(notice);
    clearTimeout(timeout);
    window.removeEventListener('message', ready);
    script.onload = script.onerror = null;
  }

  function failed() {
    finish();
    pending?.destroy();
    script.remove();
    toast.error('Не удалось открыть поддержку. Проверьте подключение и попробуйте ещё раз.');
  }

  function ready(event: MessageEvent) {
    if (!pending || event.origin !== origin || event.data !== 'ready') return;
    const frame = document.querySelector<HTMLIFrameElement>(`iframe[src^="${origin}/embed?"]`);
    if (!frame || event.source !== frame.contentWindow) return;
    finish();
    const chat = pending;
    widget = chat;
    const sync = () => chat.update(appearance());
    new MutationObserver(sync).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    sync();
    chat.open();
  }

  function mount() {
    if (!window.SiteFeedback) return failed();
    try {
      // The loader signals readiness only after the iframe has obtained access.
      pending = window.SiteFeedback.mount(site, false, appearance());
      window.addEventListener('message', ready);
    } catch {
      failed();
    }
  }

  if (window.SiteFeedback) return mount();
  script.src = origin + '/widget.js';
  script.onload = mount;
  script.onerror = failed;
  document.head.append(script);
}
