export const STORAGE_KEYS = {
  history: 'lingua:history:v1',
  draft: 'lingua:draft:v1',
  lastResult: 'lingua:last-result:v1',
  attempts: 'lingua:attempt-versions:v1',
  settings: 'lingua:settings:v1',
  sidebar: 'lingua:sidebar:v1',
};

export const LEGACY_STORAGE_KEYS = {
  history: 'english-level-test:history:v1',
  draft: 'english-level-test:draft:v1',
  lastResult: 'english-level-test:last-result:v1',
  attempts: 'english-level-test:attempt-versions:v1',
  theme: 'english-level-test:theme:v1',
};

export const MAX_HISTORY_ENTRIES = 50;

function safeStorage() {
  try {
    if (typeof window === 'undefined') return null;
    const testKey = '__lingua_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const storage = safeStorage();
    if (!storage) return fallback;
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    const storage = safeStorage();
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key) {
  try {
    const storage = safeStorage();
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function migrateKey(newKey, legacyKey, fallback) {
  const current = readJson(newKey, null);
  if (current !== null) return current;
  const legacy = readJson(legacyKey, null);
  if (legacy === null) return fallback;
  writeJson(newKey, legacy);
  return legacy;
}

function normalizeHistory(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (!Array.isArray(entry.perQuestion) || entry.perQuestion.length !== 50) return null;
  if (typeof entry.percentage !== 'number' || !Number.isFinite(entry.percentage)) return null;
  if (typeof entry.id !== 'string' || !entry.id) return null;
  return entry;
}

export function loadHistory() {
  const history = migrateKey(STORAGE_KEYS.history, LEGACY_STORAGE_KEYS.history, []);
  if (!Array.isArray(history)) return [];
  const seen = new Set();
  const normalized = [];
  for (const entry of history) {
    const valid = normalizeHistory(entry);
    if (!valid || seen.has(valid.id)) continue;
    seen.add(valid.id);
    normalized.push(valid);
  }
  return normalized.slice(0, MAX_HISTORY_ENTRIES);
}

export function saveHistoryEntry(entry) {
  if (!normalizeHistory(entry)) return false;
  const history = loadHistory();
  const withoutCurrent = history.filter((item) => item.id !== entry.id);
  const next = [entry, ...withoutCurrent].slice(0, MAX_HISTORY_ENTRIES);
  return writeJson(STORAGE_KEYS.history, next);
}

export function getHistoryEntry(id) {
  if (!id) return null;
  return loadHistory().find((entry) => entry.id === id) ?? null;
}

export function deleteHistoryEntry(id) {
  const history = loadHistory();
  return writeJson(
    STORAGE_KEYS.history,
    history.filter((entry) => entry.id !== id),
  );
}

export function clearHistory() {
  const cleared = writeJson(STORAGE_KEYS.history, []);
  removeKey(STORAGE_KEYS.lastResult);
  return cleared;
}

export function saveDraft(attempt) {
  return writeJson(STORAGE_KEYS.draft, attempt);
}

export function loadDraft() {
  const draft = migrateKey(STORAGE_KEYS.draft, LEGACY_STORAGE_KEYS.draft, null);
  if (!draft || !Array.isArray(draft.questions) || draft.questions.length !== 50) return null;
  if (draft.status !== 'in-progress') return null;
  return draft;
}

export function clearDraft() {
  return removeKey(STORAGE_KEYS.draft);
}

export function saveLastResult(result) {
  return writeJson(STORAGE_KEYS.lastResult, result);
}

export function loadLastResult() {
  return migrateKey(STORAGE_KEYS.lastResult, LEGACY_STORAGE_KEYS.lastResult, null);
}

export function getAttemptVersions() {
  const raw = migrateKey(STORAGE_KEYS.attempts, LEGACY_STORAGE_KEYS.attempts, {});
  return raw && typeof raw === 'object' ? raw : {};
}

export function recordAttemptVersion(version) {
  const attempts = getAttemptVersions();
  const next = {
    ...attempts,
    [version]: (attempts[version] ?? 0) + 1,
  };
  writeJson(STORAGE_KEYS.attempts, next);
  return next;
}
