import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';
import type { InquiryStatus, ValidatedInquiryInput } from './validation.js';

export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed' | 'not_configured';

export interface StoredInquiry extends ValidatedInquiryInput {
  id: string;
  status: InquiryStatus;
  emailStatus: EmailDeliveryStatus;
  emailError: string | null;
  emailSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInquiryUpdate {
  status?: InquiryStatus;
  serviceName?: string;
  companyName?: string;
  workEmail?: string;
  contactNumber?: string;
  message?: string;
}

export interface InquiryRepository {
  create(input: ValidatedInquiryInput): Promise<StoredInquiry>;
  list(options?: { limit?: number; status?: InquiryStatus }): Promise<StoredInquiry[]>;
  updateStatus(id: string, status: InquiryStatus): Promise<StoredInquiry | null>;
  updateByAdmin(id: string, update: AdminInquiryUpdate): Promise<StoredInquiry | null>;
  deleteById(id: string): Promise<boolean>;
  updateEmailDelivery(
    id: string,
    delivery: { status: EmailDeliveryStatus; error?: string | null },
  ): Promise<void>;
}

interface InquiryRow {
  id: string;
  service_slug: string | null;
  service_name: string;
  is_general_guidance: boolean;
  contact_number: string;
  work_email: string;
  company_name: string;
  message: string;
  source_path: string;
  captured_at: Date | string;
  status: InquiryStatus;
  email_status: EmailDeliveryStatus | null;
  email_error: string | null;
  email_sent_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function toIso(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : String(val);
}

function mapRow(row: InquiryRow): StoredInquiry {
  return {
    id: row.id,
    serviceSlug: row.service_slug as StoredInquiry['serviceSlug'],
    serviceName: row.service_name,
    isGeneralGuidance: row.is_general_guidance,
    contactNumber: row.contact_number,
    workEmail: row.work_email,
    companyName: row.company_name,
    message: row.message,
    sourcePath: row.source_path,
    capturedAt: toIso(row.captured_at) ?? new Date().toISOString(),
    status: row.status,
    emailStatus: row.email_status ?? 'pending',
    emailError: row.email_error ?? null,
    emailSentAt: toIso(row.email_sent_at),
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    updatedAt: toIso(row.updated_at) ?? new Date().toISOString(),
  };
}

export function createPostgresInquiryRepository(): InquiryRepository {
  return {
    async create(input) {
      const pool = getPool();
      const id = `inq_${crypto.randomUUID()}`;
      const result = await pool.query<InquiryRow>(
        `
        INSERT INTO inquiries (
          id,
          service_slug,
          service_name,
          is_general_guidance,
          contact_number,
          work_email,
          company_name,
          message,
          source_path,
          captured_at,
          status,
          email_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, 'received', 'pending')
        RETURNING *
        `,
        [
          id,
          input.serviceSlug,
          input.serviceName,
          input.isGeneralGuidance,
          input.contactNumber,
          input.workEmail,
          input.companyName,
          input.message,
          input.sourcePath,
          input.capturedAt,
        ],
      );
      return mapRow(result.rows[0]);
    },

    async list(options = {}) {
      const pool = getPool();
      const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
      if (options.status) {
        const result = await pool.query<InquiryRow>(
          `SELECT * FROM inquiries WHERE status = $1 ORDER BY created_at DESC LIMIT $2`,
          [options.status, limit],
        );
        return result.rows.map(mapRow);
      }
      const result = await pool.query<InquiryRow>(
        `SELECT * FROM inquiries ORDER BY created_at DESC LIMIT $1`,
        [limit],
      );
      return result.rows.map(mapRow);
    },

    async updateStatus(id, status) {
      const pool = getPool();
      const result = await pool.query<InquiryRow>(
        `
        UPDATE inquiries
        SET status = $2, updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, status],
      );
      if (result.rows.length === 0) return null;
      return mapRow(result.rows[0]);
    },

    async updateByAdmin(id, update) {
      const pool = getPool();
      const sets: string[] = [];
      const params: unknown[] = [id];

      if (update.status) {
        params.push(update.status);
        sets.push(`status = $${params.length}`);
      }
      if (typeof update.serviceName === 'string') {
        params.push(update.serviceName.trim());
        sets.push(`service_name = $${params.length}`);
      }
      if (typeof update.companyName === 'string') {
        params.push(update.companyName.trim());
        sets.push(`company_name = $${params.length}`);
      }
      if (typeof update.workEmail === 'string') {
        params.push(update.workEmail.trim().toLowerCase());
        sets.push(`work_email = $${params.length}`);
      }
      if (typeof update.contactNumber === 'string') {
        params.push(update.contactNumber.trim());
        sets.push(`contact_number = $${params.length}`);
      }
      if (typeof update.message === 'string') {
        params.push(update.message.trim());
        sets.push(`message = $${params.length}`);
      }

      if (sets.length === 0) {
        const current = await pool.query<InquiryRow>(`SELECT * FROM inquiries WHERE id = $1 LIMIT 1`, [id]);
        return current.rows[0] ? mapRow(current.rows[0]) : null;
      }

      sets.push(`updated_at = NOW()`);
      const result = await pool.query<InquiryRow>(
        `UPDATE inquiries SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
        params,
      );
      if (result.rows.length === 0) return null;
      return mapRow(result.rows[0]);
    },

    async deleteById(id) {
      const pool = getPool();
      const result = await pool.query(`DELETE FROM inquiries WHERE id = $1`, [id]);
      return (result.rowCount ?? 0) > 0;
    },

    async updateEmailDelivery(id, delivery) {
      const pool = getPool();
      await pool.query(
        `
        UPDATE inquiries
        SET
          email_status = $2,
          email_error = $3,
          email_sent_at = CASE WHEN $2 = 'sent' THEN NOW() ELSE email_sent_at END,
          updated_at = NOW()
        WHERE id = $1
        `,
        [id, delivery.status, delivery.error ?? null],
      );
    },
  };
}
