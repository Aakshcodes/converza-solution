import { createPostgresActivityRepository } from '../../backend/src/activity/repository.js';
import { createPostgresDbExplorer } from '../../backend/src/admin/dbExplorer.js';
import { createApp } from '../../backend/src/app.js';
import { createPostgresUserRepository } from '../../backend/src/auth/repository.js';
import { checkDatabaseHealth, configureDatabaseUrl } from '../../backend/src/db/pool.js';
import { ensureSchemaIfNeeded } from '../../backend/src/db/schema.js';
import { createPostgresInquiryRepository } from '../../backend/src/inquiries/repository.js';
import { createWorkerInquiryNotifier } from './workerSmtp';

export interface WorkerEnv {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  DATABASE_URL: string;
  NODE_ENV?: string;
  CORS_ORIGIN?: string;
  ADMIN_API_KEY?: string;
  AUTH_SECRET?: string;
  AUTH_TOKEN_TTL_DAYS?: string;
  RATE_LIMIT_WINDOW_MS?: string;
  RATE_LIMIT_MAX?: string;
  INQUIRY_NOTIFY_EMAIL?: string;
  EMAIL_FROM?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_SECURE?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  RESEND_API_KEY?: string;
}

let cachedApp: ReturnType<typeof createApp> | null = null;
let cachedEnvSignature = '';
let schemaReady = false;

function parseCorsList(raw: string | undefined, requestOrigin: string): string[] {
  const defaults = [
    requestOrigin,
    'https://converza-solutions.converza-agency.workers.dev',
    'https://aakshcodes.github.io',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
  ];
  const configured = (raw ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return Array.from(new Set([...defaults, ...configured]));
}

function getOrBuildApp(env: WorkerEnv, requestOrigin: string) {
  const signature = [
    env.DATABASE_URL ?? '',
    env.AUTH_SECRET ?? '',
    env.ADMIN_API_KEY ?? '',
    env.SMTP_PASS ?? '',
    env.RESEND_API_KEY ?? '',
    env.CORS_ORIGIN ?? '',
  ].join('|');

  if (cachedApp && cachedEnvSignature === signature) {
    return cachedApp;
  }

  const smtpPort = Number(env.SMTP_PORT ?? '465') || 465;
  const ttlDays = Number(env.AUTH_TOKEN_TTL_DAYS ?? '7') || 7;
  const rateWindow = Number(env.RATE_LIMIT_WINDOW_MS ?? '60000') || 60_000;
  const rateMax = Number(env.RATE_LIMIT_MAX ?? '20') || 20;

  cachedApp = createApp({
    repository: createPostgresInquiryRepository(),
    userRepository: createPostgresUserRepository(),
    activityRepository: createPostgresActivityRepository(),
    dbExplorer: createPostgresDbExplorer(),
    checkHealth: checkDatabaseHealth,
    notifyInquiry: createWorkerInquiryNotifier({
      toEmail: env.INQUIRY_NOTIFY_EMAIL?.trim() || 'converzasolution@gmail.com',
      fromEmail: env.EMAIL_FROM?.trim() || 'Converza Solutions <converzasolution@gmail.com>',
      resendApiKey: env.RESEND_API_KEY,
      smtpHost: env.SMTP_HOST?.trim() || 'smtp.gmail.com',
      smtpPort,
      smtpUser: env.SMTP_USER?.trim() || 'converzasolution@gmail.com',
      smtpPass: env.SMTP_PASS,
    }),
    corsOrigins: parseCorsList(env.CORS_ORIGIN, requestOrigin),
    adminApiKey: env.ADMIN_API_KEY,
    authSecret: env.AUTH_SECRET?.trim() || 'converza-dev-auth-secret-change-in-production-9f4e2a1c',
    authTokenTtlDays: ttlDays,
    isProduction: (env.NODE_ENV ?? 'production') === 'production',
    rateLimitWindowMs: rateWindow,
    rateLimitMax: rateMax,
  });
  cachedEnvSignature = signature;

  return cachedApp;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const isApiOrHealth =
      url.pathname === '/health' || url.pathname === '/api' || url.pathname.startsWith('/api/');

    if (!isApiOrHealth) {
      return env.ASSETS.fetch(request);
    }

    if (!env.DATABASE_URL) {
      return new Response(
        JSON.stringify({
          ok: false,
          message: 'DATABASE_URL secret is not configured on Cloudflare Worker.',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }

    configureDatabaseUrl(env.DATABASE_URL);
    if (!schemaReady) {
      await ensureSchemaIfNeeded();
      schemaReady = true;
    }

    const app = getOrBuildApp(env, url.origin);
    return app.fetch(request);
  },
};
