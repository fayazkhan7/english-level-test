import { describe, expect, test } from 'vitest';
import {
  LEGACY_STORAGE_KEYS,
  MAX_HISTORY_ENTRIES,
  STORAGE_KEYS,
  clearDraft,
  clearHistory,
  deleteHistoryEntry,
  getAttemptVersions,
  getHistoryEntry,
  loadDraft,
  loadHistory,
  loadLastResult,
  recordAttemptVersion,
  saveDraft,
  saveHistoryEntry,
  saveLastResult,
} from '../src/services/storageService.js';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  resolveTheme,
} from '../src/settings/SettingsProvider.jsx';

function makeEntry(overrides = {}) {
  return {
    id: 'result-1',
    submittedAt: '2026-01-15T10:00:00.000Z',
    version: 2,
    durationSeconds: 420,
    estimatedLevel: 'B1',
    percentage: 72.5,
    overallAccuracy: 0.725,
    correct: 36,
    incorrect: 10,
    unanswered: 4,
    answered: 46,
    ielts: { available: true, range: { min: 4.0, max: 5.0 }, band: 4.5 },
    perQuestion: Array.from({ length: 50 }, (_, index) => ({ index })),
    ...overrides,
  };
}

describe('Lingua versioned storage', () => {
  test('uses Lingua-prefixed versioned keys', () => {
    expect(STORAGE_KEYS.history).toBe('lingua:history:v1');
    expect(STORAGE_KEYS.draft).toBe('lingua:draft:v1');
    expect(STORAGE_KEYS.lastResult).toBe('lingua:last-result:v1');
    expect(STORAGE_KEYS.settings).toBe('lingua:settings:v1');
    expect(STORAGE_KEYS.attempts).toBe('lingua:attempt-versions:v1');
    expect(STORAGE_KEYS.sidebar).toBe('lingua:sidebar:v1');
    expect(SETTINGS_STORAGE_KEY).toBe(STORAGE_KEYS.settings);
  });

  test('saves, orders, deduplicates and limits history', () => {
    expect(loadHistory()).toEqual([]);
    expect(saveHistoryEntry(makeEntry({ id: 'a' }))).toBe(true);
    expect(saveHistoryEntry(makeEntry({ id: 'b' }))).toBe(true);
    expect(loadHistory().map((entry) => entry.id)).toEqual(['b', 'a']);

    // Re-saving the same id replaces the record rather than duplicating it.
    saveHistoryEntry(makeEntry({ id: 'a', percentage: 80 }));
    expect(loadHistory().map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(getHistoryEntry('a').percentage).toBe(80);

    for (let index = 0; index < MAX_HISTORY_ENTRIES + 5; index += 1) {
      saveHistoryEntry(makeEntry({ id: `bulk-${index}` }));
    }
    const history = loadHistory();
    expect(history).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(history[0].id).toBe(`bulk-${MAX_HISTORY_ENTRIES + 4}`);
  });

  test('ignores malformed history entries and corrupted JSON', () => {
    window.localStorage.setItem(STORAGE_KEYS.history, '{not json');
    expect(loadHistory()).toEqual([]);

    window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify([
      makeEntry({ id: 'valid' }),
      makeEntry({ id: 'valid' }),
      { id: 'too-short', perQuestion: [], percentage: 10 },
      { id: 'wrong-type', perQuestion: makeEntry().perQuestion, percentage: '70' },
      null,
    ]));
    const history = loadHistory();
    expect(history).toHaveLength(1);
    expect(history[0].id).toBe('valid');
  });

  test('deleteHistoryEntry and clearHistory update everything expected', () => {
    saveHistoryEntry(makeEntry({ id: 'a' }));
    saveHistoryEntry(makeEntry({ id: 'b' }));
    saveLastResult(makeEntry({ id: 'b' }));
    deleteHistoryEntry('a');
    expect(loadHistory().map((entry) => entry.id)).toEqual(['b']);

    clearHistory();
    expect(loadHistory()).toEqual([]);
    expect(loadLastResult()).toBeNull();
  });

  test('drafts must be in progress and contain 50 questions', () => {
    expect(loadDraft()).toBeNull();
    const draft = {
      examId: 'exam-1',
      status: 'in-progress',
      questions: Array.from({ length: 50 }, (_, index) => ({ id: `q-${index}` })),
    };
    expect(saveDraft(draft)).toBe(true);
    expect(loadDraft().examId).toBe('exam-1');
    expect(loadDraft().questions).toHaveLength(50);

    saveDraft({ ...draft, status: 'submitted' });
    expect(loadDraft()).toBeNull();

    saveDraft({ ...draft, questions: draft.questions.slice(0, 2) });
    expect(loadDraft()).toBeNull();

    saveDraft(draft);
    clearDraft();
    expect(loadDraft()).toBeNull();
  });

  test('attempt version counters persist and increment', () => {
    expect(getAttemptVersions()).toEqual({});
    expect(recordAttemptVersion(3)).toEqual({ 3: 1 });
    expect(recordAttemptVersion(3)).toEqual({ 3: 2 });
    expect(recordAttemptVersion(1)).toEqual({ 1: 1, 3: 2 });
    expect(getAttemptVersions()).toEqual({ 1: 1, 3: 2 });
  });

  test('migrates legacy English Level Test keys to Lingua keys', () => {
    const legacyHistory = [makeEntry({ id: 'legacy-entry' })];
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.history, JSON.stringify(legacyHistory));
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.lastResult, JSON.stringify(legacyHistory[0]));
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.attempts, JSON.stringify({ 2: 4 }));
    const legacyDraft = {
      examId: 'legacy-exam',
      status: 'in-progress',
      questions: Array.from({ length: 50 }, (_, index) => ({ id: `legacy-${index}` })),
    };
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.draft, JSON.stringify(legacyDraft));

    expect(loadHistory().map((entry) => entry.id)).toEqual(['legacy-entry']);
    expect(loadLastResult().id).toBe('legacy-entry');
    expect(getAttemptVersions()).toEqual({ 2: 4 });
    expect(loadDraft().examId).toBe('legacy-exam');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.history))[0].id).toBe('legacy-entry');
  });
});

describe('settings persistence', () => {
  test('loads defaults and normalizes invalid stored values', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      theme: 'neon',
      animations: 'yes',
      timerMode: 'warp',
    }));
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);

    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      theme: 'dark',
      animations: false,
      timerMode: 'extended',
    }));
    expect(loadSettings()).toEqual({ theme: 'black', animations: false, timerMode: 'extended' });

    for (const theme of ['white', 'black', 'blue']) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ theme }));
      expect(loadSettings().theme).toBe(theme);
    }
  });

  test('safely migrates every previous theme value to White, Black, or Blue', () => {
    const expected = {
      light: 'white',
      daylight: 'white',
      sepia: 'white',
      dark: 'black',
      midnight: 'black',
      system: 'white',
      white: 'white',
      black: 'black',
      blue: 'blue',
    };
    for (const [stored, migrated] of Object.entries(expected)) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ theme: stored }));
      expect(loadSettings().theme, `${stored} should migrate safely`).toBe(migrated);
    }
  });

  test('migrates the legacy theme key', () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.theme, 'midnight');
    expect(loadSettings().theme).toBe('black');

    window.localStorage.removeItem(LEGACY_STORAGE_KEYS.theme);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ theme: 'sepia' }));
    expect(loadSettings().theme).toBe('white');
  });

  test('resolves the old system theme to the nearest supported theme', () => {
    expect(resolveTheme('light', true)).toBe('white');
    expect(resolveTheme('dark', false)).toBe('black');
    expect(resolveTheme('system', true)).toBe('black');
    expect(resolveTheme('system', false)).toBe('white');
    expect(resolveTheme('sepia', true)).toBe('white');
    expect(resolveTheme('daylight', false)).toBe('white');
    expect(resolveTheme('blue', true)).toBe('blue');
  });
});
