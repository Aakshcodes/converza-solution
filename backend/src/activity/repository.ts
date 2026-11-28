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

export interface AdminAnalyticsData {
  dailySeries: Array<{
    date: string;
    events: number;
    pageViews: number;
    inquiries: number;
    signups: number;
    failedLogins: number;
  }>;
  hourlySeries24h: Array<{ hour: string; events: number }>;
  inquiriesByStatus: Array<{ status: string; count: number }>;
  inquiriesByService: Array<{ serviceName: string; count: number }>;
  emailHealth: Array<{ status: string; count: number }>;
  topPaths: Array<{ path: string; hits: number }>;
  categoryBreakdown: Array<{ category: string; count: number }>;
}

export interface ActivityRepository {
  record(input: RecordActivityInput): Promise<ActivityLogEntry>;
  list(options?: ActivityListOptions): Promise<ActivityLogEntry[]>;
  getOverview(): Promise<MonitoringOverview>;
  getAnalytics(days?: number): Promise<AdminAnalyticsData>;
  pruneOlderThan(days: number): Promise<number>;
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

    async getAnalytics(days = 14) {
      const pool = getPool();
      const clampedDays = Math.min(Math.max(Math.trunc(days), 7), 60);

      const [
        dailyActRes,
        dailyInqRes,
        dailySignupRes,
        hourlyRes,
        inqStatusRes,
        inqServiceRes,
        emailRes,
        topPathsRes,
        catRes,
      ] = await Promise.all([
        pool.query<{
          day: string;
          events: string;
          page_views: string;
          failed_logins: string;
        }>(
          `
          WITH days AS (
            SELECT generate_series(
              DATE_TRUNC('day', NOW() - ($1::int - 1) * INTERVAL '1 day'),
              DATE_TRUNC('day', NOW()),
              INTERVAL '1 day'
            ) AS d
          )
          SELECT
            TO_CHAR(days.d, 'YYYY-MM-DD') AS day,
            COUNT(l.id)::text AS events,
            COUNT(l.id) FILTER (WHERE l.event_type = 'page_view')::text AS page_views,
            COUNT(l.id) FILTER (WHERE l.event_type IN ('login_failed', 'login_blocked'))::text AS failed_logins
          FROM days
          LEFT JOIN user_activity_logs l
            ON DATE_TRUNC('day', l.created_at) = days.d
          GROUP BY days.d
          ORDER BY days.d ASC
          `,
          [clampedDays],
        ),
        pool.query<{ day: string; count: string }>(
          `
          SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day, COUNT(*)::text AS count
          FROM inquiries
          WHERE created_at >= DATE_TRUNC('day', NOW() - ($1::int - 1) * INTERVAL '1 day')
          GROUP BY 1
          `,
          [clampedDays],
        ),
        pool.query<{ day: string; count: string }>(
          `
          SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day, COUNT(*)::text AS count
          FROM users
          WHERE created_at >= DATE_TRUNC('day', NOW() - ($1::int - 1) * INTERVAL '1 day')
          GROUP BY 1
          `,
          [clampedDays],
        ),
        pool.query<{ hr: string; count: string }>(`
          WITH hrs AS (
            SELECT generate_series(
              DATE_TRUNC('hour', NOW() - INTERVAL '23 hours'),
              DATE_TRUNC('hour', NOW()),
              INTERVAL '1 hour'
            ) AS h
          )
          SELECT
            TO_CHAR(hrs.h, 'HH24:00') AS hr,
            COUNT(l.id)::text AS count
          FROM hrs
          LEFT JOIN user_activity_logs l
            ON DATE_TRUNC('hour', l.created_at) = hrs.h
          GROUP BY hrs.h
          ORDER BY hrs.h ASC
        `),
        pool.query<{ status: string; count: string }>(
          `SELECT status, COUNT(*)::text AS count FROM inquiries GROUP BY status ORDER BY COUNT(*) DESC`,
        ),
        pool.query<{ service_name: string; count: string }>(
          `SELECT service_name, COUNT(*)::text AS count FROM inquiries GROUP BY service_name ORDER BY COUNT(*) DESC LIMIT 8`,
        ),
        pool.query<{ email_status: string; count: string }>(
          `SELECT COALESCE(email_status, 'pending') AS email_status, COUNT(*)::text AS count FROM inquiries GROUP BY 1 ORDER BY COUNT(*) DESC`,
        ),
        pool.query<{ path: string; hits: string }>(`
          SELECT path, COUNT(*)::text AS hits
          FROM user_activity_logs
          WHERE created_at >= NOW() - INTERVAL '7 days' AND event_type = 'page_view'
          GROUP BY path
          ORDER BY COUNT(*) DESC
          LIMIT 8
        `),
        pool.query<{ category: string; count: string }>(`
          SELECT category, COUNT(*)::text AS count
          FROM user_activity_logs
          WHERE created_at >= NOW() - INTERVAL '7 days'
          GROUP BY category
          ORDER BY COUNT(*) DESC
        `),
      ]);

      const inqByDay = new Map(dailyInqRes.rows.map((r) => [r.day, Number(r.count)]));
      const signupByDay = new Map(dailySignupRes.rows.map((r) => [r.day, Number(r.count)]));

      return {
        dailySeries: dailyActRes.rows.map((r) => ({
          date: r.day,
          events: Number(r.events),
          pageViews: Number(r.page_views),
          inquiries: inqByDay.get(r.day) ?? 0,
          signups: signupByDay.get(r.day) ?? 0,
          failedLogins: Number(r.failed_logins),
        })),
        hourlySeries24h: hourlyRes.rows.map((r) => ({
          hour: r.hr,
          events: Number(r.count),
        })),
        inquiriesByStatus: inqStatusRes.rows.map((r) => ({
          status: r.status,
          count: Number(r.count),
        })),
        inquiriesByService: inqServiceRes.rows.map((r) => ({
          serviceName: r.service_name,
          count: Number(r.count),
        })),
        emailHealth: emailRes.rows.map((r) => ({
          status: r.email_status,
          count: Number(r.count),
        })),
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

    async pruneOlderThan(days) {
      const pool = getPool();
      const safeDays = Math.max(Math.trunc(days), 0);
      if (safeDays === 0) {
        const res = await pool.query(`DELETE FROM user_activity_logs`);
        return res.rowCount ?? 0;
      }
      const res = await pool.query(
        `DELETE FROM user_activity_logs WHERE created_at < NOW() - ($1::int * INTERVAL '1 day')`,
        [safeDays],
      );
      return res.rowCount ?? 0;
    },
  };
}
