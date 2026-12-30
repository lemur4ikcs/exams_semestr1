import { useId, useMemo, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  CustomerService01Icon,
  Delete02Icon,
  SlidersHorizontalIcon,
  ArrowRight01Icon,
  Mail01Icon,
} from '@hugeicons/core-free-icons';
import {
  GlassSlideToConfirm,
  GlassTabs,
} from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import {
  createAlertDialogController,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverDescription,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import { ExamAccountPanel } from '@/components/ExamAccountPanel';
import { toast } from '@/components/liquid-glass/glass-toast';
import { useSupport } from '@/components/SupportPopover';
import { SUBJECT_MAP } from '@/lib/datasets';
import { useStudyAppearance, useStudySyncStatus } from '@/store/useStudyStore';
import type { ThemePreference } from '@/types/study';

interface AppearancePopoverProps {
  className?: string;
  hasSupportButton?: boolean;
}

const THEME_OPTIONS = [
  { value: 'light', label: 'Светлая' },
  { value: 'system', label: 'Авто' },
  { value: 'dark', label: 'Тёмная' },
] as const;

export function AppearancePopover({ className, hasSupportButton }: AppearancePopoverProps) {
  const {
    route,
    themePref,
    setThemePref,
    fontSize,
    setFontSize,
    resetPhysicsProgress,
    resetGeometryProgress,
    resetCalculusProgress,
  } = useStudyAppearance();
  const { accountEmail } = useStudySyncStatus();

  const { setAnchor, openSupport } = useSupport();
  const supportRequested = useRef(false);
  const [accountView, setAccountView] = useState(false);
  const accountEntryId = useId();
  const backToSettings = () => {
    setAccountView(false);
    requestAnimationFrame(() => document.getElementById(accountEntryId)?.focus());
  };
  const resetDialog = useMemo(() => createAlertDialogController(), []);
  const activeSubjectMeta = route.view !== 'hub' ? SUBJECT_MAP[route.view] : null;

  const handleConfirmReset = async () => {
    if (route.view === 'physics') {
      resetPhysicsProgress();
      toast.success('Прогресс по физике сброшен');
    } else if (route.view === 'analytic-geometry') {
      resetGeometryProgress();
      toast.success('Прогресс по аналитической геометрии сброшен');
    } else if (route.view === 'calculus') {
      if (resetCalculusProgress()) toast.success('Прогресс по математическому анализу сброшен');
      else toast.error('Не удалось сбросить отметки по матану в этом браузере');
    } else {
      resetPhysicsProgress();
      resetGeometryProgress();
      if (resetCalculusProgress()) toast.success('Прогресс по всем предметам сброшен');
      else toast.error('Отметки по матану сбросить не удалось');
    }
    resetDialog.close({ returnValue: 'done' });
  };

  return (
    <>
      <GlassPopover
        onOpenChange={(open) => { if (!open) setAccountView(false); }}
        onOpenChangeComplete={(open) => {
          if (!open && supportRequested.current) {
            supportRequested.current = false;
            openSupport();
          }
        }}
      >
        <div ref={activeSubjectMeta && !hasSupportButton ? setAnchor : undefined} data-settings-anchor="" className="relative flex shrink-0">
          <GlassPopoverTrigger
            aria-label="Настройки: аккаунт, чтение и тема"
            className={className ? `w-12 !px-0 ${className}` : 'w-12 !px-0'}
          >
            <HugeiconsIcon icon={SlidersHorizontalIcon} />
          </GlassPopoverTrigger>
        </div>
        <GlassPopoverContent
          over="edge"
          side="bottom"
          align="end"
          className="w-[330px] max-w-[calc(100vw-24px)] p-4"
        >
          <div className="apple-scroll max-h-[calc(100dvh-96px)] overflow-y-auto overscroll-contain px-0.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <GlassPopoverTitle className="text-[15px] font-semibold">
                {accountView ? 'Аккаунт' : 'Настройки'}
              </GlassPopoverTitle>
              <GlassPopoverDescription className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {accountView ? 'Сайт для подготовки к экзамену' : 'Единые настройки для всех трёх предметов'}
              </GlassPopoverDescription>
            </div>
            <GlassPopoverClose aria-label="Закрыть настройки" className="min-h-11 w-11 !p-0">
              <HugeiconsIcon icon={Cancel01Icon} size={16} />
            </GlassPopoverClose>
          </div>

          {accountView ? <ExamAccountPanel onBack={backToSettings} /> : (
          <div className="mt-4 space-y-4">
            <button type="button" id={accountEntryId} onClick={() => setAccountView(true)}
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-left text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
              <HugeiconsIcon icon={Mail01Icon} size={20} className="shrink-0 text-[var(--accent-ink)]" />
              <span className="min-w-0 flex-1">
                {accountEmail ? (
                  <>
                    <span className="block truncate text-sm font-semibold" title={accountEmail}>
                      {accountEmail}
                    </span>
                    <span className="block text-xs text-[var(--ink-secondary)]">
                      Аккаунт · прогресс сохраняется
                    </span>
                  </>
                ) : (
                  <>
                    <span className="block text-sm font-semibold">Аккаунт</span>
                    <span className="block text-xs text-[var(--ink-secondary)]">Вход по коду из письма</span>
                  </>
                )}
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} className="shrink-0 text-[var(--ink-secondary)]" />
            </button>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-secondary)]">
                <span>Оформление</span>
                <span>
                  {themePref === 'system'
                    ? 'По системе'
                    : themePref === 'dark'
                      ? 'Тёмное'
                      : 'Светлое'}
                </span>
              </div>
              <GlassTabs
                aria-label="Выбор темы"
                size="sm"
                value={themePref}
                onValueChange={(v) => setThemePref(v as ThemePreference)}
                options={[...THEME_OPTIONS]}
              />
            </div>

            <div className="pt-1 [&_label]:leading-7 [&_label]:text-[length:var(--reading-font-size)]">
              <RangeSlider
                label="Размер текста (px)"
                min={14}
                max={22}
                step={0.5}
                value={fontSize}
                onChange={setFontSize}
              />
            </div>

            <GlassPopoverClose
              onClick={() => { supportRequested.current = true; }}
              className="min-h-11 w-full !bg-[var(--accent-soft)] text-[var(--accent-ink)]"
            >
              <HugeiconsIcon icon={CustomerService01Icon} />
              Техническая поддержка
            </GlassPopoverClose>

            <div className="border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                className="apple-press flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#cc0014] px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#b00011] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cc0014]"
                onClick={() => {
                  resetDialog.open();
                }}
              >
                <HugeiconsIcon icon={Delete02Icon} size={15} />
                <span>
                  {activeSubjectMeta
                    ? `Сбросить прогресс (${activeSubjectMeta.shortTitle})`
                    : 'Сбросить весь прогресс'}
                </span>
              </button>
            </div>
          </div>
          )}
          </div>
        </GlassPopoverContent>
      </GlassPopover>

      <GlassDialog alert controller={resetDialog}>
        <GlassDialogContent>
          <GlassDialogTitle>
            {activeSubjectMeta
              ? `Сбросить отметки по предмету «${activeSubjectMeta.title}»?`
              : 'Сбросить прогресс по всем предметам?'}
          </GlassDialogTitle>
          <GlassDialogDescription>
            Изученные билеты и статистика тренажёров будут очищены без возможности восстановления.
          </GlassDialogDescription>
          <div className="my-3">
            <GlassSlideToConfirm
              size="sm"
              pendingLabel="Сбрасываем…"
              successLabel="Сброшено"
              fillClassName="bg-[#cc0014]"
              onConfirm={handleConfirmReset}
            >
              Сдвиньте для сброса
            </GlassSlideToConfirm>
          </div>
          <GlassDialogFooter>
            <GlassDialogClose>Отмена</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
}
