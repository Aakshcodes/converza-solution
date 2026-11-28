import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  LogOut,
  Mail,
  MessageSquarePlus,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { InquiryDialog } from '../components/inquiry/InquiryDialog';
import { AuthRequestError } from '../features/auth/authApi';
import { useOptionalAuth } from '../features/auth/authContextState';
import type { AuthFieldErrors } from '../features/auth/types';
import {
  evaluatePasswordStrength,
  validateLoginFields,
  validateSignupFields,
} from '../features/auth/validation';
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

type AuthMode = 'login' | 'signup';

interface LoginProps {
  initialMode?: AuthMode;
}

export function Login({ initialMode = 'login' }: LoginProps) {
  const auth = useOptionalAuth();
  const { openInquiry } = useInquiry();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  useDocumentTitle(
    auth?.user ? 'Client Workspace' : mode === 'signup' ? 'Create Client Account' : 'Client Login',
  );

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const emailId = useId();
  const passwordId = useId();
  const fullNameId = useId();
  const companyId = useId();
  const phoneId = useId();
  const jobTitleId = useId();
  const confirmPasswordId = useId();

  const [slideIndex, setSlideIndex] = useState(0);

  // Shared & Login fields
  const [workEmail, setWorkEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Signup fields
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const activeSlide = BRAND_SLIDES[slideIndex];
  const passwordStrength = evaluatePasswordStrength(password);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrors({});
    setSubmitError(null);
    setStatusNote(null);
  };

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const { errors: nextErrors, payload } = validateLoginFields({ workEmail, password });

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) {
      setStatusNote(null);
      return;
    }

    if (!auth || !auth.isBackendReady) {
      setStatusNote(
        'Workspace authentication is in preview mode during Part A. Live client sign-in connects with the backend portal.',
      );
      return;
    }

    setIsSubmitting(true);
    setStatusNote(null);
    try {
      await auth.login(payload);
      setPassword('');
    } catch (error) {
      if (error instanceof AuthRequestError) {
        if (error.fieldErrors) setErrors(error.fieldErrors);
        if (error.status === 0 && error.message.includes('Part A')) {
          setStatusNote(error.message);
        } else {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const { errors: nextErrors, payload } = validateSignupFields({
      fullName,
      workEmail,
      companyName,
      phoneNumber,
      jobTitle,
      password,
      confirmPassword,
    });

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) {
      setStatusNote(null);
      return;
    }

    if (!auth || !auth.isBackendReady) {
      setStatusNote(
        'Workspace authentication is in preview mode during Part A. Live client sign-up connects with the backend portal.',
      );
      return;
    }

    setIsSubmitting(true);
    setStatusNote(null);
    try {
      await auth.signup(payload);
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      if (error instanceof AuthRequestError) {
        if (error.fieldErrors) setErrors(error.fieldErrors);
        setSubmitError(error.message);
      } else {
        setSubmitError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefreshWorkspace = async () => {
    if (!auth || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await auth.refreshSession();
    } finally {
      setIsRefreshing(false);
    }
  };

  const signedInUser = auth?.user ?? null;

  return (
    <div className="orion-page">
      <main className="orion-shell" aria-label="Client workspace portal">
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

        {/* Right / Bottom Form or Workspace Surface */}
        <section
          className="orion-form-surface"
          aria-labelledby={signedInUser ? 'workspace-heading' : 'login-heading'}
        >
          <div className="orion-surface-topbar">
            <Link to="/" className="orion-wordmark">
              Converza
            </Link>
            <Link to="/" className="orion-back-link">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to website</span>
            </Link>
          </div>

          {signedInUser ? (
            <div className="orion-workspace-container">
              <div className="orion-workspace-profile">
                <div className="orion-workspace-identity">
                  <div className="orion-avatar" aria-hidden="true">
                    {signedInUser.fullName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() ?? '')
                      .join('')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="orion-workspace-badge">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      <span>
                        {signedInUser.role === 'admin' ? 'Signed in · Admin' : 'Signed in'}
                      </span>
                    </div>
                    <h1 id="workspace-heading" className="orion-title" style={{ marginTop: 4 }}>
                      Welcome, {signedInUser.fullName}
                    </h1>
                    <p className="orion-subtitle" style={{ marginTop: 4 }}>
                      {signedInUser.jobTitle ? `${signedInUser.jobTitle} · ` : ''}
                      {signedInUser.companyName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="orion-logout-btn"
                  onClick={() => void auth?.logout()}
                >
                  <LogOut size={14} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>

              <div className="orion-workspace-meta-grid">
                <div className="orion-workspace-meta-item">
                  <Mail size={14} aria-hidden="true" />
                  <span>{signedInUser.workEmail}</span>
                </div>
                <div className="orion-workspace-meta-item">
                  <Phone size={14} aria-hidden="true" />
                  <span>{signedInUser.phoneNumber}</span>
                </div>
                <div className="orion-workspace-meta-item">
                  <Building2 size={14} aria-hidden="true" />
                  <span>{signedInUser.companyName}</span>
                </div>
              </div>

              <div className="orion-workspace-actions">
                <button
                  type="button"
                  className="orion-submit-btn"
                  style={{ width: 'auto', paddingInline: 18, marginTop: 0 }}
                  onClick={(e) =>
                    openInquiry({
                      service: HELP_ME_CHOOSE_VALUE,
                      triggerElement: e.currentTarget,
                    })
                  }
                >
                  <MessageSquarePlus size={15} aria-hidden="true" />
                  <span>New scoped inquiry</span>
                </button>

                <button
                  type="button"
                  className="orion-secondary-btn"
                  onClick={() => void handleRefreshWorkspace()}
                  disabled={isRefreshing}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                </button>

                <Link to="/services" className="orion-secondary-btn">
                  <span>Browse services</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>

                {signedInUser.role === 'admin' ? (
                  <Link to="/admin" className="orion-secondary-btn">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>Open Admin Panel</span>
                  </Link>
                ) : null}
              </div>

              <div className="orion-inquiries-section">
                <div className="orion-inquiries-head">
                  <h2 className="orion-inquiries-title">Your submitted inquiries</h2>
                  <span className="orion-inquiries-count">
                    {auth?.inquiries.length ?? 0}
                  </span>
                </div>

                {auth && auth.inquiries.length > 0 ? (
                  <div className="orion-inquiries-list">
                    {auth.inquiries.map((item) => (
                      <article key={item.id} className="orion-inquiry-card">
                        <div className="orion-inquiry-card-top">
                          <span className="orion-inquiry-service">{item.serviceName}</span>
                          <span className="orion-inquiry-status">{item.status}</span>
                        </div>
                        <p className="orion-inquiry-msg">{item.message}</p>
                        <div className="orion-inquiry-meta">
                          <span>Ref: {item.id.slice(0, 12)}</span>
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="orion-inquiries-empty">
                    No inquiries recorded under <strong>{signedInUser.workEmail}</strong> yet.
                    Start a new scoped inquiry above and it will appear here automatically.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={`orion-form-container ${mode === 'signup' ? 'orion-form-container--wide' : ''}`}>
              <div className="orion-mode-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={`orion-mode-tab ${mode === 'login' ? 'is-active' : ''}`}
                  onClick={() => switchMode('login')}
                >
                  <span>Sign in</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={`orion-mode-tab ${mode === 'signup' ? 'is-active' : ''}`}
                  onClick={() => switchMode('signup')}
                >
                  <UserPlus size={14} aria-hidden="true" />
                  <span>Create account</span>
                </button>
              </div>

              {mode === 'login' ? (
                <>
                  <h1 id="login-heading" className="orion-title">
                    Welcome back to Converza!
                  </h1>
                  <p className="orion-subtitle">
                    Enter your details to sign in to your account.
                  </p>

                  {submitError ? (
                    <div className="orion-error-banner" role="alert">
                      {submitError}
                    </div>
                  ) : null}

                  <form className="orion-form" noValidate onSubmit={(e) => void handleLoginSubmit(e)}>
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
                        value={workEmail}
                        onChange={(e) => {
                          setWorkEmail(e.target.value);
                          setSubmitError(null);
                          if (errors.workEmail) {
                            setErrors((prev) => ({ ...prev, workEmail: undefined }));
                          }
                        }}
                        aria-invalid={Boolean(errors.workEmail)}
                        aria-describedby={errors.workEmail ? `${emailId}-err` : undefined}
                      />
                      {errors.workEmail ? (
                        <p id={`${emailId}-err`} className="orion-field-error" role="alert">
                          {errors.workEmail}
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
                            setSubmitError(null);
                            if (errors.password) {
                              setErrors((prev) => ({ ...prev, password: undefined }));
                            }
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

                    <button type="submit" className="orion-submit-btn" disabled={isSubmitting}>
                      <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </form>

                  <div className="orion-auth-footer-links">
                    <button
                      type="button"
                      className="orion-forgot-btn"
                      onClick={() => {
                        setErrors({});
                        setSubmitError(null);
                        setStatusNote(
                          'Need a password reset or client workspace invite? Request access through our inquiry form.',
                        );
                      }}
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      className="orion-switch-link"
                      onClick={() => switchMode('signup')}
                    >
                      New to Converza? Create account
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h1 id="login-heading" className="orion-title">
                    Create your client account
                  </h1>
                  <p className="orion-subtitle">
                    Enter your business details to set up your Converza workspace.
                  </p>

                  {submitError ? (
                    <div className="orion-error-banner" role="alert">
                      {submitError}
                    </div>
                  ) : null}

                  <form
                    className="orion-form orion-signup-form"
                    noValidate
                    onSubmit={(e) => void handleSignupSubmit(e)}
                  >
                    <div className="orion-form-grid">
                      <div className="orion-field">
                        <label htmlFor={fullNameId} className="orion-label">
                          Full name <span className="orion-req">*</span>
                        </label>
                        <input
                          id={fullNameId}
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          placeholder="Aakash Verma"
                          className="orion-input"
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            setSubmitError(null);
                            if (errors.fullName) {
                              setErrors((prev) => ({ ...prev, fullName: undefined }));
                            }
                          }}
                          aria-invalid={Boolean(errors.fullName)}
                          aria-describedby={errors.fullName ? `${fullNameId}-err` : undefined}
                        />
                        {errors.fullName ? (
                          <p id={`${fullNameId}-err`} className="orion-field-error" role="alert">
                            {errors.fullName}
                          </p>
                        ) : null}
                      </div>

                      <div className="orion-field">
                        <label htmlFor={emailId} className="orion-label">
                          Work email <span className="orion-req">*</span>
                        </label>
                        <input
                          id={emailId}
                          name="workEmail"
                          type="email"
                          autoComplete="email"
                          placeholder="alex@company.com"
                          className="orion-input"
                          value={workEmail}
                          onChange={(e) => {
                            setWorkEmail(e.target.value);
                            setSubmitError(null);
                            if (errors.workEmail) {
                              setErrors((prev) => ({ ...prev, workEmail: undefined }));
                            }
                          }}
                          aria-invalid={Boolean(errors.workEmail)}
                          aria-describedby={errors.workEmail ? `${emailId}-err` : undefined}
                        />
                        {errors.workEmail ? (
                          <p id={`${emailId}-err`} className="orion-field-error" role="alert">
                            {errors.workEmail}
                          </p>
                        ) : null}
                      </div>

                      <div className="orion-field">
                        <label htmlFor={companyId} className="orion-label">
                          Company name <span className="orion-req">*</span>
                        </label>
                        <input
                          id={companyId}
                          name="companyName"
                          type="text"
                          autoComplete="organization"
                          placeholder="Northbridge Logistics"
                          className="orion-input"
                          value={companyName}
                          onChange={(e) => {
                            setCompanyName(e.target.value);
                            setSubmitError(null);
                            if (errors.companyName) {
                              setErrors((prev) => ({ ...prev, companyName: undefined }));
                            }
                          }}
                          aria-invalid={Boolean(errors.companyName)}
                          aria-describedby={errors.companyName ? `${companyId}-err` : undefined}
                        />
                        {errors.companyName ? (
                          <p id={`${companyId}-err`} className="orion-field-error" role="alert">
                            {errors.companyName}
                          </p>
                        ) : null}
                      </div>

                      <div className="orion-field">
                        <label htmlFor={phoneId} className="orion-label">
                          Phone / WhatsApp <span className="orion-req">*</span>
                        </label>
                        <input
                          id={phoneId}
                          name="phoneNumber"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          className="orion-input"
                          value={phoneNumber}
                          onChange={(e) => {
                            setPhoneNumber(e.target.value);
                            setSubmitError(null);
                            if (errors.phoneNumber) {
                              setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                            }
                          }}
                          aria-invalid={Boolean(errors.phoneNumber)}
                          aria-describedby={errors.phoneNumber ? `${phoneId}-err` : undefined}
                        />
                        {errors.phoneNumber ? (
                          <p id={`${phoneId}-err`} className="orion-field-error" role="alert">
                            {errors.phoneNumber}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="orion-field">
                      <label htmlFor={jobTitleId} className="orion-label">
                        Role / job title <span className="orion-opt">(optional)</span>
                      </label>
                      <input
                        id={jobTitleId}
                        name="jobTitle"
                        type="text"
                        autoComplete="organization-title"
                        placeholder="Operations Lead, Founder, Sales Head..."
                        className="orion-input"
                        value={jobTitle}
                        onChange={(e) => {
                          setJobTitle(e.target.value);
                          if (errors.jobTitle) {
                            setErrors((prev) => ({ ...prev, jobTitle: undefined }));
                          }
                        }}
                        aria-invalid={Boolean(errors.jobTitle)}
                        aria-describedby={errors.jobTitle ? `${jobTitleId}-err` : undefined}
                      />
                      {errors.jobTitle ? (
                        <p id={`${jobTitleId}-err`} className="orion-field-error" role="alert">
                          {errors.jobTitle}
                        </p>
                      ) : null}
                    </div>

                    <div className="orion-form-grid">
                      <div className="orion-field">
                        <label htmlFor={passwordId} className="orion-label">
                          Password <span className="orion-req">*</span>
                        </label>
                        <div className="orion-input-wrap">
                          <input
                            id={passwordId}
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Min 8 chars (letter + number)"
                            className="orion-input orion-input--with-toggle"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              setSubmitError(null);
                              if (errors.password) {
                                setErrors((prev) => ({ ...prev, password: undefined }));
                              }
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
                        {password ? (
                          <div className="orion-pw-meter" aria-live="polite">
                            <div className="orion-pw-bars">
                              {[1, 2, 3, 4].map((bar) => (
                                <span
                                  key={bar}
                                  className={`orion-pw-bar ${
                                    passwordStrength.score >= bar
                                      ? `is-level-${passwordStrength.score}`
                                      : ''
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="orion-pw-label">{passwordStrength.label}</span>
                          </div>
                        ) : null}
                        {errors.password ? (
                          <p id={`${passwordId}-err`} className="orion-field-error" role="alert">
                            {errors.password}
                          </p>
                        ) : null}
                      </div>

                      <div className="orion-field">
                        <label htmlFor={confirmPasswordId} className="orion-label">
                          Confirm password <span className="orion-req">*</span>
                        </label>
                        <div className="orion-input-wrap">
                          <input
                            id={confirmPasswordId}
                            name="confirmPassword"
                            type={showConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Re-enter password"
                            className="orion-input orion-input--with-toggle"
                            value={confirmPassword}
                            onChange={(e) => {
                              setConfirmPassword(e.target.value);
                              setSubmitError(null);
                              if (errors.confirmPassword) {
                                setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                              }
                            }}
                            aria-invalid={Boolean(errors.confirmPassword)}
                            aria-describedby={
                              errors.confirmPassword ? `${confirmPasswordId}-err` : undefined
                            }
                          />
                          <button
                            type="button"
                            className="orion-pw-toggle"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-label={
                              showConfirmPassword
                                ? 'Hide confirm password'
                                : 'Show confirm password'
                            }
                          >
                            {showConfirmPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        {errors.confirmPassword ? (
                          <p
                            id={`${confirmPasswordId}-err`}
                            className="orion-field-error"
                            role="alert"
                          >
                            {errors.confirmPassword}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="orion-signup-security-note">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>
                        Passwords are salted and hashed with scrypt before storage in PostgreSQL.
                      </span>
                    </div>

                    <button type="submit" className="orion-submit-btn" disabled={isSubmitting}>
                      <span>{isSubmitting ? 'Creating account...' : 'Create account'}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </form>

                  <div className="orion-auth-footer-links">
                    <button
                      type="button"
                      className="orion-switch-link"
                      onClick={() => switchMode('login')}
                    >
                      Already have an account? Sign in
                    </button>
                  </div>
                </>
              )}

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
          )}
        </section>
      </main>

      <InquiryDialog />
    </div>
  );
}
