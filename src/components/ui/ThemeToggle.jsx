import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Droplets, Moon, Sun } from 'lucide-react';
import {
  THEMES,
  VISUAL_THEME_IDS,
  useSettings,
} from '../../settings/SettingsProvider.jsx';

const THEME_ICONS = {
  white: Sun,
  black: Moon,
  blue: Droplets,
};

export function ThemeToggle({ className = '', showLabel = false }) {
  const { settings, setTheme } = useSettings();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();
  const current = THEMES[settings.theme] ?? THEMES.white;
  const Icon = THEME_ICONS[current.id] ?? Sun;

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const chooseTheme = (themeId) => {
    setTheme(themeId);
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className={`theme-selector ${className}`.trim()} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="theme-selector__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Theme: ${current.label}. Choose theme`}
        title={`Theme: ${current.label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="theme-selector__icon" aria-hidden="true">
          <Icon size={17} />
        </span>
        <span className="theme-selector__label">{showLabel ? `Theme: ${current.label}` : current.label}</span>
        <ChevronDown size={14} aria-hidden="true" className="theme-selector__chevron" />
      </button>

      {open ? (
        <div id={menuId} className="theme-selector__menu" role="listbox" aria-label="Theme">
          {VISUAL_THEME_IDS.map((themeId) => {
            const theme = THEMES[themeId];
            const OptionIcon = THEME_ICONS[themeId];
            const selected = settings.theme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                role="option"
                aria-selected={selected}
                className={`theme-selector__option ${selected ? 'theme-selector__option--active' : ''}`.trim()}
                onClick={() => chooseTheme(themeId)}
              >
                <span className={`theme-selector__swatch theme-selector__swatch--${themeId}`} aria-hidden="true" />
                <OptionIcon size={15} aria-hidden="true" className="theme-selector__option-icon" />
                <span className="theme-selector__option-label">{theme.label}</span>
                {selected ? <Check size={15} aria-hidden="true" className="theme-selector__check" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
