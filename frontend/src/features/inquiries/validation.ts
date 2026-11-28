import { getServiceBySlug } from '../../content/services';
import {
  HELP_ME_CHOOSE_VALUE,
  type InquiryDraft,
  type InquiryFieldErrors,
  type InquiryServiceChoice,
} from './types';

export const INQUIRY_LIMITS = {
  contactNumberMax: 30,
  workEmailMax: 254,
  companyNameMin: 2,
  companyNameMax: 120,
  messageMin: 10,
  messageMax: 2000,
} as const;

export function resolveServiceLabel(choice: InquiryServiceChoice): string {
  if (choice === HELP_ME_CHOOSE_VALUE) {
    return 'Help me choose';
  }
  return getServiceBySlug(choice)?.name ?? 'Help me choose';
}

export function resolveServiceChoiceFromPath(pathname: string): InquiryServiceChoice {
  const match = pathname.match(/^\/services\/([^/?#]+)/);
  if (match?.[1]) {
    const found = getServiceBySlug(match[1]);
    if (found) return found.slug;
  }
  return HELP_ME_CHOOSE_VALUE;
}

export function normalizePhoneInput(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

// Optional single leading '+', followed by digits and standard phone separators
const ALLOWED_PHONE_PATTERN = /^\+?[\d\s().-]+$/;
// Validates local part and dot-separated domain labels with a >=2-letter TLD
const EMAIL_PATTERN =
  /^[^\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

export function validateInquiryDraft(draft: InquiryDraft): InquiryFieldErrors {
  const errors: InquiryFieldErrors = {};

  const phone = normalizePhoneInput(draft.contactNumber);
  const digitsOnly = phone.replace(/\D/g, '');
  if (!phone) {
    errors.contactNumber = 'Enter a contact number so our team can reach you.';
  } else if (phone.length > INQUIRY_LIMITS.contactNumberMax) {
    errors.contactNumber = `Contact number must be ${INQUIRY_LIMITS.contactNumberMax} characters or fewer.`;
  } else if (!ALLOWED_PHONE_PATTERN.test(phone) || !/\d/.test(phone)) {
    errors.contactNumber =
      'Use digits with an optional leading +, spaces, hyphens, or parentheses (for example, +1 555 234 5678).';
  } else if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    errors.contactNumber = 'Enter between 7 and 15 digits including country or area code.';
  }

  const email = draft.workEmail.trim();
  if (!email) {
    errors.workEmail = 'Enter your work email address.';
  } else if (email.length > INQUIRY_LIMITS.workEmailMax || !EMAIL_PATTERN.test(email)) {
    errors.workEmail = 'Enter a valid email address (for example, alex@company.com).';
  }

  const company = draft.companyName.trim();
  if (!company) {
    errors.companyName = 'Enter your company or organization name.';
  } else if (company.length < INQUIRY_LIMITS.companyNameMin) {
    errors.companyName = `Company name must be at least ${INQUIRY_LIMITS.companyNameMin} characters.`;
  } else if (company.length > INQUIRY_LIMITS.companyNameMax) {
    errors.companyName = `Company name must be ${INQUIRY_LIMITS.companyNameMax} characters or fewer.`;
  }

  const message = draft.message.trim();
  if (!message) {
    errors.message = 'Briefly describe the workflow or process you want to improve.';
  } else if (message.length < INQUIRY_LIMITS.messageMin) {
    errors.message = `Add a little more context (at least ${INQUIRY_LIMITS.messageMin} characters) so we can prepare.`;
  } else if (message.length > INQUIRY_LIMITS.messageMax) {
    errors.message = `Message must be ${INQUIRY_LIMITS.messageMax} characters or fewer.`;
  }

  return errors;
}

export function hasInquiryErrors(errors: InquiryFieldErrors): boolean {
  return Object.values(errors).some((msg) => Boolean(msg));
}
