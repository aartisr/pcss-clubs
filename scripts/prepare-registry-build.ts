import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), '');
if (env.VITE_REGISTRY_BACKEND === 'database') {
  process.env.DATABASE_URL ||= env.DATABASE_URL;
  process.env.DATABASE_URL_DIRECT ||= env.DATABASE_URL_DIRECT;
  const parseDatabaseUrl = (name: 'DATABASE_URL' | 'DATABASE_URL_DIRECT'): URL => {
    const value = process.env[name]?.trim();
    if (!value || value === 'undefined') {
      throw new Error(`${name} is missing in this deployment. Set it to a PostgreSQL connection URL for this Vercel environment and branch.`);
    }
    try {
      const url = new URL(value);
      if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) throw new Error();
      return url;
    } catch {
      throw new Error(`${name} must be a valid PostgreSQL connection URL for this Vercel environment and branch.`);
    }
  };
  const pooled = parseDatabaseUrl('DATABASE_URL');
  if (process.env.DATABASE_URL_DIRECT) {
    const direct = parseDatabaseUrl('DATABASE_URL_DIRECT');
    if (pooled.hostname.replace('-pooler.', '.') !== direct.hostname || pooled.pathname !== direct.pathname || pooled.username !== direct.username) {
      throw new Error('DATABASE_URL_DIRECT must target the same Neon endpoint, database, and role as DATABASE_URL.');
    }
  }
  await import('./migrate-registry.ts');
} else {
  console.log('Registry migration skipped in browser mode.');
}
