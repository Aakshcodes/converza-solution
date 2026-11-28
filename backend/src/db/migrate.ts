import { closePool } from './pool.js';
import { ensureSchema } from './schema.js';

async function main() {
  try {
    await ensureSchema();
    console.log('Database schema verified/created successfully (inquiries table ready).');
  } finally {
    await closePool();
  }
}

main().catch((err) => {
  console.error('Database migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
