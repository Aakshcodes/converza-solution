export const VALID_SERVICE_SLUGS = [
  'whatsapp-automation',
  'linkedin-automation',
  'find-your-leads',
  'custom-application-development',
  'custom-software-development',
  'custom-crm',
  'custom-erp',
] as const;

export type ServiceSlug = (typeof VALID_SERVICE_SLUGS)[number];

export const INQUIRY_STATUSES = ['received', 'contacted', 'qualified', 'archived'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_LIMITS = {
  contactNumberMax: 30,
  workEmailMax: 254,
  companyNameMin: 2,
  companyNameMax: 120,
  messageMin: 10,
  messageMax: 2000,
  serviceNameMax: 120,
  sourcePathMax: 200,
} as const;

export interface ValidatedInquiryInput {
  serviceSlug: ServiceSlug | null;
  serviceName: string;
  isGeneralGuidance: boolean;
  contactNumber: string;
  workEmail: string;
  companyName: string;
  message: string;
  sourcePath: string;
  capturedAt: string;
}

export type InquiryFieldErrors = Partial<
  Record<'service' | 'contactNumber' | 'workEmail' | 'companyName' | 'message', string>
>;

const ALLOWED_PHONE_PATTERN = /^\+?[\d\s().-]+$/;
const EMAIL_PATTERN =
  /^[^\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

export function normalizePhoneInput(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function sanitizeSourcePath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim().split('?')[0].split('#')[0];
  if (!trimmed.startsWith('/')) return '/';
  return trimmed.slice(0, INQUIRY_LIMITS.sourcePathMax);
}

function normalizeCapturedAt(raw: unknown): string {
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

export function validateInquiryPayload(body: unknown):
  | { ok: true; data: ValidatedInquiryInput }
  | { ok: false; fieldErrors: InquiryFieldErrors } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      fieldErrors: {
        message: 'Inquiry payload must be a JSON object.',
      },
    };
  }

  const record = body as Record<string, unknown>;
  const fieldErrors: InquiryFieldErrors = {};

  const rawSlug = record.serviceSlug;
  let serviceSlug: ServiceSlug | null = null;
  if (rawSlug !== null && rawSlug !== undefined && rawSlug !== '' && rawSlug !== 'help-me-choose') {
    if (
      typeof rawSlug !== 'string' ||
      !VALID_SERVICE_SLUGS.includes(rawSlug as ServiceSlug)
    ) {
      fieldErrors.service = 'Select a valid service or choose general guidance.';
    } else {
      serviceSlug = rawSlug as ServiceSlug;
    }
  }

  const isGeneralGuidance =
    typeof record.isGeneralGuidance === 'boolean'
      ? record.isGeneralGuidance
      : serviceSlug === null;

  const rawServiceName = typeof record.serviceName === 'string' ? record.serviceName.trim() : '';
  const serviceName = (rawServiceName || (isGeneralGuidance ? 'Help me choose' : serviceSlug ?? 'Help me choose')).slice(
    0,
    INQUIRY_LIMITS.serviceNameMax,
  );

  const rawPhone = typeof record.contactNumber === 'string' ? record.contactNumber : '';
  const contactNumber = normalizePhoneInput(rawPhone);
  const digitsOnly = contactNumber.replace(/\D/g, '');
  if (!contactNumber) {
    fieldErrors.contactNumber = 'Enter a contact number so our team can reach you.';
  } else if (contactNumber.length > INQUIRY_LIMITS.contactNumberMax) {
    fieldErrors.contactNumber = `Contact number must be ${INQUIRY_LIMITS.contactNumberMax} characters or fewer.`;
  } else if (!ALLOWED_PHONE_PATTERN.test(contactNumber) || !/\d/.test(contactNumber)) {
    fieldErrors.contactNumber =
      'Use digits with an optional leading +, spaces, hyphens, or parentheses (for example, +1 555 234 5678).';
  } else if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    fieldErrors.contactNumber = 'Enter between 7 and 15 digits including country or area code.';
  }

  const rawEmail = typeof record.workEmail === 'string' ? record.workEmail : '';
  const workEmail = rawEmail.trim().toLowerCase();
  if (!workEmail) {
    fieldErrors.workEmail = 'Enter your work email address.';
  } else if (workEmail.length > INQUIRY_LIMITS.workEmailMax || !EMAIL_PATTERN.test(workEmail)) {
    fieldErrors.workEmail = 'Enter a valid email address (for example, alex@company.com).';
  }

  const rawCompany = typeof record.companyName === 'string' ? record.companyName : '';
  const companyName = rawCompany.trim();
  if (!companyName) {
    fieldErrors.companyName = 'Enter your company or organization name.';
  } else if (companyName.length < INQUIRY_LIMITS.companyNameMin) {
    fieldErrors.companyName = `Company name must be at least ${INQUIRY_LIMITS.companyNameMin} characters.`;
  } else if (companyName.length > INQUIRY_LIMITS.companyNameMax) {
    fieldErrors.companyName = `Company name must be ${INQUIRY_LIMITS.companyNameMax} characters or fewer.`;
  }

  const rawMessage = typeof record.message === 'string' ? record.message : '';
  const message = rawMessage.trim();
  if (!message) {
    fieldErrors.message = 'Briefly describe the workflow or process you want to improve.';
  } else if (message.length < INQUIRY_LIMITS.messageMin) {
    fieldErrors.message = `Add a little more context (at least ${INQUIRY_LIMITS.messageMin} characters) so we can prepare.`;
  } else if (message.length > INQUIRY_LIMITS.messageMax) {
    fieldErrors.message = `Message must be ${INQUIRY_LIMITS.messageMax} characters or fewer.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      serviceSlug,
      serviceName,
      isGeneralGuidance,
      contactNumber,
      workEmail,
      companyName,
      message,
      sourcePath: sanitizeSourcePath(record.sourcePath),
      capturedAt: normalizeCapturedAt(record.capturedAt),
    },
  };
}
