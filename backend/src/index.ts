import { serve } from '@hono/node-server';
import { createPostgresActivityRepository } from './activity/repository.js';
import { createPostgresDbExplorer } from './admin/dbExplorer.js';
import { createApp } from './app.js';
import { createPostgresUserRepository } from './auth/repository.js';
import { getEnv, parseCorsOrigins } from './config/env.js';
import { checkDatabaseHealth, closePool } from './db/pool.js';
import { ensureSchema } from './db/schema.js';
import { createPostgresInquiryRepository } from './inquiries/repository.js';
import { createInquiryNotifier } from './notifications/email.js';

async function bootstrap() {
  const env = getEnv();
  await ensureSchema();

  const app = createApp({
    repository: createPostgresInquiryRepository(),
    userRepository: createPostgresUserRepository(),
    activityRepository: createPostgresActivityRepository(),
    dbExplorer: createPostgresDbExplorer(),
    checkHealth: checkDatabaseHealth,
    notifyInquiry: createInquiryNotifier(env),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGIN),
    adminApiKey: env.ADMIN_API_KEY,
    authSecret: env.AUTH_SECRET,
    authTokenTtlDays: env.AUTH_TOKEN_TTL_DAYS,
    isProduction: env.NODE_ENV === 'production',
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: env.RATE_LIMIT_MAX,
  });

  const server = serve(
    {
      fetch: app.fetch,
      port: env.PORT,
    },
    (info) => {
      const transportLabel = env.RESEND_API_KEY?.trim()
        ? 'Resend API'
        : env.SMTP_HOST?.trim() && env.SMTP_USER?.trim() && env.SMTP_PASS?.trim()
          ? `Gmail/SMTP (${env.SMTP_USER.trim()})`
          : 'NOT CONFIGURED (set SMTP_PASS or RESEND_API_KEY)';
      console.log(`Converza backend listening on http://localhost:${info.port}`);
      console.log(
        `Inquiry email notifications routed to: ${env.INQUIRY_NOTIFY_EMAIL} via ${transportLabel}`,
      );
    },
  );

  const shutdown = async () => {
    server.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start backend server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
