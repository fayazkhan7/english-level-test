import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Eye, EyeOff, Lock, User } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider.jsx';
import { LoginArtwork } from '../components/auth/LoginArtwork.jsx';
import { LogoMark } from '../components/brand/Logo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';

const AUTH_DELAY_MS = 450;

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const timerRef = useRef(null);
  const passwordRef = useRef(null);

  const loading = status === 'loading';

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (!error) return;
    passwordRef.current?.focus();
    passwordRef.current?.select();
  }, [error]);

  const clearError = () => {
    if (error) setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (loading) return;

    setError('');
    setStatus('loading');
    // The demo gate is local and synchronous; this short delay makes the
    // loading state visible while Enter still submits the form normally.
    timerRef.current = window.setTimeout(() => {
      const valid = login(username, password);
      if (valid) return;
      setStatus('idle');
      setError('Incorrect username or password. Check the demo login below and try again.');
    }, AUTH_DELAY_MS);
  };

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-card">
          <header className="login-card__header">
            <div className="login-brand lingua-logo">
              <LogoMark size={40} />
              <span className="lingua-logo__text">
                <span className="lingua-logo__name">Lingua</span>
                <span className="lingua-logo__byline">English assessment</span>
              </span>
            </div>
            <div className="login-card__intro">
              <h1 id="login-title">Welcome back</h1>
              <p>Sign in to continue your English assessment. Your saved progress stays on this device.</p>
            </div>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="login-username">Username</label>
              <div className="login-field__control">
                <User size={18} aria-hidden="true" className="login-field__icon" />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    clearError();
                  }}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={loading}
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-field__control">
                <Lock size={18} aria-hidden="true" className="login-field__icon" />
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearError();
                  }}
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
                <button
                  type="button"
                  className="login-field__toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((value) => !value)}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error ? (
              <p id="login-error" className="login-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : null}

            <Button type="submit" size="lg" fullWidth loading={loading} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="login-demo">
            Demo login: Username <strong>admin</strong> | Password <strong>12345</strong>
          </p>
        </div>

        <p className="login-footnote">Demo access only — not a secure account.</p>

        <div className="login-panel__utility">
          <ThemeToggle />
        </div>
      </section>

      <LoginArtwork />
    </main>
  );
}
