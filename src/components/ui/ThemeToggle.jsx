import { Moon, Sun } from 'lucide-react';
import { IconButton } from './IconButton.jsx';
import { useSettings } from '../../settings/SettingsProvider.jsx';
import { cn } from '../../utils/cn.js';

export function ThemeToggle({ className, showLabel = false }) {
  const { resolvedTheme, setTheme } = useSettings();
  const isDark = resolvedTheme === 'dark';
  const nextTheme = isDark ? 'light' : 'dark';
  const nextLabel = isDark ? 'Light' : 'Dark';

  return (
    <IconButton
      label={`Switch to ${nextLabel} theme`}
      title={`Theme: ${isDark ? 'Dark' : 'Light'} — switch to ${nextLabel}`}
      className={cn('theme-toggle', isDark && 'theme-toggle--night', className)}
      onClick={() => setTheme(nextTheme)}
      aria-pressed={isDark}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {isDark ? <Moon size={18} /> : <Sun size={18} />}
      </span>
      {showLabel ? <span className="theme-toggle__label">{isDark ? 'Dark' : 'Light'}</span> : null}
    </IconButton>
  );
}
