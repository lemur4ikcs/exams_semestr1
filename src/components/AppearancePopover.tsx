import { useMemo } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  Delete02Icon,
  SlidersHorizontalIcon,
} from '@hugeicons/core-free-icons';
import {
  GlassButton,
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
import { toast } from '@/components/liquid-glass/glass-toast';
import { SUBJECT_MAP } from '@/lib/datasets';
import { useStudy } from '@/store/useStudyStore';
import type { ThemePreference } from '@/types/study';

interface AppearancePopoverProps {
  className?: string;
}

const THEME_OPTIONS = [
  { value: 'light', label: 'Светлая' },
  { value: 'system', label: 'Авто' },
  { value: 'dark', label: 'Тёмная' },
] as const;

export function AppearancePopover({ className }: AppearancePopoverProps) {
  const {
    route,
    themePref,
    setThemePref,
    fontSize,
    setFontSize,
    resetPhysicsProgress,
    resetGeometryProgress,
    resetCalculusProgress,
  } = useStudy();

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
      resetCalculusProgress();
      toast.success('Прогресс по матанализу сброшен');
    } else {
      resetPhysicsProgress();
      resetGeometryProgress();
      resetCalculusProgress();
      toast.success('Прогресс по всем предметам сброшен');
    }
    resetDialog.close({ returnValue: 'done' });
  };

  return (
    <>
      <GlassPopover>
        <GlassPopoverTrigger
          aria-label="Настройки чтения и темы"
          className={className ? `w-12 !px-0 ${className}` : 'w-12 !px-0'}
        >
          <HugeiconsIcon icon={SlidersHorizontalIcon} />
        </GlassPopoverTrigger>
        <GlassPopoverContent
          over="edge"
          side="bottom"
          align="end"
          className="w-[310px] max-w-[calc(100vw-24px)] p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <GlassPopoverTitle className="text-[15px] font-semibold">
                Вид и чтение
              </GlassPopoverTitle>
              <GlassPopoverDescription className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Единые настройки для всех трёх предметов
              </GlassPopoverDescription>
            </div>
            <GlassPopoverClose aria-label="Закрыть настройки" className="h-8 w-8 !p-0">
              <HugeiconsIcon icon={Cancel01Icon} size={16} />
            </GlassPopoverClose>
          </div>

          <div className="mt-4 space-y-4">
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

            <div className="pt-1">
              <RangeSlider
                label="Размер текста (px)"
                min={14}
                max={21}
                step={0.5}
                value={fontSize}
                onChange={setFontSize}
              />
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-3">
              <GlassButton
                size="sm"
                material="tinted"
                className="w-full justify-center bg-red-600/90 text-white"
                icon={<HugeiconsIcon icon={Delete02Icon} />}
                onClick={() => {
                  resetDialog.open();
                }}
              >
                {activeSubjectMeta
                  ? `Сбросить прогресс (${activeSubjectMeta.shortTitle})`
                  : 'Сбросить весь прогресс'}
              </GlassButton>
            </div>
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
              fillClassName="bg-red-600"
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
