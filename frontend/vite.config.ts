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
            compatibility_date: '2026-11-28',
            assets: {
              not_found_handling: 'single-page-application',
            },
          },
        }),
      ],
}));
