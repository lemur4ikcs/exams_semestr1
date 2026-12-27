import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useStudySyncStatus } from '@/store/useStudyStore';
import { examAuth } from '@/lib/examAuth';

// The public site and the dev preview share an origin, not pending sign-ins.
const lane = location.pathname.split('/').includes('dev') ? 'dev' : 'main';
const CHALLENGE_KEY = 'exams_semestr1.' + lane + '.account.pending.v1';
const COOLDOWN = 60_000;
type PendingCode = { email: string; sentAt: number };
type Session = Awaited<ReturnType<typeof examAuth.getSession>>;

function pendingCode(): PendingCode | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHALLENGE_KEY) || 'null');
    const age = Date.now() - saved?.sentAt;
    return saved && typeof saved.email === 'string' && typeof saved.sentAt === 'number'
      && age >= 0 && age < 3_600_000 ? saved : null;
  } catch { return null; }
}

function remember(value: PendingCode | null) {
  // Only an address and resend timestamp in this tab, never the OTP or the auth session.
  try {
    if (value) sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(CHALLENGE_KEY);
  } catch { /* Private mode / storage disabled: keep the current form usable. */ }
}

const field = 'block min-h-12 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-3 text-base text-[var(--ink-primary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]';
const primary = 'min-h-11 w-full rounded-full bg-[#0066c8] px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50';
const link = 'min-h-11 rounded-lg px-1 text-[13px] font-semibold text-[var(--accent-ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:text-[var(--ink-secondary)] disabled:opacity-70';

function messageFor(error: unknown) {
  // The service only exposes sanitized application errors. Never display raw provider responses.
  const key = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const errors: Record<string, string> = {
    auth_not_configured: 'Вход пока не настроен. Материалы доступны без аккаунта.',
    invalid_email: 'Проверьте адрес электронной почты.',
    invalid_code: 'Нужен шестизначный код из письма.',
    otp_expired: 'Код неверный или уже истёк. Проверьте последнее письмо или запросите новый код.',
    rate_limited: 'Слишком много попыток. Подождите немного и попробуйте снова.',
    network_error: 'Нет связи с сервисом входа. Проверьте интернет и попробуйте снова.',
    auth_unavailable: 'Сервис входа временно недоступен. Попробуйте позже.',
  };
  return errors[key] || 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

export function ExamAccountPanel({
  onBack,
  backLabel = '‹ К настройкам',
  onSignedIn,
}: {
  onBack: () => void;
  backLabel?: string;
  onSignedIn?: (email: string) => void;
}) {
  const id = useId();
  const { syncStatus, refreshSync } = useStudySyncStatus();
  const progressStatus = {
    local: 'Подключаем синхронизацию…',
    syncing: 'Синхронизируем прогресс…',
    synced: 'Прогресс синхронизирован.',
    offline: 'Нет связи. Изменения отправятся, когда сеть появится.',
    error: 'Не удалось синхронизировать. Попробуйте ещё раз.',
  }[syncStatus];
  const [pending, setPending] = useState<PendingCode | null>(pendingCode);
  const [address, setAddress] = useState(() => pending?.email ?? '');
  const [code, setCode] = useState('');
  const [session, setSession] = useState<Session>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const flight = useRef(false);
  const mounted = useRef(true);
  const back = useRef<HTMLButtonElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const addressInput = useRef<HTMLInputElement>(null);
  const signedInLine = useRef<HTMLParagraphElement>(null);
  const configured = examAuth.isConfigured();
  const countdown = pending ? Math.max(0, Math.ceil((pending.sentAt + COOLDOWN - now) / 1000)) : 0;

  useEffect(() => {
    mounted.current = true;
    back.current?.focus({ preventScroll: true });
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    return () => {
      mounted.current = false;
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
    };
  }, []);

  useEffect(() => {
    if (!configured) { setLoading(false); return; }
    let live = true;
    let changed = false;
    const update = (s: Session) => {
      if (!live) return;
      setSession(s);
      setLoadError(false);
      if (s) { remember(null); setPending(null); setCode(''); setError(''); }
      setLoading(false);
    };
    setLoading(true);
    setLoadError(false);
    const off = examAuth.subscribe(s => { changed = true; update(s); });
    examAuth.getSession().then(s => { if (!changed) update(s); }).catch(() => {
      if (live && !changed) { setLoading(false); setLoadError(true); }
    });
    return () => { live = false; off(); };
  }, [configured, attempt]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= pending.sentAt + COOLDOWN) window.clearInterval(timer);
    }, 750);
    return () => window.clearInterval(timer);
  }, [pending]);

  async function run(work: () => Promise<void>) {
    if (flight.current || !configured || !navigator.onLine) return;
    flight.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await work(); }
    catch (e) { if (mounted.current) setError(messageFor(e)); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  }
  function send(email: string) {
    if (pending && Date.now() < pending.sentAt + COOLDOWN) return;
    void run(async () => {
      await examAuth.sendCode(email);
      const next = { email, sentAt: Date.now() };
      remember(next);
      if (!mounted.current) return;
      setNow(next.sentAt); setPending(next); setCode('');
      if (pending) setNotice('Новый код отправлен.');
      requestAnimationFrame(() => codeInput.current?.focus());
    });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!pending) { send(address.trim()); return; }
    if (!/^\d{6}$/.test(code)) { setError('Введите шесть цифр из письма.'); return; }
    void run(async () => {
      const account = await examAuth.verifyCode(pending.email, code);
      remember(null);
      if (!mounted.current) return;
      setSession(account); setPending(null); setCode('');
      onSignedIn?.(account.user.email);
      requestAnimationFrame(() => signedInLine.current?.focus());
    });
  }
  function changeAddress() {
    remember(null); setPending(null); setCode(''); setError(''); setNotice('');
    requestAnimationFrame(() => addressInput.current?.focus());
  }
  function logout() {
    void run(async () => {
      await examAuth.signOut();
      remember(null);
      if (!mounted.current) return;
      setSession(null); setPending(null); setCode(''); setAddress(''); setNotice('Вы вышли из аккаунта.');
      requestAnimationFrame(() => addressInput.current?.focus());
    });
  }

  return (
    <section aria-label="Вход по электронной почте" className="mt-2 text-sm text-[var(--ink-primary)]"
      onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation(); }}>
      <button ref={back} type="button" className={link} onClick={onBack}>{backLabel}</button>
      {!online && <p role="status" className="mb-3 text-sm text-[var(--ink-secondary)]">Для входа нужен интернет. Учиться можно и без входа.</p>}
      {!configured ? <p role="status">Вход пока не настроен. Материалы доступны без аккаунта.</p>
        : loading ? <p role="status">Проверяем вход…</p>
        : loadError ? <><p role="status">Не удалось проверить вход.</p><button className={link} onClick={() => setAttempt(n => n + 1)}>Попробовать ещё раз</button></>
        : session ? <div className="space-y-3">
          <p ref={signedInLine} tabIndex={-1} className="break-words">Вы вошли как <strong className="break-all">{session.user.email}</strong>.</p>
          <p role="status" className="text-[var(--ink-secondary)]">{progressStatus}</p>
          {(syncStatus === 'error' || syncStatus === 'offline') && online &&
            <button type="button" className={link} onClick={refreshSync}>Повторить синхронизацию</button>}
          <button type="button" className={primary} onClick={logout} disabled={busy || !online}>{busy ? 'Выходим…' : 'Выйти из аккаунта'}</button>
        </div> : <form onSubmit={submit} className="space-y-3">
          {pending ? <>
            <p className="text-[var(--ink-secondary)]">Введите код из письма на <strong className="break-all text-[var(--ink-primary)]">{pending.email}</strong>.</p>
            <label htmlFor={id+'-code'} className="block font-semibold">Код из письма</label>
            <input id={id+'-code'} ref={codeInput} className={field+' tracking-[0.3em] tabular-nums'} type="text" inputMode="numeric"
              autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required title="Шесть цифр из письма"
              placeholder="000000" value={code}
              onPaste={e => { const digits = e.clipboardData.getData('text').trim().replace(/\s/g, ''); if (/^\d{6}$/.test(digits)) { e.preventDefault(); setCode(digits); setError(''); } }}
              onChange={e => { setCode(e.target.value.replace(/\D/g,'').slice(0,6)); setError(''); }} />
          </> : <>
            <p className="text-[var(--ink-secondary)]">Пришлём на вашу почту одноразовый код. Пароль не нужен.</p>
            <label htmlFor={id+'-email'} className="block font-semibold">Электронная почта</label>
            <input id={id+'-email'} type="email" autoComplete="email" inputMode="email" spellCheck={false} autoCapitalize="none" disabled={busy}
              ref={addressInput} className={field} required placeholder="name@example.com" value={address} onChange={e => { setAddress(e.target.value); setError(''); }} />
          </>}
          <button type="submit" className={primary} disabled={busy || !online || (!pending ? !address.trim() : code.length !== 6)}>
            {pending ? busy ? 'Подождите…' : 'Войти' : busy ? 'Отправляем…' : 'Получить код'}
          </button>
          {pending && <div className="flex flex-wrap justify-between gap-x-2">
            <button type="button" className={link} disabled={busy || !online || countdown > 0} onClick={() => send(pending.email)}>
              {countdown > 0 ? 'Новый код через '+countdown+' с' : 'Отправить снова'}
            </button>
            <button type="button" className={link} disabled={busy} onClick={changeAddress}>Изменить почту</button>
          </div>}
        </form>}
      {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-[var(--ink-secondary)]">{notice}</p>}
    </section>
  );
}
