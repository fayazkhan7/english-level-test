import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from '../services/storageService.js';

export const SETTINGS_STORAGE_KEY = STORAGE_KEYS.settings;
export const THEME_STORAGE_KEY = SETTINGS_STORAGE_KEY;
export const THEME_IDS = ['white', 'black', 'blue'];

export const THEMES = {
  white: {
    id: 'white',
    label: 'White',
    description: 'Clean white surfaces, dark ink, and a calm blue accent.',
    colorScheme: 'light',
    dataTheme: 'white',
    themeColor: '#f6f7f9',
  },
  black: {
    id: 'black',
    label: 'Black',
    description: 'Near-black surfaces, crisp light ink, and a calm blue accent.',
    colorScheme: 'dark',
    dataTheme: 'black',
    themeColor: '#0b0c0f',
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    description: 'Blue-tinted surfaces, deep navy ink, and a cobalt accent.',
    colorScheme: 'light',
    dataTheme: 'blue',
    themeColor: '#eaf1fc',
  },
};

export const VISUAL_THEME_IDS = ['white', 'black', 'blue'];
export const THEME_DATA_ATTRIBUTES = {
  white: 'white',
  black: 'black',
  blue: 'blue',
};

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'white',
  animations: true,
  timerMode: 'standard',
});

const LEGACY_THEME_MAP = {
  light: 'white',
  daylight: 'white',
  sepia: 'white',
  dark: 'black',
  midnight: 'black',
  blue: 'blue',
  white: 'white',
  black: 'black',
};

export function getSystemPrefersDark() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
}

export function migrateTheme(value, systemPrefersDark = getSystemPrefersDark()) {
  if (value === 'system') return systemPrefersDark ? 'black' : 'white';
  return LEGACY_THEME_MAP[value] ?? DEFAULT_SETTINGS.theme;
}

export function resolveTheme(theme, systemPrefersDark = getSystemPrefersDark()) {
  if (THEME_IDS.includes(theme)) return theme;
  return migrateTheme(theme, systemPrefersDark);
}

export function getNextTheme(theme) {
  const current = resolveTheme(theme);
  const index = VISUAL_THEME_IDS.indexOf(current);
  return VISUAL_THEME_IDS[(index + 1) % VISUAL_THEME_IDS.length];
}

function normalizeSettings(raw, systemPrefersDark = getSystemPrefersDark()) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    theme: resolveTheme(raw.theme, systemPrefersDark),
    animations: typeof raw.animations === 'boolean' ? raw.animations : DEFAULT_SETTINGS.animations,
    timerMode: raw.timerMode === 'extended' ? 'extended' : 'standard',
  };
}

export function loadSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  const systemPrefersDark = getSystemPrefersDark();
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return normalizeSettings(JSON.parse(raw), systemPrefersDark);
    // One-time migration from the previous standalone theme key.
    const legacyTheme = window.localStorage.getItem(LEGACY_STORAGE_KEYS.theme);
    if (legacyTheme) {
      return normalizeSettings({ ...DEFAULT_SETTINGS, theme: legacyTheme }, systemPrefersDark);
    }
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
  return { ...DEFAULT_SETTINGS };
}

function applyToDocument(settings) {
  if (typeof document === 'undefined') return;
  const theme = THEMES[settings.theme] ?? THEMES[DEFAULT_SETTINGS.theme];
  document.documentElement.dataset.theme = theme.dataTheme;
  document.documentElement.dataset.themePreference = theme.id;
  document.documentElement.dataset.motion = settings.animations ? 'full' : 'reduced';
  document.documentElement.style.colorScheme = theme.colorScheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.themeColor);
}

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  resolvedTheme: DEFAULT_SETTINGS.theme,
  updateSettings: () => {},
  setTheme: () => {},
  setAnimations: () => {},
  setTimerMode: () => {},
  resetSettings: () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    applyToDocument(settings);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage failures; settings still apply for this session.
    }
  }, [settings]);

  const updateSettings = useCallback((patch) => {
    setSettings((current) => normalizeSettings({ ...current, ...patch }));
  }, []);

  const setTheme = useCallback((theme) => {
    if (THEME_IDS.includes(theme)) updateSettings({ theme });
  }, [updateSettings]);

  const setAnimations = useCallback((animations) => {
    updateSettings({ animations: Boolean(animations) });
  }, [updateSettings]);

  const setTimerMode = useCallback((timerMode) => {
    if (timerMode === 'standard' || timerMode === 'extended') updateSettings({ timerMode });
  }, [updateSettings]);

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  const value = useMemo(() => ({
    settings,
    resolvedTheme: settings.theme,
    updateSettings,
    setTheme,
    setAnimations,
    setTimerMode,
    resetSettings,
  }), [settings, updateSettings, setTheme, setAnimations, setTimerMode, resetSettings]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}

// Backwards-compatible hook name used by small UI primitives.
export function useTheme() {
  const { settings, resolvedTheme, setTheme } = useSettings();
  return {
    theme: resolvedTheme,
    preference: settings.theme,
    isDark: resolvedTheme === 'black',
    setTheme,
  };
}
