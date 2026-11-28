import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';

export const ACTIVITY_CATEGORIES = [
  'auth',
  'navigation',
  'inquiry',
  'admin',
  'system',
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export interface ActivityLogEntry {
  id: string;
  userId: string | null;
  actorEmail: string | null;
  actorName: string | null;
  eventType: string;
  category: ActivityCategory;
  path: string;
  summary: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  createdAt: string;
}

export interface RecordActivityInput {
  userId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
  eventType: string;
  category: ActivityCategory;
  path?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
}

export interface ActivityListOptions {
  limit?: number;
  category?: ActivityCategory;
  eventType?: string;
  userId?: string;
  search?: string;
}

export interface MonitoringOverview {
  totalUsers: number;
  activeUsersCount: number;
  suspendedUsersCount: number;
  adminUsersCount: number;
  onlineNowCount: number;
  activeUsers24h: number;
  totalInquiries: number;
  pendingInquiriesCount: number;
  totalEvents24h: number;
  pageViews24h: number;
  failedLogins24h: number;
  inquiries24h: number;
  topPaths: Array<{ path: string; hits: number }>;
  categoryBreakdown: Array<{ category: string; count: number }>;
}

export interface ActivityRepository {
  record(input: RecordActivityInput): Promise<ActivityLogEntry>;
  list(options?: ActivityListOptions): Promise<ActivityLogEntry[]>;
  getOverview(): Promise<MonitoringOverview>;
}

interface ActivityRow {
  id: string;
  user_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  event_type: string;
  category: string;
  path: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  session_id: string | null;
  created_at: Date | string;
}

function toIso(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString();
  return val instanceof Date ? val.toISOString() : String(val);
}

function normalizeCategory(raw: string): ActivityCategory {
  return ACTIVITY_CATEGORIES.includes(raw as ActivityCategory)
    ? (raw as ActivityCategory)
    : 'system';
}

function mapActivityRow(row: ActivityRow): ActivityLogEntry {
  return {
    id: row.id,
    userId: row.user_id,
    actorEmail: row.actor_email,
    actorName: row.actor_name,
    eventType: row.event_type,
    category: normalizeCategory(row.category),
    path: row.path,
    summary: row.summary,
    metadata: row.metadata && typeof row.metadata === 'object' ? row.metadata : {},
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    sessionId: row.session_id,
    createdAt: toIso(row.created_at),
  };
}

export function createPostgresActivityRepository(): ActivityRepository {
  return {
    async record(input) {
      const pool = getPool();
      const id = `act_${crypto.randomUUID()}`;
      const result = await pool.query<ActivityRow>(
        `
        INSERT INTO user_activity_logs (
          id,
          user_id,
          actor_email,
          actor_name,
          event_type,
          category,
          path,
          summary,
          metadata,
          ip_address,
          user_agent,
          session_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)
        RETURNING *
        `,
        [
          id,
          input.userId ?? null,
          input.actorEmail ?? null,
          input.actorName ?? null,
          input.eventType.slice(0, 80),
          normalizeCategory(input.category),
          (input.path ?? '/').slice(0, 200),
          input.summary.slice(0, 300),
          JSON.stringify(input.metadata ?? {}),
          input.ipAddress?.slice(0, 100) ?? null,
          input.userAgent?.slice(0, 260) ?? null,
          input.sessionId?.slice(0, 80) ?? null,
        ],
      );
      return mapActivityRow(result.rows[0]);
    },

    async list(options = {}) {
      const pool = getPool();
      const limit = Math.min(Math.max(options.limit ?? 150, 1), 400);
      const clauses: string[] = [];
      const params: unknown[] = [];

      if (options.category) {
        params.push(options.category);
        clauses.push(`category = $${params.length}`);
      }
      if (options.eventType) {
        params.push(options.eventType);
        clauses.push(`event_type = $${params.length}`);
      }
      if (options.userId) {
        params.push(options.userId);
        clauses.push(`user_id = $${params.length}`);
      }
      if (options.search && options.search.trim()) {
        params.push(`%${options.search.trim().toLowerCase()}%`);
        const idx = params.length;
        clauses.push(
          `(LOWER(COALESCE(actor_email, '')) LIKE $${idx} OR LOWER(COALESCE(actor_name, '')) LIKE $${idx} OR LOWER(summary) LIKE $${idx} OR LOWER(path) LIKE $${idx} OR LOWER(event_type) LIKE $${idx} OR LOWER(COALESCE(ip_address, '')) LIKE $${idx})`,
        );
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      params.push(limit);

      const result = await pool.query<ActivityRow>(
        `SELECT * FROM user_activity_logs ${whereSql} ORDER BY created_at DESC LIMIT $${params.length}`,
        params,
      );
      return result.rows.map(mapActivityRow);
    },

    async getOverview() {
      const pool = getPool();

      const [userCountsRes, inquiryCountsRes, activityCountsRes, topPathsRes, catRes] =
        await Promise.all([
          pool.query<{
            total_users: string;
            active_users: string;
            suspended_users: string;
            admin_users: string;
            online_now: string;
            active_24h: string;
          }>(`
            SELECT
              COUNT(*) AS total_users,
              COUNT(*) FILTER (WHERE status = 'active') AS active_users,
              COUNT(*) FILTER (WHERE status = 'suspended') AS suspended_users,
              COUNT(*) FILTER (WHERE role = 'admin') AS admin_users,
              COUNT(*) FILTER (WHERE last_visit_at >= NOW() - INTERVAL '5 minutes') AS online_now,
              COUNT(*) FILTER (WHERE last_visit_at >= NOW() - INTERVAL '24 hours') AS active_24h
            FROM users
          `),
          pool.query<{
            total_inquiries: string;
            pending_inquiries: string;
            inquiries_24h: string;
          }>(`
            SELECT
              COUNT(*) AS total_inquiries,
              COUNT(*) FILTER (WHERE status = 'received') AS pending_inquiries,
              COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') AS inquiries_24h
            FROM inquiries
          `),
          pool.query<{
            total_events_24h: string;
            page_views_24h: string;
            failed_logins_24h: string;
          }>(`
            SELECT
              COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') AS total_events_24h,
              COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours' AND event_type = 'page_view') AS page_views_24h,
              COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours' AND event_type IN ('login_failed', 'login_blocked')) AS failed_logins_24h
            FROM user_activity_logs
          `),
          pool.query<{ path: string; hits: string }>(`
            SELECT path, COUNT(*)::text AS hits
            FROM user_activity_logs
            WHERE created_at >= NOW() - INTERVAL '7 days' AND event_type = 'page_view'
            GROUP BY path
            ORDER BY COUNT(*) DESC
            LIMIT 6
          `),
          pool.query<{ category: string; count: string }>(`
            SELECT category, COUNT(*)::text AS count
            FROM user_activity_logs
            WHERE created_at >= NOW() - INTERVAL '24 hours'
            GROUP BY category
            ORDER BY COUNT(*) DESC
          `),
        ]);

      const u = userCountsRes.rows[0];
      const i = inquiryCountsRes.rows[0];
      const a = activityCountsRes.rows[0];

      return {
        totalUsers: Number(u?.total_users ?? 0),
        activeUsersCount: Number(u?.active_users ?? 0),
        suspendedUsersCount: Number(u?.suspended_users ?? 0),
        adminUsersCount: Number(u?.admin_users ?? 0),
        onlineNowCount: Number(u?.online_now ?? 0),
        activeUsers24h: Number(u?.active_24h ?? 0),
        totalInquiries: Number(i?.total_inquiries ?? 0),
        pendingInquiriesCount: Number(i?.pending_inquiries ?? 0),
        totalEvents24h: Number(a?.total_events_24h ?? 0),
        pageViews24h: Number(a?.page_views_24h ?? 0),
        failedLogins24h: Number(a?.failed_logins_24h ?? 0),
        inquiries24h: Number(i?.inquiries_24h ?? 0),
        topPaths: topPathsRes.rows.map((r) => ({
          path: r.path,
          hits: Number(r.hits),
        })),
        categoryBreakdown: catRes.rows.map((r) => ({
          category: r.category,
          count: Number(r.count),
        })),
      };
    },
  };
}
