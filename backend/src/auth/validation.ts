import { normalizePhoneInput } from '../inquiries/validation.js';

export const AUTH_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 80,
  workEmailMax: 254,
  companyNameMin: 2,
  companyNameMax: 120,
  phoneNumberMax: 30,
  jobTitleMax: 80,
  passwordMin: 8,
  passwordMax: 128,
} as const;

export interface ValidatedSignupInput {
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle: string;
  password: string;
}

export interface ValidatedLoginInput {
  workEmail: string;
  password: string;
}

export type AuthFieldErrors = Partial<
  Record<
    'fullName' | 'workEmail' | 'companyName' | 'phoneNumber' | 'jobTitle' | 'password',
    string
  >
>;

const ALLOWED_PHONE_PATTERN = /^\+?[\d\s().-]+$/;
const EMAIL_PATTERN =
  /^[^\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

export function validateSignupPayload(body: unknown):
  | { ok: true; data: ValidatedSignupInput }
  | { ok: false; fieldErrors: AuthFieldErrors } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      fieldErrors: { workEmail: 'Request body must be a JSON object.' },
    };
  }

  const record = body as Record<string, unknown>;
  const fieldErrors: AuthFieldErrors = {};

  const fullName = typeof record.fullName === 'string' ? record.fullName.trim() : '';
  if (!fullName) {
    fieldErrors.fullName = 'Enter your full name.';
  } else if (fullName.length < AUTH_LIMITS.fullNameMin) {
    fieldErrors.fullName = `Full name must be at least ${AUTH_LIMITS.fullNameMin} characters.`;
  } else if (fullName.length > AUTH_LIMITS.fullNameMax) {
    fieldErrors.fullName = `Full name must be ${AUTH_LIMITS.fullNameMax} characters or fewer.`;
  }

  const rawEmail = typeof record.workEmail === 'string' ? record.workEmail : '';
  const workEmail = rawEmail.trim().toLowerCase();
  if (!workEmail) {
    fieldErrors.workEmail = 'Enter a valid work email address.';
  } else if (workEmail.length > AUTH_LIMITS.workEmailMax || !EMAIL_PATTERN.test(workEmail)) {
    fieldErrors.workEmail = 'Enter a valid work email address (for example, alex@company.com).';
  }

  const companyName = typeof record.companyName === 'string' ? record.companyName.trim() : '';
  if (!companyName) {
    fieldErrors.companyName = 'Enter your company or organization name.';
  } else if (companyName.length < AUTH_LIMITS.companyNameMin) {
    fieldErrors.companyName = `Company name must be at least ${AUTH_LIMITS.companyNameMin} characters.`;
  } else if (companyName.length > AUTH_LIMITS.companyNameMax) {
    fieldErrors.companyName = `Company name must be ${AUTH_LIMITS.companyNameMax} characters or fewer.`;
  }

  const rawPhone = typeof record.phoneNumber === 'string' ? record.phoneNumber : '';
  const phoneNumber = normalizePhoneInput(rawPhone);
  const digitsOnly = phoneNumber.replace(/\D/g, '');
  if (!phoneNumber) {
    fieldErrors.phoneNumber = 'Enter a contact or WhatsApp number.';
  } else if (phoneNumber.length > AUTH_LIMITS.phoneNumberMax) {
    fieldErrors.phoneNumber = `Phone number must be ${AUTH_LIMITS.phoneNumberMax} characters or fewer.`;
  } else if (!ALLOWED_PHONE_PATTERN.test(phoneNumber) || !/\d/.test(phoneNumber)) {
    fieldErrors.phoneNumber = 'Use digits with an optional leading +, spaces, or hyphens.';
  } else if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    fieldErrors.phoneNumber = 'Enter between 7 and 15 digits including country code.';
  }

  const jobTitle = typeof record.jobTitle === 'string' ? record.jobTitle.trim() : '';
  if (jobTitle.length > AUTH_LIMITS.jobTitleMax) {
    fieldErrors.jobTitle = `Role or title must be ${AUTH_LIMITS.jobTitleMax} characters or fewer.`;
  }

  const password = typeof record.password === 'string' ? record.password : '';
  if (!password) {
    fieldErrors.password = 'Create a password.';
  } else if (password.length < AUTH_LIMITS.passwordMin) {
    fieldErrors.password = `Password must be at least ${AUTH_LIMITS.passwordMin} characters.`;
  } else if (password.length > AUTH_LIMITS.passwordMax) {
    fieldErrors.password = `Password must be ${AUTH_LIMITS.passwordMax} characters or fewer.`;
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    fieldErrors.password = 'Password must include at least one letter and one number.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      fullName,
      workEmail,
      companyName,
      phoneNumber,
      jobTitle,
      password,
    },
  };
}

export function validateLoginPayload(body: unknown):
  | { ok: true; data: ValidatedLoginInput }
  | { ok: false; fieldErrors: AuthFieldErrors } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      fieldErrors: { workEmail: 'Request body must be a JSON object.' },
    };
  }

  const record = body as Record<string, unknown>;
  const fieldErrors: AuthFieldErrors = {};

  const rawEmail = typeof record.workEmail === 'string' ? record.workEmail : '';
  const workEmail = rawEmail.trim().toLowerCase();
  if (!workEmail || workEmail.length > AUTH_LIMITS.workEmailMax || !EMAIL_PATTERN.test(workEmail)) {
    fieldErrors.workEmail = 'Enter a valid work email address.';
  }

  const password = typeof record.password === 'string' ? record.password : '';
  if (!password) {
    fieldErrors.password = 'Enter your password.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      workEmail,
      password,
    },
  };
}
