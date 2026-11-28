import { Pool } from 'pg';
import { getEnv } from '../config/env.js';

let poolInstance: Pool | null = null;

function shouldUseSsl(connectionString: string): boolean {
  return (
    connectionString.includes('sslmode=require') ||
    connectionString.includes('neon.tech') ||
    process.env.NODE_ENV === 'production'
  );
}

export function getPool(): Pool {
  if (poolInstance) return poolInstance;
  const { DATABASE_URL } = getEnv();
  poolInstance = new Pool({
    connectionString: DATABASE_URL,
    ssl: shouldUseSsl(DATABASE_URL) ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  // Prevent unhandled error crashes when Neon pooler closes idle connections
  poolInstance.on('error', (err) => {
    console.error('PostgreSQL pool background error:', err.message);
  });

  return poolInstance;
}

export async function checkDatabaseHealth(): Promise<boolean> {
  const pool = getPool();
  const result = await pool.query<{ ok: number }>('SELECT 1 AS ok');
  return result.rows[0]?.ok === 1;
}

export async function closePool(): Promise<void> {
  if (!poolInstance) return;
  await poolInstance.end();
  poolInstance = null;
}
