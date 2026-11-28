import { connect } from 'cloudflare:sockets';
import type { StoredInquiry } from '../../backend/src/inquiries/repository.js';
import {
  formatInquiryEmailContent,
  type EmailDeliveryResult,
  type InquiryNotifier,
} from '../../backend/src/notifications/emailContent.js';

export interface WorkerEmailConfig {
  toEmail: string;
  fromEmail: string;
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort: number;
  smtpUser?: string;
  smtpPass?: string;
}

function encodeUtf8Base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function wrapBase64Lines(b64: string): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join('\r\n');
}

function parseEnvelopeAddress(fromHeader: string, fallback: string): string {
  const match = fromHeader.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  if (match?.[1]) return match[1].trim();
  if (fromHeader.includes('@') && !fromHeader.includes(' ')) return fromHeader.trim();
  return fallback;
}

class SmtpLineReader {
  private readonly reader: ReadableStreamDefaultReader<Uint8Array>;
  private readonly decoder = new TextDecoder();
  private buffer = '';

  constructor(readable: ReadableStream<Uint8Array>) {
    this.reader = readable.getReader();
  }

  async readResponse(): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    while (true) {
      const nlIndex = this.buffer.indexOf('\n');
      if (nlIndex === -1) {
        const chunk = await this.reader.read();
        if (chunk.done) {
          throw new Error('SMTP connection closed unexpectedly before completing response.');
        }
        this.buffer += this.decoder.decode(chunk.value, { stream: true });
        continue;
      }

      const rawLine = this.buffer.slice(0, nlIndex).replace(/\r$/, '');
      this.buffer = this.buffer.slice(nlIndex + 1);
      if (!rawLine) continue;

      lines.push(rawLine);
      const match = rawLine.match(/^(\d{3})([ -])/);
      if (match && match[2] === ' ') {
        return { code: Number(match[1]), lines };
      }
      if (!match) {
        return { code: 0, lines };
      }
    }
  }

  release() {
    try {
      this.reader.releaseLock();
    } catch {
      // Ignore already released lock
    }
  }
}

async function sendViaCloudflareSmtps(
  config: {
    host: string;
    port: number;
    user: string;
    pass: string;
    fromHeader: string;
    toEmail: string;
    replyTo: string;
    subject: string;
    text: string;
    html: string;
  },
): Promise<void> {
  const socket = connect(
    { hostname: config.host, port: config.port },
    { secureTransport: 'on' },
  );

  const lineReader = new SmtpLineReader(socket.readable);
  const writer = socket.writable.getWriter();
  const encoder = new TextEncoder();

  const sendRaw = async (data: string) => {
    await writer.write(encoder.encode(data));
  };

  const sendCommand = async (cmd: string, expectedCodes: number[]) => {
    await sendRaw(`${cmd}\r\n`);
    const resp = await lineReader.readResponse();
    if (!expectedCodes.includes(resp.code)) {
      throw new Error(`SMTP error (${resp.code}): ${resp.lines.join(' | ')}`);
    }
    return resp;
  };

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('SMTP delivery timed out after 10s.')), 10_000);
    });

    const runSmtp = async () => {
      const greeting = await lineReader.readResponse();
      if (greeting.code !== 220) {
        throw new Error(`Unexpected SMTP greeting (${greeting.code}): ${greeting.lines.join(' ')}`);
      }

      await sendCommand('EHLO converza.workers.dev', [250]);
      await sendCommand('AUTH LOGIN', [334]);
      await sendCommand(encodeUtf8Base64(config.user), [334]);
      await sendCommand(encodeUtf8Base64(config.pass), [235]);

      const envelopeFrom = parseEnvelopeAddress(config.fromHeader, config.user);
      await sendCommand(`MAIL FROM:<${envelopeFrom}>`, [250]);
      await sendCommand(`RCPT TO:<${config.toEmail}>`, [250, 251]);
      await sendCommand('DATA', [354]);

      const boundary = `----=_Converza_${crypto.randomUUID().replaceAll('-', '')}`;
      const encodedSubject = `=?UTF-8?B?${encodeUtf8Base64(config.subject)}?=`;
      const mimeBody = [
        `From: ${config.fromHeader}`,
        `To: ${config.toEmail}`,
        `Reply-To: ${config.replyTo}`,
        `Subject: ${encodedSubject}`,
        `Date: ${new Date().toUTCString()}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64Lines(encodeUtf8Base64(config.text)),
        '',
        `--${boundary}`,
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64Lines(encodeUtf8Base64(config.html)),
        '',
        `--${boundary}--`,
      ].join('\r\n');

      // Dot-stuff lines beginning with '.' per RFC 5321
      const safeBody = mimeBody.replace(/(^|\r\n)\./g, '$1..');
      await sendCommand(`${safeBody}\r\n.`, [250]);
      await sendCommand('QUIT', [221]).catch(() => undefined);
    };

    await Promise.race([runSmtp(), timeoutPromise]);
  } finally {
    lineReader.release();
    try {
      writer.releaseLock();
    } catch {
      // Ignore already released writer
    }
    try {
      await socket.close();
    } catch {
      // Ignore close error
    }
  }
}

export function createWorkerInquiryNotifier(config: WorkerEmailConfig): InquiryNotifier {
  const toEmail = config.toEmail.trim();
  const fromEmail = config.fromEmail.trim();
  const resendKey = config.resendApiKey?.trim();
  const smtpHost = config.smtpHost?.trim();
  const smtpUser = config.smtpUser?.trim();
  const smtpPass = config.smtpPass?.trim();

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

    if (smtpHost && smtpUser && smtpPass) {
      try {
        await sendViaCloudflareSmtps({
          host: smtpHost,
          port: config.smtpPort || 465,
          user: smtpUser,
          pass: smtpPass,
          fromHeader: fromEmail,
          toEmail,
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
          error: err instanceof Error ? err.message : 'Worker SMTPS delivery failed',
        };
      }
    }

    return {
      status: 'not_configured',
      error: `Set SMTP_PASS or RESEND_API_KEY secret in Cloudflare Workers to deliver to ${toEmail}.`,
    };
  };
}
