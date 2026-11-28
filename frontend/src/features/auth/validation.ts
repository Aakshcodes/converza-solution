import { normalizePhoneInput } from '../inquiries/validation';
import type { AuthFieldErrors, LoginPayload, SignupPayload } from './types';

export const AUTH_EMAIL_PATTERN =
  /^[^\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

export const AUTH_PHONE_PATTERN = /^\+?[\d\s().-]+$/;

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 12 || (/[a-z]/.test(password) && /[A-Z]/.test(password))) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const clamped = Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;
  const labels = {
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  } as const;
  return { score: clamped, label: labels[clamped] };
}

export function validateLoginFields(input: { workEmail: string; password: string }): {
  errors: AuthFieldErrors;
  payload: LoginPayload;
} {
  const errors: AuthFieldErrors = {};
  const trimmedEmail = input.workEmail.trim();

  if (!trimmedEmail || !AUTH_EMAIL_PATTERN.test(trimmedEmail)) {
    errors.workEmail = 'Enter a valid work email address.';
  }
  if (!input.password) {
    errors.password = 'Enter your password.';
  }

  return {
    errors,
    payload: {
      workEmail: trimmedEmail,
      password: input.password,
    },
  };
}

export function validateSignupFields(input: {
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle: string;
  password: string;
  confirmPassword: string;
}): {
  errors: AuthFieldErrors;
  payload: SignupPayload;
} {
  const errors: AuthFieldErrors = {};
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.workEmail.trim();
  const trimmedCompany = input.companyName.trim();
  const normalizedPhone = normalizePhoneInput(input.phoneNumber);
  const phoneDigits = normalizedPhone.replace(/\D/g, '');
  const trimmedRole = input.jobTitle.trim();

  if (!trimmedName || trimmedName.length < 2) {
    errors.fullName = 'Enter your full name (at least 2 characters).';
  }
  if (!trimmedEmail || !AUTH_EMAIL_PATTERN.test(trimmedEmail)) {
    errors.workEmail = 'Enter a valid work email address (for example, alex@company.com).';
  }
  if (!trimmedCompany || trimmedCompany.length < 2) {
    errors.companyName = 'Enter your company or organization name.';
  }
  if (
    !normalizedPhone ||
    !AUTH_PHONE_PATTERN.test(normalizedPhone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    errors.phoneNumber = 'Enter a valid phone or WhatsApp number (7–15 digits).';
  }
  if (trimmedRole.length > 80) {
    errors.jobTitle = 'Role or title must be 80 characters or fewer.';
  }
  if (
    !input.password ||
    input.password.length < 8 ||
    !/[A-Za-z]/.test(input.password) ||
    !/\d/.test(input.password)
  ) {
    errors.password =
      'Use at least 8 characters including at least one letter and one number.';
  }
  if (!input.confirmPassword || input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    errors,
    payload: {
      fullName: trimmedName,
      workEmail: trimmedEmail,
      companyName: trimmedCompany,
      phoneNumber: normalizedPhone,
      jobTitle: trimmedRole,
      password: input.password,
    },
  };
}
