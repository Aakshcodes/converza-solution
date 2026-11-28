import { useEffect, useId, useState, type FormEvent, type RefObject } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, UserPlus } from 'lucide-react';
import { AuthRequestError } from '../../features/auth/authApi';
import { useOptionalAuth } from '../../features/auth/authContextState';
import type { AuthFieldErrors, AuthUser } from '../../features/auth/types';
import {
  evaluatePasswordStrength,
  validateLoginFields,
  validateSignupFields,
} from '../../features/auth/validation';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export type InquiryAuthMode = 'login' | 'signup';

interface InquiryAuthGateProps {
  selectedServiceLabel: string;
  bodyRef: RefObject<HTMLDivElement | null>;
  firstFieldRef: RefObject<HTMLInputElement | null>;
  onAuthenticated: (user: AuthUser) => void;
  onContinuePreview?: () => void;
  onCancel: () => void;
}

export function InquiryAuthGate({
  selectedServiceLabel,
  bodyRef,
  firstFieldRef,
  onAuthenticated,
  onContinuePreview,
  onCancel,
}: InquiryAuthGateProps) {
  const auth = useOptionalAuth();
  const [mode, setMode] = useState<InquiryAuthMode>('login');

  const emailId = useId();
  const passwordId = useId();
  const fullNameId = useId();
  const companyId = useId();
  const phoneId = useId();
  const jobTitleId = useId();
  const confirmPasswordId = useId();

  const [workEmail, setWorkEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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

  const passwordStrength = evaluatePasswordStrength(password);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
      firstFieldRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, auth?.isLoading, bodyRef, firstFieldRef]);

  const switchMode = (nextMode: InquiryAuthMode) => {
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
        'Live authentication connects once the backend API URL is configured. You can continue in preview mode below.',
      );
      return;
    }

    setIsSubmitting(true);
    setStatusNote(null);
    try {
      const signedInUser = await auth.login(payload);
      setPassword('');
      onAuthenticated(signedInUser);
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
        'Live account registration connects once the backend API URL is configured. You can continue in preview mode below.',
      );
      return;
    }

    setIsSubmitting(true);
    setStatusNote(null);
    try {
      const createdUser = await auth.signup(payload);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(createdUser);
    } catch (error) {
      if (error instanceof AuthRequestError) {
        if (error.fieldErrors) setErrors(error.fieldErrors);
        if (error.status === 0 && error.message.includes('Part A')) {
          setStatusNote(error.message);
        } else {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (auth?.isLoading) {
    return (
      <>
        <div ref={bodyRef} className="inquiry-body">
          <div className="inquiry-auth-loading" role="status" aria-live="polite">
            Checking your workspace session...
          </div>
        </div>
        <footer className="inquiry-footer">
          <div />
          <div className="inquiry-footer-secondary">
            <Button type="button" variant="secondary" size="md" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </footer>
      </>
    );
  }

  return (
    <>
      <div ref={bodyRef} className="inquiry-body">
        <div className="inquiry-service-banner">
          <div className="inquiry-service-head">
            <span className="eyebrow">Continuing with</span>
            <Badge tone="dark">{selectedServiceLabel}</Badge>
          </div>
          <p className="inquiry-auth-lead">
            Sign in or create an account to open the inquiry form. Your contact details will
            auto-fill and remain editable.
          </p>
        </div>

        <div className="inquiry-auth-tabs" role="tablist" aria-label="Account authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`inquiry-auth-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            <Lock size={14} aria-hidden="true" />
            <span>Sign in</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`inquiry-auth-tab ${mode === 'signup' ? 'is-active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            <UserPlus size={14} aria-hidden="true" />
            <span>Create account</span>
          </button>
        </div>

        {submitError ? (
          <div className="inquiry-error-summary" role="alert">
            {submitError}
          </div>
        ) : null}

        {statusNote ? (
          <div className="preview-banner" role="status">
            <div>{statusNote}</div>
          </div>
        ) : null}

        {mode === 'login' ? (
          <form
            id="converza-inquiry-auth-form"
            className="inquiry-form"
            noValidate
            onSubmit={handleLoginSubmit}
          >
            <div className="field-group">
              <label htmlFor={emailId} className="field-label">
                Work email
              </label>
              <input
                ref={firstFieldRef}
                id={emailId}
                name="workEmail"
                type="email"
                autoComplete="email"
                placeholder="alex@company.com"
                className="field-control"
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                aria-invalid={Boolean(errors.workEmail)}
                aria-describedby={errors.workEmail ? `${emailId}-error` : undefined}
              />
              {errors.workEmail ? (
                <p id={`${emailId}-error`} className="field-error" role="alert">
                  {errors.workEmail}
                </p>
              ) : null}
            </div>

            <div className="field-group">
              <label htmlFor={passwordId} className="field-label">
                Password
              </label>
              <div className="inquiry-password-wrap">
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="field-control inquiry-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? `${passwordId}-error` : undefined}
                />
                <button
                  type="button"
                  className="inquiry-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              {errors.password ? (
                <p id={`${passwordId}-error`} className="field-error" role="alert">
                  {errors.password}
                </p>
              ) : null}
            </div>

            <p className="inquiry-auth-switch-hint">
              New to Converza Solutions?{' '}
              <button
                type="button"
                className="inquiry-auth-inline-link"
                onClick={() => switchMode('signup')}
              >
                Create an account
              </button>
            </p>
          </form>
        ) : (
          <form
            id="converza-inquiry-auth-form"
            className="inquiry-form"
            noValidate
            onSubmit={handleSignupSubmit}
          >
            <div className="inquiry-auth-grid">
              <div className="field-group">
                <label htmlFor={fullNameId} className="field-label">
                  Full name
                </label>
                <input
                  ref={firstFieldRef}
                  id={fullNameId}
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  className="field-control"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? `${fullNameId}-error` : undefined}
                />
                {errors.fullName ? (
                  <p id={`${fullNameId}-error`} className="field-error" role="alert">
                    {errors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="field-group">
                <label htmlFor={emailId} className="field-label">
                  Work email
                </label>
                <input
                  id={emailId}
                  name="workEmail"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@company.com"
                  className="field-control"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  aria-invalid={Boolean(errors.workEmail)}
                  aria-describedby={errors.workEmail ? `${emailId}-error` : undefined}
                />
                {errors.workEmail ? (
                  <p id={`${emailId}-error`} className="field-error" role="alert">
                    {errors.workEmail}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="inquiry-auth-grid">
              <div className="field-group">
                <label htmlFor={companyId} className="field-label">
                  Company name
                </label>
                <input
                  id={companyId}
                  name="companyName"
                  type="text"
                  autoComplete="organization"
                  placeholder="Northbridge Logistics"
                  className="field-control"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  aria-invalid={Boolean(errors.companyName)}
                  aria-describedby={errors.companyName ? `${companyId}-error` : undefined}
                />
                {errors.companyName ? (
                  <p id={`${companyId}-error`} className="field-error" role="alert">
                    {errors.companyName}
                  </p>
                ) : null}
              </div>

              <div className="field-group">
                <label htmlFor={phoneId} className="field-label">
                  Phone / WhatsApp
                </label>
                <input
                  id={phoneId}
                  name="phoneNumber"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+1 555 234 5678"
                  className="field-control"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  aria-invalid={Boolean(errors.phoneNumber)}
                  aria-describedby={errors.phoneNumber ? `${phoneId}-error` : undefined}
                />
                {errors.phoneNumber ? (
                  <p id={`${phoneId}-error`} className="field-error" role="alert">
                    {errors.phoneNumber}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor={jobTitleId} className="field-label">
                  Role or title
                </label>
                <span className="field-hint">Optional</span>
              </div>
              <input
                id={jobTitleId}
                name="jobTitle"
                type="text"
                autoComplete="organization-title"
                placeholder="Head of Operations"
                className="field-control"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                aria-invalid={Boolean(errors.jobTitle)}
                aria-describedby={errors.jobTitle ? `${jobTitleId}-error` : undefined}
              />
              {errors.jobTitle ? (
                <p id={`${jobTitleId}-error`} className="field-error" role="alert">
                  {errors.jobTitle}
                </p>
              ) : null}
            </div>

            <div className="inquiry-auth-grid">
              <div className="field-group">
                <label htmlFor={passwordId} className="field-label">
                  Password
                </label>
                <div className="inquiry-password-wrap">
                  <input
                    id={passwordId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Min. 8 chars (letter + number)"
                    className="field-control inquiry-password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? `${passwordId}-error` : undefined}
                  />
                  <button
                    type="button"
                    className="inquiry-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
                {password ? (
                  <div className="inquiry-strength-row" aria-live="polite">
                    <div className="inquiry-strength-bars" aria-hidden="true">
                      {[1, 2, 3, 4].map((level) => (
                        <span
                          key={level}
                          className={`inquiry-strength-bar ${
                            passwordStrength.score >= level
                              ? `is-score-${passwordStrength.score}`
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                    <span className="field-hint">{passwordStrength.label}</span>
                  </div>
                ) : null}
                {errors.password ? (
                  <p id={`${passwordId}-error`} className="field-error" role="alert">
                    {errors.password}
                  </p>
                ) : null}
              </div>

              <div className="field-group">
                <label htmlFor={confirmPasswordId} className="field-label">
                  Confirm password
                </label>
                <div className="inquiry-password-wrap">
                  <input
                    id={confirmPasswordId}
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="field-control inquiry-password-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={
                      errors.confirmPassword ? `${confirmPasswordId}-error` : undefined
                    }
                  />
                  <button
                    type="button"
                    className="inquiry-password-toggle"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    aria-pressed={showConfirmPassword}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword ? (
                  <p id={`${confirmPasswordId}-error`} className="field-error" role="alert">
                    {errors.confirmPassword}
                  </p>
                ) : null}
              </div>
            </div>

            <p className="inquiry-auth-switch-hint">
              Already have an account?{' '}
              <button
                type="button"
                className="inquiry-auth-inline-link"
                onClick={() => switchMode('login')}
              >
                Sign in instead
              </button>
            </p>
          </form>
        )}
      </div>

      <footer className="inquiry-footer">
        <Button
          type="submit"
          form="converza-inquiry-auth-form"
          variant="primary"
          size="md"
          loading={isSubmitting}
        >
          <span>
            {isSubmitting
              ? mode === 'signup'
                ? 'Creating account...'
                : 'Signing in...'
              : mode === 'signup'
                ? 'Create account & continue'
                : 'Sign in & continue'}
          </span>
          <ArrowRight size={16} aria-hidden="true" />
        </Button>

        <div className="inquiry-footer-secondary">
          <Button type="button" variant="secondary" size="md" onClick={onCancel}>
            Cancel
          </Button>
          {auth && !auth.isBackendReady && onContinuePreview ? (
            <Button type="button" variant="ghost" size="md" onClick={onContinuePreview}>
              Continue in preview
            </Button>
          ) : null}
        </div>
      </footer>
    </>
  );
}
