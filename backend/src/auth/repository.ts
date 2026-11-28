import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';
import type { ValidatedSignupInput } from './validation.js';

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface UserPermissions {
  canAccessPortal: boolean;
  canSubmitInquiries: boolean;
  canManageUsers: boolean;
  canManageInquiries: boolean;
  canViewActivityLogs: boolean;
  canExportData: boolean;
}

export const PERMISSION_KEYS: ReadonlyArray<keyof UserPermissions> = [
  'canAccessPortal',
  'canSubmitInquiries',
  'canManageUsers',
  'canManageInquiries',
  'canViewActivityLogs',
  'canExportData',
];

export function defaultPermissionsForRole(role: UserRole): UserPermissions {
  if (role === 'admin') {
    return {
      canAccessPortal: true,
      canSubmitInquiries: true,
      canManageUsers: true,
      canManageInquiries: true,
      canViewActivityLogs: true,
      canExportData: true,
    };
  }
  return {
    canAccessPortal: true,
    canSubmitInquiries: true,
    canManageUsers: false,
    canManageInquiries: false,
    canViewActivityLogs: false,
    canExportData: false,
  };
}

export function resolveUserPermissions(
  role: UserRole,
  rawPermissions: unknown,
): UserPermissions {
  const defaults = defaultPermissionsForRole(role);
  if (role === 'admin') {
    return defaults;
  }
  if (!rawPermissions || typeof rawPermissions !== 'object' || Array.isArray(rawPermissions)) {
    return defaults;
  }
  const rec = rawPermissions as Record<string, unknown>;
  const resolved: UserPermissions = { ...defaults };
  for (const key of PERMISSION_KEYS) {
    if (typeof rec[key] === 'boolean') {
      resolved[key] = rec[key];
    }
  }
  return resolved;
}

export interface PublicUser {
  id: string;
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle: string;
  role: UserRole;
  status: UserStatus;
  permissions: UserPermissions;
  adminNotes: string;
  createdAt: string;
  lastLoginAt: string | null;
  lastVisitAt: string | null;
  lastIp: string | null;
  lastUserAgent: string | null;
  lastPath: string | null;
  visitCount: number;
}

export interface AdminUserSummary extends PublicUser {
  inquiryCount: number;
  activityCount: number;
}

export interface StoredUserRecord extends PublicUser {
  passwordHash: string;
}

export interface VisitMetadataInput {
  ipAddress?: string | null;
  userAgent?: string | null;
  path?: string | null;
  incrementVisit?: boolean;
}

export interface AccessControlUpdate {
  status?: UserStatus;
  permissions?: Partial<UserPermissions>;
  adminNotes?: string;
}

export interface AdminProfileUpdate {
  fullName?: string;
  workEmail?: string;
  companyName?: string;
  phoneNumber?: string;
  jobTitle?: string;
  passwordHash?: string;
}

export interface UserRepository {
  findByEmail(workEmail: string): Promise<StoredUserRecord | null>;
  findById(id: string): Promise<PublicUser | null>;
  create(
    input: Omit<ValidatedSignupInput, 'password'> & {
      passwordHash: string;
      role?: UserRole;
      status?: UserStatus;
    },
  ): Promise<PublicUser>;
  touchLastLogin(id: string, meta?: VisitMetadataInput): Promise<void>;
  touchLastVisit(id: string, meta?: VisitMetadataInput): Promise<void>;
  listAllUsers(): Promise<AdminUserSummary[]>;
  updateUserRole(id: string, role: UserRole): Promise<PublicUser | null>;
  updateAccessControl(id: string, update: AccessControlUpdate): Promise<PublicUser | null>;
  updateProfileByAdmin(id: string, update: AdminProfileUpdate): Promise<PublicUser | null>;
  deleteUser(id: string): Promise<boolean>;
  listInquiriesForEmail(workEmail: string): Promise<
    Array<{
      id: string;
      serviceSlug: string | null;
      serviceName: string;
      companyName: string;
      message: string;
      status: string;
      createdAt: string;
    }>
  >;
}

interface UserRow {
  id: string;
  full_name: string;
  work_email: string;
  company_name: string;
  phone_number: string;
  job_title: string;
  role: string | null;
  status: string | null;
  permissions: unknown;
  admin_notes: string | null;
  password_hash: string;
  created_at: Date | string;
  last_login_at: Date | string | null;
  last_visit_at: Date | string | null;
  last_ip: string | null;
  last_user_agent: string | null;
  last_path: string | null;
  visit_count: number | string | null;
}

interface AdminUserRow extends UserRow {
  inquiry_count: number | string | null;
  activity_count: number | string | null;
}

function toIso(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : String(val);
}

function normalizeRole(raw: string | null | undefined): UserRole {
  return raw === 'admin' ? 'admin' : 'user';
}

function normalizeStatus(raw: string | null | undefined): UserStatus {
  return raw === 'suspended' ? 'suspended' : 'active';
}

function mapPublicUser(row: UserRow): PublicUser {
  const role = normalizeRole(row.role);
  const lastLoginAt = toIso(row.last_login_at);
  return {
    id: row.id,
    fullName: row.full_name,
    workEmail: row.work_email,
    companyName: row.company_name,
    phoneNumber: row.phone_number,
    jobTitle: row.job_title,
    role,
    status: normalizeStatus(row.status),
    permissions: resolveUserPermissions(role, row.permissions),
    adminNotes: row.admin_notes ?? '',
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    lastLoginAt,
    lastVisitAt: toIso(row.last_visit_at) ?? lastLoginAt,
    lastIp: row.last_ip ?? null,
    lastUserAgent: row.last_user_agent ?? null,
    lastPath: row.last_path ?? null,
    visitCount: Number(row.visit_count ?? 0),
  };
}

export function createPostgresUserRepository(): UserRepository {
  return {
    async findByEmail(workEmail) {
      const pool = getPool();
      const result = await pool.query<UserRow>(
        `SELECT * FROM users WHERE work_email = $1 LIMIT 1`,
        [workEmail.trim().toLowerCase()],
      );
      const row = result.rows[0];
      if (!row) return null;
      return {
        ...mapPublicUser(row),
        passwordHash: row.password_hash,
      };
    },

    async findById(id) {
      const pool = getPool();
      const result = await pool.query<UserRow>(
        `SELECT * FROM users WHERE id = $1 LIMIT 1`,
        [id],
      );
      const row = result.rows[0];
      return row ? mapPublicUser(row) : null;
    },

    async create(input) {
      const pool = getPool();
      const id = `usr_${crypto.randomUUID()}`;
      const role: UserRole = input.role === 'admin' ? 'admin' : 'user';
      const status: UserStatus = input.status === 'suspended' ? 'suspended' : 'active';
      const result = await pool.query<UserRow>(
        `
        INSERT INTO users (
          id,
          full_name,
          work_email,
          company_name,
          phone_number,
          job_title,
          role,
          status,
          permissions,
          password_hash,
          last_login_at,
          last_visit_at,
          visit_count
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, NOW(), NOW(), 1)
        RETURNING *
        `,
        [
          id,
          input.fullName,
          input.workEmail,
          input.companyName,
          input.phoneNumber,
          input.jobTitle,
          role,
          status,
          JSON.stringify(defaultPermissionsForRole(role)),
          input.passwordHash,
        ],
      );
      return mapPublicUser(result.rows[0]);
    },

    async touchLastLogin(id, meta) {
      const pool = getPool();
      await pool.query(
        `
        UPDATE users
        SET
          last_login_at = NOW(),
          last_visit_at = NOW(),
          last_ip = COALESCE($2, last_ip),
          last_user_agent = COALESCE($3, last_user_agent),
          last_path = COALESCE($4, last_path),
          visit_count = COALESCE(visit_count, 0) + 1,
          updated_at = NOW()
        WHERE id = $1
        `,
        [
          id,
          meta?.ipAddress ?? null,
          meta?.userAgent ?? null,
          meta?.path ?? null,
        ],
      );
    },

    async touchLastVisit(id, meta) {
      const pool = getPool();
      const increment = meta?.incrementVisit ? 1 : 0;
      await pool.query(
        `
        UPDATE users
        SET
          last_visit_at = NOW(),
          last_ip = COALESCE($2, last_ip),
          last_user_agent = COALESCE($3, last_user_agent),
          last_path = COALESCE($4, last_path),
          visit_count = COALESCE(visit_count, 0) + $5,
          updated_at = NOW()
        WHERE id = $1
        `,
        [
          id,
          meta?.ipAddress ?? null,
          meta?.userAgent ?? null,
          meta?.path ?? null,
          increment,
        ],
      );
    },

    async listAllUsers() {
      const pool = getPool();
      const result = await pool.query<AdminUserRow>(
        `
        SELECT
          u.*,
          COALESCE(iq.inquiry_count, 0) AS inquiry_count,
          COALESCE(act.activity_count, 0) AS activity_count
        FROM users u
        LEFT JOIN (
          SELECT LOWER(work_email) AS email_key, COUNT(*)::int AS inquiry_count
          FROM inquiries
          GROUP BY LOWER(work_email)
        ) iq ON iq.email_key = LOWER(u.work_email)
        LEFT JOIN (
          SELECT user_id, COUNT(*)::int AS activity_count
          FROM user_activity_logs
          WHERE user_id IS NOT NULL
          GROUP BY user_id
        ) act ON act.user_id = u.id
        ORDER BY COALESCE(u.last_visit_at, u.last_login_at, u.created_at) DESC
        `,
      );
      return result.rows.map((row) => ({
        ...mapPublicUser(row),
        inquiryCount: Number(row.inquiry_count ?? 0),
        activityCount: Number(row.activity_count ?? 0),
      }));
    },

    async updateUserRole(id, role) {
      const pool = getPool();
      const result = await pool.query<UserRow>(
        `
        UPDATE users
        SET
          role = $2,
          permissions = $3::jsonb,
          updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, role, JSON.stringify(defaultPermissionsForRole(role))],
      );
      const row = result.rows[0];
      return row ? mapPublicUser(row) : null;
    },

    async updateAccessControl(id, update) {
      const pool = getPool();
      const current = await this.findById(id);
      if (!current) return null;

      const nextStatus = update.status ?? current.status;
      const nextPermissions = update.permissions
        ? { ...current.permissions, ...update.permissions }
        : current.permissions;
      const nextNotes =
        typeof update.adminNotes === 'string' ? update.adminNotes.slice(0, 1000) : current.adminNotes;

      const result = await pool.query<UserRow>(
        `
        UPDATE users
        SET
          status = $2,
          permissions = $3::jsonb,
          admin_notes = $4,
          updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [id, nextStatus, JSON.stringify(nextPermissions), nextNotes],
      );
      const row = result.rows[0];
      return row ? mapPublicUser(row) : null;
    },

    async updateProfileByAdmin(id, update) {
      const pool = getPool();
      const sets: string[] = [];
      const params: unknown[] = [id];

      if (typeof update.fullName === 'string') {
        params.push(update.fullName.trim());
        sets.push(`full_name = $${params.length}`);
      }
      if (typeof update.workEmail === 'string') {
        params.push(update.workEmail.trim().toLowerCase());
        sets.push(`work_email = $${params.length}`);
      }
      if (typeof update.companyName === 'string') {
        params.push(update.companyName.trim());
        sets.push(`company_name = $${params.length}`);
      }
      if (typeof update.phoneNumber === 'string') {
        params.push(update.phoneNumber.trim());
        sets.push(`phone_number = $${params.length}`);
      }
      if (typeof update.jobTitle === 'string') {
        params.push(update.jobTitle.trim());
        sets.push(`job_title = $${params.length}`);
      }
      if (typeof update.passwordHash === 'string') {
        params.push(update.passwordHash);
        sets.push(`password_hash = $${params.length}`);
      }

      if (sets.length === 0) {
        return this.findById(id);
      }

      sets.push(`updated_at = NOW()`);
      const result = await pool.query<UserRow>(
        `UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
        params,
      );
      const row = result.rows[0];
      return row ? mapPublicUser(row) : null;
    },

    async deleteUser(id) {
      const pool = getPool();
      const result = await pool.query(`DELETE FROM users WHERE id = $1`, [id]);
      return (result.rowCount ?? 0) > 0;
    },

    async listInquiriesForEmail(workEmail) {
      const pool = getPool();
      const result = await pool.query<{
        id: string;
        service_slug: string | null;
        service_name: string;
        company_name: string;
        message: string;
        status: string;
        created_at: Date | string;
      }>(
        `
        SELECT id, service_slug, service_name, company_name, message, status, created_at
        FROM inquiries
        WHERE LOWER(work_email) = LOWER($1)
        ORDER BY created_at DESC
        LIMIT 25
        `,
        [workEmail],
      );
      return result.rows.map((row) => ({
        id: row.id,
        serviceSlug: row.service_slug,
        serviceName: row.service_name,
        companyName: row.company_name,
        message: row.message,
        status: row.status,
        createdAt: toIso(row.created_at) ?? new Date().toISOString(),
      }));
    },
  };
}
