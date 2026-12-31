import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider.jsx';
import LoginPage from '../pages/Login.jsx';

function resolveDestination(from) {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) {
    return '/';
  }
  try {
    const url = new URL(from, 'https://lingua.local');
    if (url.origin !== 'https://lingua.local') return '/';
    if (url.pathname === '/login' || url.pathname.startsWith('/login/')) return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}

export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}

export function LoginRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const destination = resolveDestination(location.state?.from);

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  return <LoginPage />;
}
