import nodemailer from 'nodemailer';
import type { AppEnv } from '../config/env.js';
import type { StoredInquiry } from '../inquiries/repository.js';
import {
  formatInquiryEmailContent,
  type EmailDeliveryResult,
  type InquiryNotifier,
} from './emailContent.js';

export { formatInquiryEmailContent, type EmailDeliveryResult, type InquiryNotifier };

export function createInquiryNotifier(env: AppEnv): InquiryNotifier {
  const toEmail = env.INQUIRY_NOTIFY_EMAIL.trim();
  const fromEmail = env.EMAIL_FROM.trim();
  const resendKey = env.RESEND_API_KEY?.trim();
  const smtpHost = env.SMTP_HOST?.trim();
  const smtpUser = env.SMTP_USER?.trim();
  const smtpPass = env.SMTP_PASS?.trim();

  const transporter =
    smtpHost && smtpUser && smtpPass
      ? nodemailer.createTransport({
          host: smtpHost,
          port: env.SMTP_PORT,
          secure: env.SMTP_SECURE,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
          connectionTimeout: 6000,
          greetingTimeout: 6000,
          socketTimeout: 8000,
        })
      : null;

  let warnedNotConfigured = false;

  return async (inquiry: StoredInquiry): Promise<EmailDeliveryResult> => {
    const { subject, text, html } = formatInquiryEmailContent(inquiry);

    if (resendKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [toEmail],
            reply_to: inquiry.workEmail,
            subject,
            text,
            html,
          }),
          signal: AbortSignal.timeout(8000),
        });

        if (!res.ok) {
          const errText = await res.text();
          return {
            status: 'failed',
            provider: 'resend',
            error: `Resend HTTP ${res.status}: ${errText.slice(0, 240)}`,
          };
        }

        return { status: 'sent', provider: 'resend' };
      } catch (err) {
        return {
          status: 'failed',
          provider: 'resend',
          error: err instanceof Error ? err.message : 'Resend request failed',
        };
      }
    }

    if (transporter) {
      try {
        await transporter.sendMail({
          from: fromEmail,
          to: toEmail,
          replyTo: inquiry.workEmail,
          subject,
          text,
          html,
        });
        return { status: 'sent', provider: 'smtp' };
      } catch (err) {
        return {
          status: 'failed',
          provider: 'smtp',
          error: err instanceof Error ? err.message : 'SMTP send failed',
        };
      }
    }

    if (!warnedNotConfigured) {
      warnedNotConfigured = true;
      console.warn(
        `[Converza Email] Inquiry stored in PostgreSQL, but SMTP_PASS / RESEND_API_KEY is not set yet to deliver to ${toEmail}.`,
      );
    }
    return {
      status: 'not_configured',
      error: `Set SMTP_PASS (Gmail App Password) or RESEND_API_KEY in backend/.env to deliver to ${toEmail}.`,
    };
  };
}
