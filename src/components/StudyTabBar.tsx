import { HugeiconsIcon } from '@hugeicons/react';
import { BookOpen01Icon, CheckListIcon, File02Icon, FlashIcon } from '@hugeicons/core-free-icons';
import { GlassTabBar, type GlassTabBarItem } from './liquid-glass/glass-tab-bar';

function getModeIcon(mode: string) {
  switch (mode) {
    case 'notes':
    case 'theory':
      return <HugeiconsIcon icon={BookOpen01Icon} />;
    case 'cards':
    case 'trainer':
    case 'trainers':
      return <HugeiconsIcon icon={FlashIcon} />;
    case 'cheat':
      return <HugeiconsIcon icon={CheckListIcon} />;
    case 'log':
    case 'gaps':
      return <HugeiconsIcon icon={File02Icon} />;
    default:
      return <HugeiconsIcon icon={CheckListIcon} />;
  }
}

export function modeTab({ value, label }: { value: string; label: string }) {
  return { value, label, icon: getModeIcon(value) };
}

interface StudyTabBarProps {
  'aria-label': string;
  items: GlassTabBarItem<string>[];
  value: string;
  onValueChange: (value: string) => void;
}

export function StudyTabBar(props: StudyTabBarProps) {
  return (
    <GlassTabBar
      {...props}
      className="study-tabbar shrink-0"
      style={{ width: `min(${props.items.length * 72 + 16}px, calc(100vw - 16px))` }}
    />
  );
}
