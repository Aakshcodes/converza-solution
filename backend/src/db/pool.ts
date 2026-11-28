import { neon } from '@neondatabase/serverless';

export interface DbQueryResult<R = Record<string, unknown>> {
  rows: R[];
  rowCount: number | null;
  command?: string;
  fields?: Array<{ name: string }>;
}

export interface DbPoolClient {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<DbQueryResult<R>>;
}

let configuredDatabaseUrl: string | null = null;
let cachedUrl: string | null = null;
let cachedClient: DbPoolClient | null = null;

/**
 * Sets the PostgreSQL connection string explicitly (used by Cloudflare Worker `fetch` handler
 * where secrets live on the `env` binding rather than `process.env`).
 */
export function configureDatabaseUrl(url: string): void {
  const trimmed = url.trim();
  if (trimmed && trimmed !== configuredDatabaseUrl) {
    configuredDatabaseUrl = trimmed;
    cachedUrl = null;
    cachedClient = null;
  }
}

function resolveDatabaseUrl(): string {
  if (configuredDatabaseUrl) return configuredDatabaseUrl;
  const fromProcess =
    typeof process !== 'undefined' && process.env ? process.env.DATABASE_URL?.trim() : undefined;
  if (!fromProcess) {
    throw new Error('DATABASE_URL is not configured.');
  }
  return fromProcess;
}

/**
 * Returns a Neon HTTP-backed query client compatible with both Node.js and Cloudflare Workers.
 * Because `@neondatabase/serverless` runs over stateless HTTPS `fetch`, it never leaks TCP
 * connections or crosses Cloudflare Worker request I/O boundaries.
 */
export function getPool(): DbPoolClient {
  const url = resolveDatabaseUrl();
  if (cachedClient && cachedUrl === url) {
    return cachedClient;
  }

  const sql = neon(url, { fullResults: true });
  cachedUrl = url;
  cachedClient = {
    async query<R = Record<string, unknown>>(
      text: string,
      params?: unknown[],
    ): Promise<DbQueryResult<R>> {
      const result = await sql.query(text, params ?? []);
      return {
        rows: (result.rows ?? []) as R[],
        rowCount: result.rowCount ?? (result.rows ? result.rows.length : 0),
        command: result.command,
        fields: Array.isArray(result.fields)
          ? result.fields.map((f: { name: string }) => ({ name: f.name }))
          : [],
      };
    },
  };

  return cachedClient;
}

export async function checkDatabaseHealth(): Promise<boolean> {
  const pool = getPool();
  const result = await pool.query<{ ok: number }>('SELECT 1 AS ok');
  return result.rows[0]?.ok === 1;
}

export async function closePool(): Promise<void> {
  cachedClient = null;
  cachedUrl = null;
}
