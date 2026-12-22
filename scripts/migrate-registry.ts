import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL_DIRECT or DATABASE_URL is required.');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const appliedFiles: string[] = [];
  // One transaction and one transaction-scoped lock make overlapping Vercel builds safe.
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(714781, 20261222)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../db/migrations');
  for (const file of fs.readdirSync(dir).filter((name) => /^\d+_.*\.sql$/.test(name)).sort()) {
    const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [file]);
    if (applied.rowCount) continue;
    await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
    await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
    appliedFiles.push(file);
  }
  await client.query('COMMIT');
  for (const file of appliedFiles) process.stdout.write(`Applied ${file}\n`);
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
