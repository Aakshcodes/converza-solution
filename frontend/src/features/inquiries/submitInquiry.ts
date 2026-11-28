import { getStoredAuthToken } from '../auth/authApi';
import {
  HELP_ME_CHOOSE_VALUE,
  type InquiryDraft,
  type InquiryFieldErrors,
  type InquiryPayload,
  type InquirySubmissionResult,
} from './types';
import { normalizePhoneInput, resolveServiceLabel } from './validation';

export class InquirySubmissionError extends Error {
  readonly fieldErrors?: InquiryFieldErrors;
  readonly retryable: boolean;

  constructor(message: string, options?: { fieldErrors?: InquiryFieldErrors; retryable?: boolean }) {
    super(message);
    this.name = 'InquirySubmissionError';
    this.fieldErrors = options?.fieldErrors;
    this.retryable = options?.retryable ?? true;
  }
}

/**
 * Converts an in-memory inquiry draft into the typed Part B API payload.
 */
export function createInquiryPayload(
  draft: InquiryDraft,
  sourcePath: string,
): InquiryPayload {
  const isGeneralGuidance = draft.service === HELP_ME_CHOOSE_VALUE;
  const serviceSlug = draft.service === HELP_ME_CHOOSE_VALUE ? null : draft.service;
  return {
    serviceSlug,
    serviceName: resolveServiceLabel(draft.service),
    isGeneralGuidance,
    contactNumber: normalizePhoneInput(draft.contactNumber),
    workEmail: draft.workEmail.trim(),
    companyName: draft.companyName.trim(),
    message: draft.message.trim(),
    sourcePath,
    capturedAt: new Date().toISOString(),
  };
}

/**
 * Part A / Part B integration boundary:
 * - When `VITE_API_BASE_URL` is unset (Part A), keeps draft data strictly in memory
 *   and returns a local preview result with zero network calls or console logging.
 * - When `VITE_API_BASE_URL` is configured (Part B), POSTs the typed payload to
 *   `${VITE_API_BASE_URL}/api/inquiries` and maps structured validation or retry errors.
 */
export async function submitInquiryDraft(
  draft: InquiryDraft,
  sourcePath: string,
  apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined,
): Promise<InquirySubmissionResult> {
  const payload = createInquiryPayload(draft, sourcePath);
  const trimmedBase = apiBaseUrl?.trim().replace(/\/+$/, '');

  if (!trimmedBase) {
    return {
      mode: 'preview',
      payload,
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getStoredAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${trimmedBase}/api/inquiries`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    throw new InquirySubmissionError(
      'Unable to reach the inquiry service. Your details are still saved here—please try again.',
      { retryable: true },
    );
  }

  if (response.ok) {
    const data = (await response.json()) as {
      id?: string;
      receivedAt?: string;
    };
    return {
      mode: 'submitted',
      payload,
      inquiryId: data.id ?? 'pending',
      receivedAt: data.receivedAt ?? payload.capturedAt,
    };
  }

  let errorBody: { message?: string; fieldErrors?: InquiryFieldErrors } | null = null;
  try {
    errorBody = (await response.json()) as {
      message?: string;
      fieldErrors?: InquiryFieldErrors;
    };
  } catch {
    errorBody = null;
  }

  if (response.status === 400 || response.status === 422) {
    throw new InquirySubmissionError(
      errorBody?.message || 'Please check the highlighted fields and try again.',
      {
        fieldErrors: errorBody?.fieldErrors,
        retryable: false,
      },
    );
  }

  throw new InquirySubmissionError(
    errorBody?.message ||
      'We could not submit your inquiry right now. Your entered details remain preserved—please retry.',
    { retryable: true },
  );
}
