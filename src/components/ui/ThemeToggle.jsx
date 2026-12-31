import { BookOpen, Moon, Sun } from 'lucide-react';
import { IconButton } from './IconButton.jsx';
import {
  THEMES,
  getNextTheme,
  useSettings,
} from '../../settings/SettingsProvider.jsx';
import { cn } from '../../utils/cn.js';

const THEME_ICONS = {
  light: Sun,
  sepia: BookOpen,
  dark: Moon,
};

export function ThemeToggle({ className, showLabel = false }) {
  const { settings, resolvedTheme, setTheme } = useSettings();
  const current = settings.theme === 'system' ? resolvedTheme : settings.theme;
  const nextTheme = getNextTheme(settings.theme, resolvedTheme);
  const nextLabel = THEMES[nextTheme].label;
  const currentLabel = settings.theme === 'system'
    ? `${THEMES[resolvedTheme].label} (system)`
    : THEMES[current].label;
  const Icon = THEME_ICONS[current] ?? Sun;

  return (
    <IconButton
      label={`Switch to ${nextLabel} theme`}
      title={`Theme: ${currentLabel} — switch to ${nextLabel}`}
      className={cn('theme-toggle', `theme-toggle--${current}`, className)}
      onClick={() => setTheme(nextTheme)}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      {showLabel ? <span className="theme-toggle__label">{currentLabel}</span> : null}
    </IconButton>
  );
}
