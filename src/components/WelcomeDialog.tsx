import { useCallback, useEffect, useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookOpen01Icon,
  Cancel01Icon,
  CloudSavingDone01Icon,
  Mail01Icon,
} from '@hugeicons/core-free-icons';
import { ExamAccountPanel } from '@/components/ExamAccountPanel';
import { toast } from '@/components/liquid-glass/glass-toast';
import { shouldShowWelcome, welcomeSeenKey } from '@/lib/welcomeState';
import { useStudySyncStatus } from '@/store/useStudyStore';

function readSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSeen(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Ignore storage failures in private browsing mode.
  }
}

export function WelcomeDialog() {
  const titleId = useId();
  const reduced = useReducedMotion();
  const { accountEmail, authResolved } = useStudySyncStatus();
  const storageKey = welcomeSeenKey(
    typeof location === 'undefined' ? '' : location.pathname,
  );

  const [seen, setSeen] = useState<boolean>(() => readSeen(storageKey));
  const [step, setStep] = useState<'intro' | 'email'>('intro');

  const markSeen = useCallback(() => {
    writeSeen(storageKey);
    setSeen(true);
    setStep('intro');
  }, [storageKey]);

  // Signed-in users already have an account; mark seen and never interrupt them.
  useEffect(() => {
    if (accountEmail && !seen) {
      markSeen();
    }
  }, [accountEmail, seen, markSeen]);

  const open = shouldShowWelcome({ seen, authResolved, accountEmail });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        markSeen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, markSeen]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? undefined : { opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
        >
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{
              duration: reduced ? 0 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="apple-scroll relative max-h-[calc(100dvh-24px)] w-full max-w-md overflow-y-auto rounded-[26px] border border-[var(--border-strong)] bg-[var(--surface-sheet)] p-5 text-[var(--ink-primary)] shadow-2xl sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-sm">
                  <HugeiconsIcon
                    icon={step === 'email' ? Mail01Icon : BookOpen01Icon}
                    size={22}
                  />
                </span>
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="type-title text-lg font-semibold leading-snug text-[var(--ink-primary)] sm:text-xl"
                  >
                    {step === 'email' ? 'Вход по почте' : 'Добро пожаловать!'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    Экзамены, первый семестр
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Закрыть приветственное окно"
                onClick={markSeen}
                className="apple-press flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} />
              </button>
            </div>

            {step === 'intro' ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/60 p-3.5 sm:p-4">
                  <div className="flex items-start gap-2.5">
                    <HugeiconsIcon
                      icon={CloudSavingDone01Icon}
                      size={19}
                      className="mt-0.5 shrink-0 text-[var(--accent-ink)]"
                    />
                    <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                      <strong>При входе по почте весь прогресс сохраняется</strong> — изученные билеты, отметки «Повторить», результаты тренажёров и расписание будут доступны на телефоне и компьютере.
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Пароль не нужен: пришлём одноразовый код на почту. Если хотите сначала осмотреться, можно продолжить как гость и войти позже в настройках.
                </p>

                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('email')}
                    className="apple-press flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0071e3] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#005fc4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <HugeiconsIcon icon={Mail01Icon} size={18} />
                    <span>Войти по почте</span>
                  </button>

                  <button
                    type="button"
                    onClick={markSeen}
                    className="apple-press flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    Продолжить как гость
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2">
                <ExamAccountPanel
                  backLabel="‹ Назад"
                  onBack={() => setStep('intro')}
                  onSignedIn={(email) => {
                    markSeen();
                    toast.success(`Вы вошли как ${email} — прогресс сохраняется`);
                  }}
                />
                <div className="mt-3 border-t border-[var(--border-hairline)] pt-3 text-center">
                  <button
                    type="button"
                    onClick={markSeen}
                    className="min-h-10 cursor-pointer rounded-lg px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  >
                    Продолжить как гость
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
