import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const nodeEnv =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const isGitHubPages = nodeEnv.GITHUB_ACTIONS === 'true';

export default defineConfig(({ command }) => ({
  base:
    nodeEnv.VITE_BASE_PATH ??
    (command === 'serve' ? '/' : isGitHubPages ? '/converza-solution/' : '/'),
  plugins: isGitHubPages
    ? [react()]
    : [
        react(),
        cloudflare({
          config: {
            name: 'converza-solutions',
            main: './worker/index.ts',
            compatibility_date: '2026-11-28',
            compatibility_flags: ['nodejs_compat'],
            vars: {
              NODE_ENV: 'production',
              CORS_ORIGIN:
                'https://converza-solutions.converza-agency.workers.dev,https://aakshcodes.github.io,http://localhost:5173,http://127.0.0.1:5173',
              AUTH_TOKEN_TTL_DAYS: '7',
              RATE_LIMIT_WINDOW_MS: '60000',
              RATE_LIMIT_MAX: '20',
              INQUIRY_NOTIFY_EMAIL: 'converzasolution@gmail.com',
              EMAIL_FROM: 'Converza Solutions <converzasolution@gmail.com>',
              SMTP_HOST: 'smtp.gmail.com',
              SMTP_PORT: '465',
              SMTP_SECURE: 'true',
              SMTP_USER: 'converzasolution@gmail.com',
            },
            assets: {
              not_found_handling: 'single-page-application',
              run_worker_first: ['/api/*', '/health'],
            },
          },
        }),
      ],
}));
