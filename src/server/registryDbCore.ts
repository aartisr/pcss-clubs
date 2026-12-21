import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { normalizeSlug } from '../data/registryModel.js';

export type Db = pg.PoolClient;
export type Row = Record<string, any>;
let pool: pg.Pool | undefined;

export function registryConfigured(): boolean { return Boolean(process.env.DATABASE_URL); }
export async function closeRegistryPool(): Promise<void> {
  if (pool) { const current=pool; pool=undefined; await current.end(); }
}
export function getPool(): pg.Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the registry backend.');
  return pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX || 4), connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000 });
}
export async function registryReady(): Promise<boolean> {
  if (!registryConfigured()) return false;
  try {
    const result = await getPool().query("SELECT 1 FROM schema_migrations WHERE version = '003_layout_publication.sql'");
    return result.rowCount === 1;
  } catch (error) { if ((error as {code?:string}).code==='42P01') return false; throw error; }
}
export async function transaction<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const db = await getPool().connect();
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('UPDATE registry_state SET revision = revision + 1 WHERE id = true');
    await db.query('COMMIT');
    return result;
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
export function fail(code: string, message: string): never { throw Object.assign(new Error(message), { code }); }
export function str(value: unknown, field: string, max = 500, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail('VALIDATION', `Invalid ${field}.`);
  return value.trim();
}
export function safeSlug(value: unknown): string {
  const slug = normalizeSlug(str(value, 'slug', 100, true));
  if (!slug || slug.length > 80) fail('VALIDATION', 'Invalid slug.');
  return slug;
}
export async function event(db: Db, actor: string, action: string, type: string, id: string): Promise<void> {
  await db.query('INSERT INTO registry_events(id,actor_subject,action,entity_type,entity_id) VALUES($1,$2,$3,$4,$5)', [randomUUID(),actor,action,type,id]);
}
