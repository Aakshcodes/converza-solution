import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { SERVICES } from '../../content/services';
import { trackActivity } from '../../features/activity/tracker';
import { useOptionalAuth } from '../../features/auth/authContextState';
import type { AuthUser } from '../../features/auth/types';
import { useInquiry } from '../../features/inquiries/inquiryContextState';
import { InquirySubmissionError, submitInquiryDraft } from '../../features/inquiries/submitInquiry';
import {
  HELP_ME_CHOOSE_VALUE,
  type InquiryFieldErrors,
  type InquiryFieldName,
  type InquiryServiceChoice,
  type InquirySubmissionResult,
} from '../../features/inquiries/types';
import {
  hasInquiryErrors,
  INQUIRY_LIMITS,
  resolveServiceLabel,
  validateInquiryDraft,
} from '../../features/inquiries/validation';
import { acquireBodyScrollLock } from '../../utils/scrollLock';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { InquiryAuthGate } from './InquiryAuthGate';
import './inquiry.css';

type DialogStep = 'auth' | 'form' | 'review';

export function InquiryDialog() {
  const auth = useOptionalAuth();
  const {
    isOpen,
    draft,
    updateDraft,
    setService,
    resetDraft,
    applyUserProfile,
    closeInquiry,
  } = useInquiry();
  const { pathname } = useLocation();

  const [step, setStep] = useState<DialogStep>('form');
  const [errors, setErrors] = useState<InquiryFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<InquirySubmissionResult | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const authFirstFieldRef = useRef<HTMLInputElement | null>(null);
  const serviceSelectRef = useRef<HTMLSelectElement | null>(null);
  const reviewHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const titleId = useId();
  const serviceId = useId();
  const phoneId = useId();
  const emailId = useId();
  const companyId = useId();
  const messageId = useId();

  // Reset transient UI state when dialog opens; require auth popup first when auth is mounted & user is signed out
  useEffect(() => {
    if (!isOpen) return;
    const initialStep: DialogStep = auth && !auth.user ? 'auth' : 'form';
    setStep(initialStep);
    setErrors({});
    setSubmitError(null);
    setIsSubmitting(false);
    setHasAttemptedSubmit(false);
    setSubmissionResult(null);

    trackActivity({
      eventType: 'inquiry_opened',
      category: 'inquiry',
      path: pathname,
      summary: `Opened inquiry dialog (${resolveServiceLabel(draft.service)})`,
      metadata: { service: draft.service },
    });

    const rafId = window.requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
      if (initialStep === 'auth') {
        authFirstFieldRef.current?.focus();
      } else {
        serviceSelectRef.current?.focus();
      }
    });

    return () => window.cancelAnimationFrame(rafId);
    // Intentionally reset only on open/close transitions so auth login advances via handler/effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // If session finishes loading with an authenticated user while auth gate is open, pre-fill and advance to form
  useEffect(() => {
    if (!isOpen || !auth?.user || step !== 'auth') return;
    applyUserProfile(auth.user);
    setStep('form');
  }, [isOpen, auth?.user, step, applyUserProfile]);

  // Focus the step's primary anchor deterministically after step/open commit
  useEffect(() => {
    if (!isOpen) return;
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
    if (step === 'auth') {
      authFirstFieldRef.current?.focus();
    } else if (step === 'review') {
      reviewHeadingRef.current?.focus();
    } else {
      serviceSelectRef.current?.focus();
    }
  }, [isOpen, step]);

  // Body scroll lock, Escape handling, and Tab focus trap (independent of step)
  useEffect(() => {
    if (!isOpen) return;

    const releaseScrollLock = acquireBodyScrollLock();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeInquiry();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      releaseScrollLock();
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeInquiry]);

  if (!isOpen) return null;

  const selectedServiceLabel = resolveServiceLabel(draft.service);
  const hasDraftText = Boolean(
    draft.contactNumber || draft.workEmail || draft.companyName || draft.message,
  );

  const focusField = (field: Exclude<InquiryFieldName, 'service'>) => {
    const idMap: Record<Exclude<InquiryFieldName, 'service'>, string> = {
      contactNumber: phoneId,
      workEmail: emailId,
      companyName: companyId,
      message: messageId,
    };
    document.getElementById(idMap[field])?.focus();
  };

  const handleFieldChange = (field: Exclude<InquiryFieldName, 'service'>, value: string) => {
    const nextDraft = { ...draft, [field]: value };
    updateDraft({ [field]: value });
    setSubmitError(null);
    if (hasAttemptedSubmit) {
      setErrors(validateInquiryDraft(nextDraft));
    }
  };

  const handleReviewSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setHasAttemptedSubmit(true);
    setSubmitError(null);

    const validationErrors = validateInquiryDraft(draft);
    setErrors(validationErrors);

    if (hasInquiryErrors(validationErrors)) {
      const firstInvalidField = (
        ['contactNumber', 'workEmail', 'companyName', 'message'] as const
      ).find((key) => Boolean(validationErrors[key]));
      if (firstInvalidField) {
        focusField(firstInvalidField);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitInquiryDraft(draft, pathname);
      setSubmissionResult(result);
      if (result.mode === 'submitted' && auth?.user) {
        void auth.refreshSession();
      }
      setStep('review');
      window.requestAnimationFrame(() => {
        if (bodyRef.current) {
          bodyRef.current.scrollTop = 0;
        }
        reviewHeadingRef.current?.focus();
      });
    } catch (error) {
      if (error instanceof InquirySubmissionError) {
        setSubmitError(error.message);
        if (error.fieldErrors && hasInquiryErrors(error.fieldErrors)) {
          setErrors(error.fieldErrors);
          const firstField = (
            ['contactNumber', 'workEmail', 'companyName', 'message'] as const
          ).find((key) => Boolean(error.fieldErrors?.[key]));
          if (firstField) {
            focusField(firstField);
          }
        }
      } else {
        setSubmitError('Something went wrong while preparing your inquiry. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditDetails = () => {
    setStep('form');
    setSubmitError(null);
    window.requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
      serviceSelectRef.current?.focus();
    });
  };

  const handleClearForm = () => {
    resetDraft();
    setErrors({});
    setSubmitError(null);
    setHasAttemptedSubmit(false);
    setSubmissionResult(null);
    setStep('form');
    window.requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
      serviceSelectRef.current?.focus();
    });
  };

  const handleAuthSuccess = (authenticatedUser: AuthUser) => {
    applyUserProfile(authenticatedUser);
    setErrors({});
    setSubmitError(null);
    setHasAttemptedSubmit(false);
    setStep('form');
  };

  const handleRestoreProfile = () => {
    if (!auth?.user) return;
    applyUserProfile(auth.user, { overwrite: true });
    setErrors((prev) => ({
      ...prev,
      contactNumber: undefined,
      workEmail: undefined,
      companyName: undefined,
    }));
    setSubmitError(null);
  };

  const signedInUser = auth?.user ?? null;
  const isProfileDirty = Boolean(
    signedInUser &&
      (draft.contactNumber !== signedInUser.phoneNumber ||
        draft.workEmail !== signedInUser.workEmail ||
        draft.companyName !== signedInUser.companyName),
  );

  const isSubmitted = submissionResult?.mode === 'submitted';
  const phoneDescribedBy = [
    `${phoneId}-hint`,
    errors.contactNumber ? `${phoneId}-error` : null,
  ]
    .filter(Boolean)
    .join(' ');

  const dialogNode = (
    <div
      className="inquiry-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeInquiry();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="inquiry-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="inquiry-header">
          <div>
            <span className="eyebrow">Converza Solutions · Inquiry</span>
            <h2
              id={titleId}
              className="heading-card"
              style={{ marginTop: 4 }}
              tabIndex={step === 'review' ? -1 : undefined}
              ref={step === 'review' ? reviewHeadingRef : undefined}
            >
              {step === 'auth'
                ? 'Sign in to continue'
                : step === 'review'
                  ? isSubmitted
                    ? 'Inquiry received'
                    : 'Review your inquiry'
                  : 'Make an inquiry'}
            </h2>
          </div>

          <button
            type="button"
            className="inquiry-close-btn"
            onClick={closeInquiry}
            aria-label="Close inquiry dialog"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {step === 'auth' ? (
          <InquiryAuthGate
            selectedServiceLabel={selectedServiceLabel}
            bodyRef={bodyRef}
            firstFieldRef={authFirstFieldRef}
            onAuthenticated={handleAuthSuccess}
            onContinuePreview={() => setStep('form')}
            onCancel={closeInquiry}
          />
        ) : step === 'form' ? (
          <>
            <div ref={bodyRef} className="inquiry-body">
              <div className="inquiry-service-banner">
                <div className="inquiry-service-head">
                  <span className="eyebrow">Selected service</span>
                  <Badge tone="dark">{selectedServiceLabel}</Badge>
                </div>

                <div className="field-group">
                  <label htmlFor={serviceId} className="field-label">
                    Service focus
                  </label>
                  <select
                    ref={serviceSelectRef}
                    id={serviceId}
                    name="service"
                    className="field-control"
                    value={draft.service}
                    onChange={(e) =>
                      setService(e.target.value as InquiryServiceChoice)
                    }
                  >
                    <option value={HELP_ME_CHOOSE_VALUE}>
                      Help me choose (general inquiry)
                    </option>
                    {SERVICES.map((service) => (
                      <option key={service.slug} value={service.slug}>
                        {service.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {signedInUser ? (
                <div className="inquiry-profile-banner" role="note">
                  <div className="inquiry-profile-copy">
                    <strong>Signed in as {signedInUser.fullName}</strong>
                    <span>
                      Details were auto-filled from your account and remain editable below.
                    </span>
                  </div>
                  {isProfileDirty ? (
                    <button
                      type="button"
                      className="inquiry-profile-reset"
                      onClick={handleRestoreProfile}
                    >
                      Reset to account details
                    </button>
                  ) : null}
                </div>
              ) : null}

              {submitError ? (
                <div className="inquiry-error-summary" role="alert">
                  {submitError}
                </div>
              ) : hasAttemptedSubmit && hasInquiryErrors(errors) ? (
                <div className="inquiry-error-summary" role="alert">
                  Please check the highlighted fields below before reviewing your inquiry.
                </div>
              ) : null}

              <form
                id="converza-inquiry-form"
                className="inquiry-form"
                noValidate
                onSubmit={handleReviewSubmit}
              >
                <div className="field-group">
                  <div className="field-label-row">
                    <label htmlFor={phoneId} className="field-label">
                      Contact number
                    </label>
                    <span className="field-hint">International formats accepted</span>
                  </div>
                  <input
                    id={phoneId}
                    name="contactNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={INQUIRY_LIMITS.contactNumberMax}
                    placeholder="+1 555 234 5678"
                    className="field-control"
                    value={draft.contactNumber}
                    onChange={(e) => handleFieldChange('contactNumber', e.target.value)}
                    aria-invalid={Boolean(errors.contactNumber)}
                    aria-describedby={phoneDescribedBy}
                  />
                  <span id={`${phoneId}-hint`} className="field-hint">
                    Include country code when calling from outside your local region.
                  </span>
                  {errors.contactNumber ? (
                    <p id={`${phoneId}-error`} className="field-error" role="alert">
                      {errors.contactNumber}
                    </p>
                  ) : null}
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <label htmlFor={emailId} className="field-label">
                      Work email
                    </label>
                    <span className="field-hint">Required</span>
                  </div>
                  <input
                    id={emailId}
                    name="workEmail"
                    type="email"
                    autoComplete="email"
                    maxLength={INQUIRY_LIMITS.workEmailMax}
                    placeholder="alex@company.com"
                    className="field-control"
                    value={draft.workEmail}
                    onChange={(e) => handleFieldChange('workEmail', e.target.value)}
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
                  <div className="field-label-row">
                    <label htmlFor={companyId} className="field-label">
                      Company name
                    </label>
                    <span className="field-hint">Required</span>
                  </div>
                  <input
                    id={companyId}
                    name="companyName"
                    type="text"
                    autoComplete="organization"
                    maxLength={INQUIRY_LIMITS.companyNameMax}
                    placeholder="Northbridge Logistics"
                    className="field-control"
                    value={draft.companyName}
                    onChange={(e) => handleFieldChange('companyName', e.target.value)}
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
                  <div className="field-label-row">
                    <label htmlFor={messageId} className="field-label">
                      Message
                    </label>
                    <span className="field-hint">
                      {draft.message.length}/{INQUIRY_LIMITS.messageMax}
                    </span>
                  </div>
                  <textarea
                    id={messageId}
                    name="message"
                    rows={4}
                    maxLength={INQUIRY_LIMITS.messageMax}
                    placeholder="Which process would you like to improve?"
                    className="field-control field-textarea"
                    value={draft.message}
                    onChange={(e) => handleFieldChange('message', e.target.value)}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? `${messageId}-error` : undefined}
                  />
                  {errors.message ? (
                    <p id={`${messageId}-error`} className="field-error" role="alert">
                      {errors.message}
                    </p>
                  ) : null}
                </div>
              </form>
            </div>

            <footer className="inquiry-footer">
              <Button
                type="submit"
                form="converza-inquiry-form"
                variant="primary"
                size="md"
                loading={isSubmitting}
              >
                <span>{isSubmitting ? 'Sending...' : 'Review inquiry'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <div className="inquiry-footer-secondary">
                <Button type="button" variant="secondary" size="md" onClick={closeInquiry}>
                  Cancel
                </Button>
                {hasDraftText ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={handleClearForm}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>Clear</span>
                  </Button>
                ) : null}
              </div>
            </footer>
          </>
        ) : (
          <>
            <div ref={bodyRef} className="inquiry-body">
              {isSubmitted ? (
                <div className="submitted-banner" role="status">
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <div>
                    <div>Your inquiry has been submitted.</div>
                    <div
                      style={{
                        fontWeight: 400,
                        fontSize: 'var(--font-size-xs)',
                        marginTop: 4,
                      }}
                    >
                      Reference ID: {submissionResult.inquiryId}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="preview-banner" role="status">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <div>
                    <div>Preview only. Your inquiry has not been sent.</div>
                    <div
                      style={{
                        fontWeight: 400,
                        fontSize: 'var(--font-size-xs)',
                        marginTop: 4,
                      }}
                    >
                      Your draft is held in memory during Part A. Live submission connects once
                      the backend endpoint is configured.
                    </div>
                  </div>
                </div>
              )}

              {submissionResult ? (
                <div className="review-card" aria-label="Entered inquiry summary">
                  <div className="review-row">
                    <span className="review-label">Selected service</span>
                    <span className="review-value">{submissionResult.payload.serviceName}</span>
                  </div>
                  <div className="review-row">
                    <span className="review-label">Contact number</span>
                    <span className="review-value">{submissionResult.payload.contactNumber}</span>
                  </div>
                  <div className="review-row">
                    <span className="review-label">Work email</span>
                    <span className="review-value">{submissionResult.payload.workEmail}</span>
                  </div>
                  <div className="review-row">
                    <span className="review-label">Company name</span>
                    <span className="review-value">{submissionResult.payload.companyName}</span>
                  </div>
                  <div className="review-row">
                    <span className="review-label">Message</span>
                    <span className="review-value">{submissionResult.payload.message}</span>
                  </div>
                </div>
              ) : null}
            </div>

            <footer className="inquiry-footer">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => {
                  if (isSubmitted) {
                    resetDraft();
                  }
                  closeInquiry();
                }}
              >
                {isSubmitted ? 'Done' : 'Done previewing'}
              </Button>
              <div className="inquiry-footer-secondary">
                {!isSubmitted ? (
                  <Button type="button" variant="secondary" size="md" onClick={handleEditDetails}>
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Edit details</span>
                  </Button>
                ) : null}
                <Button type="button" variant="ghost" size="md" onClick={handleClearForm}>
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Start new</span>
                </Button>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialogNode, document.body) : dialogNode;
}
