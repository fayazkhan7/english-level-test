// Vitest setup file for jsdom environment.
// Keeps localStorage available and silences React 18 act warnings where needed.

function ensureLocalStorage() {
  try {
    window.localStorage.setItem('__elt_test__', '1');
    window.localStorage.removeItem('__elt_test__');
    return;
  } catch {
    // Some Node versions expose a disabled experimental localStorage global.
  }

  const store = new Map();
  const memoryStorage = {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => {
      store.set(String(key), String(value));
    },
    removeItem: (key) => {
      store.delete(String(key));
    },
    clear: () => {
      store.clear();
    },
    key: (index) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };

  Object.defineProperty(window, 'localStorage', {
    value: memoryStorage,
    configurable: true,
  });
}

ensureLocalStorage();

afterEach(() => {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // ignore
  }
});

// Minimal matchMedia mock for components that may read window.matchMedia.
if (typeof window.matchMedia === 'undefined') {
  window.matchMedia = () => ({
    matches: false,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

// jsdom does not implement scrolling; the shell scrolls to the top on route change.
window.scrollTo = () => {};

// jsdom has no 2D canvas; the constellation renders only in real browsers.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = () => null;
}

// React Router's data router builds a Request with jsdom's AbortSignal. Node's
// undici Request rejects cross-realm signals, so use a small compatible shim in
// tests. Production runs in a browser where Request and AbortSignal share a realm.
class TestRequest {
  constructor(input, init = {}) {
    const url = typeof input === 'string' ? input : input?.url ?? String(input);
    this.url = url;
    this.method = String(init.method ?? 'GET').toUpperCase();
    this.signal = init.signal;
    this.headers = init.headers ?? { get: () => null, has: () => false };
    this.body = init.body ?? null;
  }

  clone() {
    return new TestRequest(this.url, {
      method: this.method,
      signal: this.signal,
      headers: this.headers,
      body: this.body,
    });
  }
}

globalThis.Request = TestRequest;
if (typeof window !== 'undefined') window.Request = TestRequest;

// Silence known React 18 StrictMode act warnings in tests.
const originalWarn = console.warn;
console.warn = (...args) => {
  const message = args.join(' ');
  if (
    message.includes('Act') ||
    message.includes('update not wrapped') ||
    message.includes('isReactNative')
  ) {
    return;
  }
  originalWarn(...args);
};
