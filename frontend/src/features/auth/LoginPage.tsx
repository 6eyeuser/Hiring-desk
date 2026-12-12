import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { Wordmark } from '../../components/brand/Wordmark';
import { useAuth } from './AuthContext';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ROLES, SHOW_DEMO, type Role } from './demoAccounts';
import { RoleSwitcher } from './RoleSwitcher';
import { TypingPanel } from './login/TypingPanel';
import { useFillAnimation } from './login/useFillAnimation';
import { usePrefersReducedMotion } from './login/usePrefersReducedMotion';
import './login/login.css';

/** Words the headline may jump to: Source. Stage. Approve. Ask. Hire. */
const ROLE_WORD: Record<Role, number> = { admin: 2, recruiter: 1, viewer: 3 };

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const reduced = usePrefersReducedMotion();
  const { fill, cancel, filling } = useFillAnimation(reduced);

  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [force, setForce] = useState<{ index: number; nonce: number } | undefined>(undefined);
  const [accessOpen, setAccessOpen] = useState(false);

  useEffect(() => {
    document.title = 'Log in · hiringdesk.';
  }, []);

  // A "next" is honoured only when it stays inside the app, so a crafted link
  // cannot bounce a freshly signed-in person off-site.
  const rawNext = (location.state as { from?: string } | null)?.from ?? params.get('next');
  const next = rawNext && rawNext.startsWith('/app') ? rawNext : '/app';

  if (user) return <Navigate to={next} replace />;

  const selectRole = (chosen: Role) => {
    cancel();
    setRole(chosen);
    setError(null);
    setEmail('');
    setPassword('');
    fill(DEMO_ACCOUNTS[chosen].email, setEmail);
    fill(DEMO_PASSWORD, setPassword);
    setForce((previous) => ({ index: ROLE_WORD[chosen], nonce: (previous?.nonce ?? 0) + 1 }));
  };

  const onEdit = (setter: (value: string) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    cancel();
    setRole(null);
    setter(event.target.value);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate(next, { replace: true });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not sign in. Try again.');
      setErrorKey((key) => key + 1);
    } finally {
      setLoading(false);
    }
  };

  const active = ROLES.find((entry) => entry.key === role);
  const missingPassword = SHOW_DEMO && import.meta.env.DEV && !DEMO_PASSWORD;

  return (
    <div className="login">
      <main className="login__left">
        <svg className="wires" viewBox="0 0 716 860" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path className="wire wire--base" d="M0 760 H120 Q136 760 136 744 V700" />
          <path className="wire wire--base" d="M716 90 H600 Q584 90 584 106 V180" />
          <path className="wire wire--base" d="M716 520 H680 Q664 520 664 536 V640" />
          <path
            className="wire wire--pulse"
            pathLength={100}
            d="M716 90 H600 Q584 90 584 106 V180"
            style={{ '--d': '9s' } as CSSProperties}
          />
        </svg>

        <header className="login__top rise" style={{ '--i': 0 } as CSSProperties}>
          <Link to="/" className="brandbar" aria-label="hiringdesk. home">
            <Wordmark />
          </Link>
        </header>

        <section className="login__form">
          <p className="tag rise" style={{ '--i': 1 } as CSSProperties}>
            ✻ /Sign in/
          </p>
          <h1 className="login__title">
            <span className="mask">
              <span className="word" style={{ '--i': 2 } as CSSProperties}>
                Welcome
              </span>
            </span>
            <span className="mask">
              <span className="word word--taupe" style={{ '--i': 3 } as CSSProperties}>
                back.
              </span>
            </span>
          </h1>
          <p className="login__sub rise" style={{ '--i': 4 } as CSSProperties}>
            {SHOW_DEMO ? 'Pick a role to fill the demo credentials, or type your own.' : 'Log in with your work email.'}
          </p>

          {SHOW_DEMO ? (
            <div className="rise" style={{ '--i': 5 } as CSSProperties}>
              <RoleSwitcher value={role} onSelect={selectRole} />
              <p className="roles__caption" aria-live="polite">
                {missingPassword
                  ? 'Set VITE_DEMO_PASSWORD in frontend/.env and restart the dev server.'
                  : (active?.caption ?? 'Choose a role above to try the app.')}
              </p>
            </div>
          ) : null}

          <form onSubmit={onSubmit} noValidate className="form rise" style={{ '--i': 6 } as CSSProperties}>
            {error ? (
              <div className="error shake" key={errorKey} role="alert">
                {error}
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="email">Email</label>
              <div className="field__box">
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  placeholder="you@company.com"
                  value={email}
                  className={filling ? 'is-filling' : undefined}
                  onChange={onEdit(setEmail)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="field__box">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  className={filling ? 'is-filling' : undefined}
                  onChange={onEdit(setPassword)}
                />
                <button
                  type="button"
                  className="field__toggle"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button type="submit" className="submit" disabled={loading || !email || !password}>
              {loading ? (
                <span className="dots" aria-label="Logging in">
                  <i />
                  <i />
                  <i />
                </span>
              ) : (
                <>
                  <span>Log in</span>
                  <ArrowRight size={18} className="submit__arrow" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </section>

        <footer className="login__foot rise" style={{ '--i': 7 } as CSSProperties}>
          <Link to="/">Back to site</Link>
          <button type="button" onClick={() => setAccessOpen(true)}>
            Request access
          </button>
        </footer>

        <p className="sr-only">
          hiringdesk. tracks candidates through hiring stages, answers questions with sources, and asks before it
          changes anything.
        </p>
      </main>

      <TypingPanel force={force} />

      {accessOpen ? (
        <div className="access" role="dialog" aria-modal="true" aria-labelledby="access-title">
          <div className="access__panel">
            <h2 className="access__title" id="access-title">
              Access is by invitation.
            </h2>
            <p className="access__body">
              Accounts are created by a desk admin. Ask the workspace owner to add you, then sign in with the email
              they invite. The demo accounts above are seeded for trying the app.
            </p>
            <button type="button" className="access__close" onClick={() => setAccessOpen(false)} autoFocus>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
