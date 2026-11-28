import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  InquirySubmissionError,
  submitInquiryDraft,
} from './submitInquiry';
import { HELP_ME_CHOOSE_VALUE, type InquiryDraft } from './types';
import {
  hasInquiryErrors,
  INQUIRY_LIMITS,
  resolveServiceChoiceFromPath,
  validateInquiryDraft,
} from './validation';

const VALID_DRAFT: InquiryDraft = {
  service: 'custom-crm',
  contactNumber: '+1 555 234 5678',
  workEmail: 'alex@northbridge.com',
  companyName: 'Northbridge Logistics',
  message: 'We want to consolidate WhatsApp and web form leads into a custom CRM pipeline.',
};

describe('validateInquiryDraft', () => {
  it('accepts valid international inquiry details', () => {
    const errors = validateInquiryDraft(VALID_DRAFT);
    expect(hasInquiryErrors(errors)).toBe(false);
  });

  it('rejects malformed phone numbers with multiple or misplaced plus signs', () => {
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, contactNumber: '++++1234567' }).contactNumber,
    ).toBeDefined();
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, contactNumber: '123+456+7' }).contactNumber,
    ).toBeDefined();
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, contactNumber: '---((()))---' }).contactNumber,
    ).toBeDefined();
  });

  it('rejects phone numbers outside 7 to 15 digits', () => {
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, contactNumber: '123456' }).contactNumber,
    ).toBeDefined();
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, contactNumber: '1234567890123456' }).contactNumber,
    ).toBeDefined();
  });

  it('rejects malformed email domains with leading or consecutive dots', () => {
    expect(validateInquiryDraft({ ...VALID_DRAFT, workEmail: 'a@.com' }).workEmail).toBeDefined();
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, workEmail: 'a@domain..com' }).workEmail,
    ).toBeDefined();
    expect(
      validateInquiryDraft({ ...VALID_DRAFT, workEmail: 'a@-domain.com' }).workEmail,
    ).toBeDefined();
  });

  it('enforces max length limits on company and message', () => {
    expect(
      validateInquiryDraft({
        ...VALID_DRAFT,
        companyName: 'A'.repeat(INQUIRY_LIMITS.companyNameMax + 1),
      }).companyName,
    ).toBeDefined();
    expect(
      validateInquiryDraft({
        ...VALID_DRAFT,
        message: 'M'.repeat(INQUIRY_LIMITS.messageMax + 1),
      }).message,
    ).toBeDefined();
  });
});

describe('submitInquiryDraft', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns preview mode without calling fetch when VITE_API_BASE_URL is unset', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await submitInquiryDraft(
      { ...VALID_DRAFT, service: HELP_ME_CHOOSE_VALUE },
      '/services',
      '',
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.mode).toBe('preview');
    expect(result.payload.serviceSlug).toBeNull();
    expect(result.payload.isGeneralGuidance).toBe(true);
    expect(result.payload.sourcePath).toBe('/services');
  });

  it('POSTs to /api/inquiries when apiBaseUrl is configured', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'inq-123',
          status: 'received',
          receivedAt: '2026-11-28T12:00:00.000Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await submitInquiryDraft(
      VALID_DRAFT,
      '/services/custom-crm',
      'https://api.example.com/',
    );

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.example.com/api/inquiries',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(result.mode).toBe('submitted');
    if (result.mode === 'submitted') {
      expect(result.inquiryId).toBe('inq-123');
    }
  });

  it('surfaces validation fieldErrors on 422 responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Validation failed',
          fieldErrors: { workEmail: 'Use a valid corporate domain.' },
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      submitInquiryDraft(VALID_DRAFT, '/', 'https://api.example.com'),
    ).rejects.toMatchObject({
      name: 'InquirySubmissionError',
      retryable: false,
      fieldErrors: { workEmail: 'Use a valid corporate domain.' },
    } satisfies Partial<InquirySubmissionError>);
  });

  it('infers the active tool slug from service detail paths and falls back otherwise', () => {
    expect(resolveServiceChoiceFromPath('/services/whatsapp-automation')).toBe('whatsapp-automation');
    expect(resolveServiceChoiceFromPath('/services/custom-erp')).toBe('custom-erp');
    expect(resolveServiceChoiceFromPath('/services/unknown-tool')).toBe(HELP_ME_CHOOSE_VALUE);
    expect(resolveServiceChoiceFromPath('/')).toBe(HELP_ME_CHOOSE_VALUE);
  });
});
