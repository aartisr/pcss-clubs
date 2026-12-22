import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), '');
if (env.VITE_REGISTRY_BACKEND === 'database') {
  process.env.DATABASE_URL ||= env.DATABASE_URL;
  process.env.DATABASE_URL_DIRECT ||= env.DATABASE_URL_DIRECT;
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required before building database-backed pages.');
  if (process.env.DATABASE_URL_DIRECT) {
    const pooled = new URL(process.env.DATABASE_URL);
    const direct = new URL(process.env.DATABASE_URL_DIRECT);
    if (pooled.hostname.replace('-pooler.', '.') !== direct.hostname || pooled.pathname !== direct.pathname || pooled.username !== direct.username) {
      throw new Error('DATABASE_URL_DIRECT must target the same Neon endpoint, database, and role as DATABASE_URL.');
    }
  }
  await import('./migrate-registry.ts');
} else {
  console.log('Registry migration skipped in browser mode.');
}
