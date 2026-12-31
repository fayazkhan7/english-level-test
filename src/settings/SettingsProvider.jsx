import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from '../services/storageService.js';

export const SETTINGS_STORAGE_KEY = STORAGE_KEYS.settings;
export const THEME_STORAGE_KEY = SETTINGS_STORAGE_KEY;
export const THEME_IDS = ['light', 'dark', 'sepia', 'system'];

export const THEMES = {
  light: {
    id: 'light',
    label: 'Light',
    description: 'Warm paper, deep ink, and a vivid vermilion accent.',
    colorScheme: 'light',
    dataTheme: 'daylight',
    themeColor: '#f5f0e6',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    description: 'Deep ink canvas with warm paper type and ember accents.',
    colorScheme: 'dark',
    dataTheme: 'midnight',
    themeColor: '#0d0e13',
  },
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    description: 'Parchment tones with umber ink and a burnt-sienna accent.',
    colorScheme: 'light',
    dataTheme: 'sepia',
    themeColor: '#ecdfc6',
  },
  system: {
    id: 'system',
    label: 'System',
    description: 'Follow your device appearance setting.',
    colorScheme: 'system',
    dataTheme: null,
    themeColor: null,
  },
};

export const VISUAL_THEME_IDS = ['light', 'sepia', 'dark'];
export const THEME_DATA_ATTRIBUTES = {
  light: 'daylight',
  dark: 'midnight',
  sepia: 'sepia',
};

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'system',
  animations: true,
  timerMode: 'standard',
});

function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    theme: THEME_IDS.includes(raw.theme) ? raw.theme : DEFAULT_SETTINGS.theme,
    animations: typeof raw.animations === 'boolean' ? raw.animations : DEFAULT_SETTINGS.animations,
    timerMode: raw.timerMode === 'extended' ? 'extended' : 'standard',
  };
}

export function loadSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return normalizeSettings(JSON.parse(raw));
    // One-time migration from the previous theme key.
    const legacyTheme = window.localStorage.getItem(LEGACY_STORAGE_KEYS.theme);
    if (legacyTheme === 'daylight' || legacyTheme === 'midnight') {
      return normalizeSettings({ ...DEFAULT_SETTINGS, theme: legacyTheme === 'midnight' ? 'dark' : 'light' });
    }
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
  return { ...DEFAULT_SETTINGS };
}

export function getSystemPrefersDark() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
}

export function resolveTheme(theme, systemPrefersDark = getSystemPrefersDark()) {
  if (theme === 'light' || theme === 'dark' || theme === 'sepia') return theme;
  return systemPrefersDark ? 'dark' : 'light';
}

export function getNextTheme(theme, resolvedTheme = resolveTheme(theme)) {
  const current = theme === 'system' ? resolvedTheme : theme;
  const index = VISUAL_THEME_IDS.indexOf(current);
  return VISUAL_THEME_IDS[(index + 1) % VISUAL_THEME_IDS.length];
}

function applyToDocument(settings, systemPrefersDark) {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(settings.theme, systemPrefersDark);
  const info = THEMES[resolved];
  document.documentElement.dataset.theme = THEME_DATA_ATTRIBUTES[resolved];
  document.documentElement.dataset.themePreference = settings.theme;
  document.documentElement.dataset.motion = settings.animations ? 'full' : 'reduced';
  document.documentElement.style.colorScheme = info.colorScheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', info.themeColor);
}

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  resolvedTheme: 'light',
  updateSettings: () => {},
  setTheme: () => {},
  setAnimations: () => {},
  setTimerMode: () => {},
  resetSettings: () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);
  const [systemPrefersDark, setSystemPrefersDark] = useState(getSystemPrefersDark);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => setSystemPrefersDark(Boolean(event.matches));
    setSystemPrefersDark(Boolean(query.matches));
    if (query.addEventListener) {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    query.addListener?.(handleChange);
    return () => query.removeListener?.(handleChange);
  }, []);

  useEffect(() => {
    applyToDocument(settings, systemPrefersDark);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage failures; settings still apply for this session.
    }
  }, [settings, systemPrefersDark]);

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
    resolvedTheme: resolveTheme(settings.theme, systemPrefersDark),
    updateSettings,
    setTheme,
    setAnimations,
    setTimerMode,
    resetSettings,
  }), [settings, systemPrefersDark, updateSettings, setTheme, setAnimations, setTimerMode, resetSettings]);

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
    isDark: resolvedTheme === 'dark',
    setTheme,
  };
}
