import { useId, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { InquiryDialog } from '../components/inquiry/InquiryDialog';
import { useInquiry } from '../features/inquiries/inquiryContextState';
import { HELP_ME_CHOOSE_VALUE } from '../features/inquiries/types';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import './login.css';

interface BrandSlide {
  readonly id: string;
  readonly tagline: string;
  readonly subtitle: string;
}

const BRAND_SLIDES: ReadonlyArray<BrandSlide> = [
  {
    id: 'core',
    tagline: 'Automate. Simplify. Grow.',
    subtitle: 'Converza Solutions',
  },
  {
    id: 'visibility',
    tagline: 'Live workflow visibility.',
    subtitle: 'Pipelines, routing & approvals',
  },
  {
    id: 'control',
    tagline: 'Human control built in.',
    subtitle: 'Audit logs & fallback queues',
  },
];

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.26A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.55.38-2.26v-3.1H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.36l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.64l4 3.1C6.2 6.89 8.86 4.77 12 4.77Z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg width="15" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.36 12.64c-.02-2.27 1.85-3.36 1.94-3.42-1.06-1.54-2.7-1.75-3.28-1.77-1.38-.14-2.72.83-3.43.83-.72 0-1.81-.81-2.98-.79-1.52.02-2.93.9-3.71 2.27-1.6 2.77-.41 6.86 1.13 9.1.76 1.1 1.66 2.33 2.83 2.28 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.71 1.23-.02 2.01-1.11 2.75-2.21.88-1.27 1.24-2.51 1.26-2.58-.03-.01-2.43-.94-2.46-3.68ZM14.11 6.02c.62-.76 1.04-1.8.93-2.85-.89.04-2 .6-2.64 1.35-.57.66-1.08 1.73-.94 2.75 1 .08 2.02-.5 2.65-1.25Z" />
    </svg>
  );
}

export function Login() {
  useDocumentTitle('Client Login');
  const { openInquiry } = useInquiry();

  const emailId = useId();
  const passwordId = useId();

  const [slideIndex, setSlideIndex] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const activeSlide = BRAND_SLIDES[slideIndex];

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid work email address.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setStatusNote(null);
      return;
    }

    setStatusNote(
      'Workspace authentication is in preview mode during Part A. Live client sign-in connects with the backend portal.',
    );
  };

  const handleSsoNotice = (provider: 'Google' | 'Apple') => {
    setErrors({});
    setStatusNote(
      `${provider} single sign-on connects once the backend workspace authentication endpoint is configured.`,
    );
  };

  return (
    <div className="orion-page">
      <main className="orion-shell" aria-label="Client workspace sign in">
        {/* Left / Top Dark Amber Brand Panel */}
        <section className="orion-brand-panel" aria-label="Converza client workspace highlights">
          <div className="orion-brand-center">
            <img
              src={`${import.meta.env.BASE_URL}brand/converza-orbital-mark.svg`}
              alt=""
              width={54}
              height={42}
              className="orion-brand-mark"
              aria-hidden="true"
            />
            <p className="orion-brand-tagline">{activeSlide.tagline}</p>
            <p className="orion-brand-company">{activeSlide.subtitle}</p>
          </div>

          <div className="orion-brand-dots" role="tablist" aria-label="Workspace highlights">
            {BRAND_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={slideIndex === idx}
                aria-label={`Show highlight ${idx + 1}: ${slide.tagline}`}
                className={`orion-dot-btn ${slideIndex === idx ? 'is-active' : ''}`}
                onClick={() => setSlideIndex(idx)}
              >
                <span className="orion-dot" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        {/* Right / Bottom Form Surface */}
        <section className="orion-form-surface" aria-labelledby="login-heading">
          <div className="orion-surface-topbar">
            <Link to="/" className="orion-wordmark">
              Converza
            </Link>
            <Link to="/" className="orion-back-link">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to website</span>
            </Link>
          </div>

          <div className="orion-form-container">
            <h1 id="login-heading" className="orion-title">
              Welcome back to Converza!
            </h1>
            <p className="orion-subtitle">Enter your details to sign in to your account.</p>

            <div className="orion-sso-stack">
              <button
                type="button"
                className="orion-sso-btn orion-sso-btn--google"
                onClick={() => handleSsoNotice('Google')}
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                className="orion-sso-btn orion-sso-btn--apple"
                onClick={() => handleSsoNotice('Apple')}
              >
                <AppleMark />
                <span>Continue with Apple</span>
              </button>
            </div>

            <div className="orion-divider" aria-hidden="true">
              Or sign in with
            </div>

            <form className="orion-form" noValidate onSubmit={handleSubmit}>
              <div className="orion-field orion-field--email">
                <label htmlFor={emailId} className="orion-label">
                  Email
                </label>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="orion-input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? `${emailId}-err` : undefined}
                />
                {errors.email ? (
                  <p id={`${emailId}-err`} className="orion-field-error" role="alert">
                    {errors.email}
                  </p>
                ) : null}
              </div>

              <div className="orion-field orion-field--password">
                <label htmlFor={passwordId} className="orion-label">
                  Password
                </label>
                <div className="orion-input-wrap">
                  <input
                    id={passwordId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="orion-input orion-input--with-toggle"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? `${passwordId}-err` : undefined}
                  />
                  <button
                    type="button"
                    className="orion-pw-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password ? (
                  <p id={`${passwordId}-err`} className="orion-field-error" role="alert">
                    {errors.password}
                  </p>
                ) : null}
              </div>

              <button type="submit" className="orion-submit-btn">
                <span>Sign in</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </form>

            <button
              type="button"
              className="orion-forgot-btn"
              onClick={() => {
                setErrors({});
                setStatusNote(
                  'Need a password reset or client workspace invite? Request access through our inquiry form.',
                );
              }}
            >
              Forgot password?
            </button>

            {statusNote ? (
              <div className="orion-status-note" role="status">
                <span>{statusNote}</span>
                <button
                  type="button"
                  className="orion-status-link"
                  onClick={(e) =>
                    openInquiry({
                      service: HELP_ME_CHOOSE_VALUE,
                      triggerElement: e.currentTarget,
                    })
                  }
                >
                  Request workspace support
                </button>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <InquiryDialog />
    </div>
  );
}
