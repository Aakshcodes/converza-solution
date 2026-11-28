import type { ServiceSlug } from '../../content/services';

export const HELP_ME_CHOOSE_VALUE = 'help-me-choose' as const;

export type InquiryServiceChoice = ServiceSlug | typeof HELP_ME_CHOOSE_VALUE;

export interface InquiryDraft {
  service: InquiryServiceChoice;
  contactNumber: string;
  workEmail: string;
  companyName: string;
  message: string;
}

export type InquiryFieldName = keyof InquiryDraft;

export type InquiryFieldErrors = Partial<Record<InquiryFieldName, string>>;

/**
 * Typed inquiry payload ready for Part B backend submission (`POST /api/inquiries`).
 */
export interface InquiryPayload {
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

export type InquirySubmissionResult =
  | {
      mode: 'preview';
      payload: InquiryPayload;
    }
  | {
      mode: 'submitted';
      payload: InquiryPayload;
      inquiryId: string;
      receivedAt: string;
    };
