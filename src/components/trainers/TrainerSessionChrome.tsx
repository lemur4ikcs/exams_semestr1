import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { GlassButton } from '@/components/liquid-glass';

interface SessionProgressHeaderProps {
  current: number;
  total: number;
  correctCount: number;
  label: string;
  onExit?: () => void;
}

export function SessionProgressHeader({
  current,
  total,
  correctCount,
  label,
  onExit,
}: SessionProgressHeaderProps) {
  const safeTotal = Math.max(1, total);
  const pct = Math.min(100, Math.round((current / safeTotal) * 100));

  return (
    <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] px-4 py-3.5 shadow-[var(--sheet-shadow)] sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[var(--ink-secondary)]">
            {label}
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs">
            <span className="tabular font-bold text-[var(--ink-primary)]">
              Задание {Math.min(current + 1, safeTotal)} из {safeTotal}
            </span>
            <span className="tabular font-semibold text-[var(--success)]">
              Верно: {correctCount}
            </span>
          </div>
        </div>

        {onExit && (
          <GlassButton
            size="sm"
            aria-label="Завершить раунд"
            icon={<HugeiconsIcon icon={Cancel01Icon} />}
            className="w-8 shrink-0 !px-0"
            onClick={onExit}
          />
        )}
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface SessionSummaryCardProps {
  title: string;
  correctCount: number;
  totalCount: number;
  missedCount: number;
  onRetryMissed?: () => void;
  onRestart: () => void;
  onBackToSetup?: () => void;
}

export function SessionSummaryCard({
  title,
  correctCount,
  totalCount,
  missedCount,
  onRetryMissed,
  onRestart,
  onBackToSetup,
}: SessionSummaryCardProps) {
  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  return (
    <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-sheet)] p-6 text-center shadow-[var(--sheet-shadow)] sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={26} />
      </div>

      <p className="mt-3 text-xs font-semibold text-[var(--ink-secondary)]">{title}</p>
      <div className="tabular type-display mt-1 text-4xl font-bold text-[var(--ink-primary)]">
        {correctCount} / {totalCount}
      </div>
      <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
        Точность <strong className="tabular text-[var(--ink-primary)]">{pct}%</strong>
        {missedCount > 0
          ? ` · Ошибок на повторение: ${missedCount} (добавлены в список на главном экране)`
          : ' · Отличный результат без ошибок'}
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {missedCount > 0 && onRetryMissed && (
          <GlassButton
            size="md"
            material="tinted"
            className="bg-[#a34800] text-white"
            iconPosition="start"
            icon={<HugeiconsIcon icon={RefreshIcon} />}
            onClick={onRetryMissed}
          >
            Отработать ошибки ({missedCount})
          </GlassButton>
        )}

        <GlassButton
          size="md"
          material="tinted"
          className="bg-[#0071e3] text-white"
          iconPosition="start"
          icon={<HugeiconsIcon icon={RefreshIcon} />}
          onClick={onRestart}
        >
          Новый раунд
        </GlassButton>

        {onBackToSetup && (
          <GlassButton size="md" onClick={onBackToSetup}>
            К настройкам
          </GlassButton>
        )}
      </div>
    </div>
  );
}
