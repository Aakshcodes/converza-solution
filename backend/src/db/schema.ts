import { getPool } from './pool.js';

const INQUIRIES_SCHEMA_STATEMENTS: ReadonlyArray<string> = [
  `CREATE TABLE IF NOT EXISTS inquiries (
    id TEXT PRIMARY KEY,
    service_slug TEXT,
    service_name TEXT NOT NULL,
    is_general_guidance BOOLEAN NOT NULL DEFAULT FALSE,
    contact_number TEXT NOT NULL,
    work_email TEXT NOT NULL,
    company_name TEXT NOT NULL,
    message TEXT NOT NULL,
    source_path TEXT NOT NULL DEFAULT '/',
    captured_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    email_status TEXT NOT NULL DEFAULT 'pending',
    email_error TEXT,
    email_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS email_status TEXT NOT NULL DEFAULT 'pending'`,
  `ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS email_error TEXT`,
  `ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries (status)`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_work_email ON inquiries (work_email)`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    work_email TEXT NOT NULL UNIQUE,
    company_name TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    job_title TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user',
    status TEXT NOT NULL DEFAULT 'active',
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    admin_notes TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ,
    last_visit_at TIMESTAMPTZ,
    last_ip TEXT,
    last_user_agent TEXT,
    last_path TEXT,
    visit_count INTEGER NOT NULL DEFAULT 0
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB NOT NULL DEFAULT '{}'::jsonb`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_visit_at TIMESTAMPTZ`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_ip TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_user_agent TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_path TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0`,
  `CREATE INDEX IF NOT EXISTS idx_users_work_email ON users (work_email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_role ON users (role)`,
  `CREATE INDEX IF NOT EXISTS idx_users_status ON users (status)`,
  `CREATE TABLE IF NOT EXISTS user_activity_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT,
    actor_name TEXT,
    event_type TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'navigation',
    path TEXT NOT NULL DEFAULT '/',
    summary TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address TEXT,
    user_agent TEXT,
    session_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_activity_created_at ON user_activity_logs (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_user_id ON user_activity_logs (user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_category ON user_activity_logs (category)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_event_type ON user_activity_logs (event_type)`,
];

export async function ensureSchema(): Promise<void> {
  const pool = getPool();
  for (const statement of INQUIRIES_SCHEMA_STATEMENTS) {
    await pool.query(statement);
  }
}

export async function ensureSchemaIfNeeded(): Promise<void> {
  const pool = getPool();
  const check = await pool.query<{ tbl: string | null }>(
    `SELECT to_regclass('public.user_activity_logs') AS tbl`,
  );
  if (check.rows[0]?.tbl) return;
  await ensureSchema();
}
