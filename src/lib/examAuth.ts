/// <reference types="vite/client" />
import type { SupabaseClient } from '@supabase/supabase-js';

type Provider = Pick<SupabaseClient['auth'], 'getSession' | 'signInWithOtp' | 'verifyOtp' | 'signOut' | 'onAuthStateChange'> & {
  studyRpc?: (userId: string, changes: Record<string, unknown>, signal?: AbortSignal) => Promise<unknown>;
};
type Config = { url?: string; publishableKey?: string; path?: string };
type ClientOptions = { url: string; key: string; storageKey: string };
export type ExamSession = { user: { id: string; email: string } };
type SessionSource = { user?: { id?: string; email?: string } } | null;

// Only this small display model reaches React; tokens stay inside the SDK.
function publicSession(value: SessionSource): ExamSession | null {
  const u = value?.user;
  return u?.id && u.email ? { user: { id: u.id, email: u.email } } : null;
}

function readConfig(config: Config): ClientOptions | null {
  const match = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(config.url?.trim() || '');
  const key = config.publishableKey?.trim() || '';
  if (!match || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  const lane = (config.path || '').split('/').includes('dev') ? 'dev' : 'main';
  return { url: 'https://' + match[1] + '.supabase.co', key, storageKey: `exams_semestr1:${lane}:${match[1]}:auth-v1` };
}

const errors = {
  auth_not_configured: 'Вход по почте ещё не подключён.',
  invalid_email: 'Укажи корректный адрес почты.',
  invalid_code: 'Введи шестизначный код из письма.',
  otp_expired: 'Код неверный или уже истёк. Проверь письмо или запроси новый код.',
  rate_limited: 'Слишком много попыток. Подожди немного и попробуй снова.',
  network_error: 'Не удалось связаться с сервисом. Проверь подключение и попробуй снова.',
  auth_unavailable: 'Вход по почте временно недоступен. Попробуй позже.',
  request_failed: 'Не удалось выполнить запрос. Попробуй ещё раз.',
} as const;
type ErrorCode = keyof typeof errors;
class ExamAuthError extends Error {
  code: ErrorCode;
  status?: number;
  constructor(code: ErrorCode, status?: number) {
    super(errors[code]); this.name = 'ExamAuthError'; this.code = code; this.status = status;
  }
}
function safeError(value: unknown): ExamAuthError {
  if (value instanceof ExamAuthError) return value;
  const e = typeof value === 'object' && value !== null
    ? value as { status?: number; code?: string; name?: string } : {};
  if (e.status === 429 || e.code === 'over_email_send_rate_limit' || e.code === 'over_request_rate_limit') return new ExamAuthError('rate_limited', 429);
  if (e.code === 'otp_expired') return new ExamAuthError('otp_expired', e.status);
  if (e.code === 'email_address_invalid' || e.code === 'validation_failed') return new ExamAuthError('request_failed', e.status);
  if (e.code === 'email_provider_disabled' || e.code === 'signup_disabled' || e.code === 'otp_disabled') return new ExamAuthError('auth_unavailable', e.status);
  if (e.name === 'TypeError' || e.name === 'AuthRetryableFetchError' || e.status === 0) return new ExamAuthError('network_error', e.status);
  return new ExamAuthError('request_failed', e.status);
}
function emailAddress(value: string) {
  const email = value.trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ExamAuthError('invalid_email');
  return email;
}

async function makeProvider(config: ClientOptions): Promise<Provider> {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(config.url, config.key, {
    auth: { storageKey: config.storageKey, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  return Object.assign(client.auth, {
    async studyRpc(userId: string, changes: Record<string, unknown>, signal?: AbortSignal) {
      const request = client.rpc('exam_sync_v1', { p_user_id: userId, p_changes: changes });
      const {data, error} = await (signal ? request.abortSignal(signal) : request);
      if (error) throw error;
      return data;
    },
  });
}

export function createExamAuth(config: Config, make = makeProvider) {
  const options = readConfig(config);
  let init: Promise<Provider> | undefined;
  function provider(): Promise<Provider> {
    if (!options) throw new ExamAuthError('auth_not_configured');
    if (!init) init = make(options).catch((e: unknown) => { init = undefined; throw safeError(e); });
    return init;
  }
  async function run<T>(fn: (p: Provider) => Promise<T>): Promise<T> {
    try { return await fn(await provider()); } catch (e) { throw safeError(e); }
  }
  return {
    isConfigured: () => Boolean(options),
    studyScope: () => options?.storageKey.replace(/:auth-v1$/, ':study-v1') ?? null,
    async syncStudy(userId: string, changes: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
      const {studyRpc} = await provider();
      if (!studyRpc) throw new ExamAuthError('request_failed');
      return studyRpc(userId, changes, signal);
    },
    async getSession(): Promise<ExamSession | null> {
      if (!options) return null;
      return run(async p => { const {data, error} = await p.getSession(); if (error) throw error; return publicSession(data.session); });
    },
    async sendCode(value: string): Promise<void> {
      const email = emailAddress(value);
      return run(async p => {
        const {error} = await p.signInWithOtp({ email, options: { shouldCreateUser: true } });
        if (error) throw error;
      });
    },
    async verifyCode(value: string, token: string): Promise<ExamSession> {
      const email = emailAddress(value);
      if (!/^[0-9]{6}$/.test(token)) throw new ExamAuthError('invalid_code');
      return run(async p => {
        const {data, error} = await p.verifyOtp({ email, token, type: 'email' });
        if (error) throw error;
        const session = publicSession(data.session);
        if (!session) throw new ExamAuthError('request_failed');
        return session;
      });
    },
    async signOut(): Promise<void> {
      return run(async p => {
        const {error} = await p.signOut({ scope: 'local' });
        if (error) throw error;
      });
    },
    subscribe(callback: (session: ExamSession | null) => void): () => void {
      let active = true;
      let unsubscribe: (() => void) | undefined;
      // Do not call application code under GoTrue's auth lock.
      const emit = (session: ExamSession | null) => queueMicrotask(() => { if (active) callback(session); });
      if (!options) emit(null);
      else void provider().then(p => {
        if (!active) return;
        const {data} = p.onAuthStateChange((_event, session) => { emit(publicSession(session)); });
        unsubscribe = () => data.subscription.unsubscribe();
      }).catch(() => { if (active) emit(null); });
      return () => { active = false; unsubscribe?.(); };
    },
  };
}

export const examAuth = createExamAuth({
  url: import.meta.env?.VITE_EXAM_SUPABASE_URL,
  publishableKey: import.meta.env?.VITE_EXAM_SUPABASE_PUBLISHABLE_KEY,
  path: typeof location === 'undefined' ? '' : location.pathname,
});
