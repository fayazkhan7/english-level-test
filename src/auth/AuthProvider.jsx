import { createContext, useCallback, useContext, useMemo, useState } from 'react';

/*
 * Demo login gate only. Credentials live in the client bundle and can be read
 * or bypassed by anyone with access to the browser. This is not real security
 * and must not be used to protect sensitive data.
 */
export const DEMO_USERNAME = 'admin';
export const DEMO_PASSWORD = '12345';
export const AUTH_SESSION_KEY = 'lingua:demo-session:v1';
const SESSION_VALUE = 'active';

function readSession() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(AUTH_SESSION_KEY) === SESSION_VALUE;
  } catch {
    return false;
  }
}

const AuthContext = createContext({
  isAuthenticated: false,
  login: () => false,
  logout: () => {},
});

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(readSession);

  const login = useCallback((username, password) => {
    const valid = typeof username === 'string'
      && typeof password === 'string'
      && username.trim() === DEMO_USERNAME
      && password === DEMO_PASSWORD;
    if (!valid) return false;

    try {
      window.sessionStorage.setItem(AUTH_SESSION_KEY, SESSION_VALUE);
    } catch {
      // Keep the session in memory if sessionStorage is unavailable.
    }
    setIsAuthenticated(true);
    return true;
  }, []);

  const logout = useCallback(() => {
    try {
      window.sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // Ignore storage failures while still ending the in-memory session.
    }
    setIsAuthenticated(false);
  }, []);

  const value = useMemo(() => ({ isAuthenticated, login, logout }), [isAuthenticated, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
