import type { StoredInquiry } from '../inquiries/repository.js';

export interface EmailDeliveryResult {
  status: 'sent' | 'failed' | 'not_configured';
  provider?: 'resend' | 'smtp';
  error?: string;
}

export type InquiryNotifier = (inquiry: StoredInquiry) => Promise<EmailDeliveryResult>;

const SERVICE_LABELS_BY_SLUG: Record<string, string> = {
  'whatsapp-automation': 'WhatsApp Automation',
  'linkedin-automation': 'LinkedIn Automation',
  'find-your-leads': 'Find Your Leads',
  'custom-application-development': 'Custom Application Development',
  'custom-software-development': 'Custom Software Development',
  'custom-crm': 'Custom CRM',
  'custom-erp': 'Custom ERP',
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function resolveToolContext(inquiry: StoredInquiry): {
  subjectTool: string;
  primaryToolDisplay: string;
  toolSlugDisplay: string;
  sourcePageDisplay: string;
  guidanceLabel: string;
} {
  const pathMatch = inquiry.sourcePath.match(/^\/services\/([^/?#]+)/);
  const pageSlug = pathMatch?.[1] ?? null;
  const pageToolName = pageSlug ? SERVICE_LABELS_BY_SLUG[pageSlug] ?? pageSlug : null;

  const explicitSlug = inquiry.serviceSlug?.trim() || null;
  const explicitToolName =
    (explicitSlug ? SERVICE_LABELS_BY_SLUG[explicitSlug] : null) ||
    inquiry.serviceName.trim() ||
    'Help me choose';

  const sourcePageDisplay = pageToolName
    ? `${pageToolName} (${inquiry.sourcePath})`
    : inquiry.sourcePath === '/'
      ? 'Home (/)'
      : inquiry.sourcePath === '/services'
        ? 'All Services (/services)'
        : inquiry.sourcePath;

  if (!inquiry.isGeneralGuidance || explicitSlug) {
    return {
      subjectTool: explicitToolName,
      primaryToolDisplay: explicitSlug ? `${explicitToolName} (${explicitSlug})` : explicitToolName,
      toolSlugDisplay: explicitSlug ?? 'custom',
      sourcePageDisplay,
      guidanceLabel: 'Specific Tool / Service Selected',
    };
  }

  if (pageToolName) {
    return {
      subjectTool: `${pageToolName} (Help me choose)`,
      primaryToolDisplay: `Help me choose — raised from ${pageToolName}`,
      toolSlugDisplay: `${pageSlug} (via page context)`,
      sourcePageDisplay,
      guidanceLabel: 'General Guidance (Raised on Tool Page)',
    };
  }

  return {
    subjectTool: 'General Inquiry (Help me choose)',
    primaryToolDisplay: 'Help me choose (General Inquiry)',
    toolSlugDisplay: 'general-guidance',
    sourcePageDisplay,
    guidanceLabel: 'General Guidance (Help me choose)',
  };
}

export function formatInquiryEmailContent(inquiry: StoredInquiry): {
  subject: string;
  text: string;
  html: string;
} {
  const toolCtx = resolveToolContext(inquiry);
  const subject = `[Converza Inquiry] ${toolCtx.subjectTool} — ${inquiry.companyName}`;
  const receivedIst = new Date(inquiry.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const text = [
    'New Converza Solutions Inquiry',
    '==============================',
    `Tool / Service: ${toolCtx.primaryToolDisplay}`,
    `Tool Slug:      ${toolCtx.toolSlugDisplay}`,
    `Inquiry Type:   ${toolCtx.guidanceLabel}`,
    `Raised From:    ${toolCtx.sourcePageDisplay}`,
    `Reference ID:   ${inquiry.id}`,
    `Company:        ${inquiry.companyName}`,
    `Work Email:     ${inquiry.workEmail}`,
    `Phone / WA:     ${inquiry.contactNumber}`,
    `Status:         ${inquiry.status}`,
    `Received:       ${receivedIst} IST (${inquiry.createdAt})`,
    '',
    'Message:',
    inquiry.message,
  ].join('\n');

  const html = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
    <div style="max-width:620px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; overflow:hidden;">
      <div style="background:#0a1020; color:#ffffff; padding:20px 24px;">
        <div style="font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#38bdf8; font-weight:700;">
          Converza Solutions · New Lead Inquiry
        </div>
        <h1 style="margin:6px 0 0; font-size:20px; font-weight:700; color:#ffffff;">
          ${escapeHtml(toolCtx.subjectTool)} — ${escapeHtml(inquiry.companyName)}
        </h1>
        <div style="margin-top:10px; display:inline-block; padding:5px 11px; border-radius:999px; background:#1e293b; border:1px solid #38bdf8; color:#bae6fd; font-size:12px; font-weight:600;">
          Tool / Service: ${escapeHtml(toolCtx.primaryToolDisplay)}
        </div>
      </div>

      <div style="padding:24px;">
        <table style="width:100%; border-collapse:collapse; font-size:14px;">
          <tr>
            <td style="padding:8px 0; color:#64748b; width:150px; font-weight:600;">Tool / Service</td>
            <td style="padding:8px 0; color:#0f172a; font-weight:700;">${escapeHtml(toolCtx.primaryToolDisplay)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Tool Slug / ID</td>
            <td style="padding:8px 0; color:#334155; font-family:monospace;">${escapeHtml(toolCtx.toolSlugDisplay)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Inquiry Type</td>
            <td style="padding:8px 0; color:#334155;">${escapeHtml(toolCtx.guidanceLabel)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Raised From Page</td>
            <td style="padding:8px 0; color:#334155;">${escapeHtml(toolCtx.sourcePageDisplay)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Company</td>
            <td style="padding:8px 0; color:#0f172a; font-weight:600;">${escapeHtml(inquiry.companyName)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Work Email</td>
            <td style="padding:8px 0;">
              <a href="mailto:${escapeHtml(inquiry.workEmail)}" style="color:#1d4ed8; font-weight:600; text-decoration:none;">
                ${escapeHtml(inquiry.workEmail)}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Phone / WhatsApp</td>
            <td style="padding:8px 0;">
              <a href="tel:${escapeHtml(inquiry.contactNumber)}" style="color:#0f172a; font-weight:600; text-decoration:none;">
                ${escapeHtml(inquiry.contactNumber)}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Reference ID</td>
            <td style="padding:8px 0; color:#0f172a; font-family:monospace;">${escapeHtml(inquiry.id)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#64748b; font-weight:600;">Received</td>
            <td style="padding:8px 0; color:#334155;">${escapeHtml(receivedIst)} IST</td>
          </tr>
        </table>

        <div style="margin-top:20px; padding:16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
          <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.06em; color:#64748b; font-weight:700; margin-bottom:6px;">
            Client Message
          </div>
          <p style="margin:0; font-size:14px; line-height:1.6; color:#0f172a; white-space:pre-wrap;">${escapeHtml(inquiry.message)}</p>
        </div>

        <p style="margin:18px 0 0; font-size:12px; color:#64748b;">
          Reply directly to this email to respond to <strong>${escapeHtml(inquiry.workEmail)}</strong>.
        </p>
      </div>
    </div>
  </div>`;

  return { subject, text, html };
}
