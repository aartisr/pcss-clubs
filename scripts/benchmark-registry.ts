import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import pg from 'pg';
import { closeRegistryPool, registryQuery, registrySnapshot } from '../src/server/registryDb.js';

const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/i.test(new URL(url).pathname)) throw new Error('TEST_DATABASE_URL must point to a disposable test database.');
const size = Number(process.env.BENCH_CLUBS || 3000);
if (!Number.isInteger(size) || size < 100 || size > 20000) throw new Error('BENCH_CLUBS must be 100–20000.');
process.env.DATABASE_URL = url;

const client = new pg.Client({ connectionString: url });
const schoolId = randomUUID();
const slug = `bench-${schoolId.slice(0, 8)}`;
function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(sorted.length * fraction) - 1] * 10) / 10;
}
async function measure(work: () => Promise<unknown>, rounds: number): Promise<{ p50: number; p95: number }> {
  const samples: number[] = [];
  for (let i = 0; i < rounds; i++) {
    const start = performance.now();
    await work();
    samples.push(performance.now() - start);
  }
  return { p50: percentile(samples, 0.5), p95: percentile(samples, 0.95) };
}

await client.connect();
try {
  await client.query("INSERT INTO schools(id,slug,name,short_name,theme_color,status) VALUES($1,$2,$3,$4,'navy','published')", [schoolId, slug, 'Benchmark School', 'Benchmark']);
  await client.query(`INSERT INTO clubs(id,school_id,slug,name,category,status)
    SELECT md5($2 || ':' || n)::uuid,$1,'bench-' || n,'Benchmark Club ' || lpad(n::text,6,'0'),'Benchmark','published'
    FROM generate_series(1,$3) AS n`, [schoolId, schoolId, size]);
  await client.query('ANALYZE schools');
  await client.query('ANALYZE clubs');
  const bootstrap = await registryQuery(new URLSearchParams({ view: 'bootstrap' }), false);
  const firstPage = await registryQuery(new URLSearchParams({ view: 'clubs', schoolId, limit: '100' }), false);
  const bootstrapTiming = await measure(() => registryQuery(new URLSearchParams({ view: 'bootstrap' }), false), 20);
  const list = await measure(() => registryQuery(new URLSearchParams({ view: 'clubs', schoolId, limit: '100' }), false), 20);
  const search = await measure(() => registryQuery(new URLSearchParams({ view: 'clubs', q: 'Benchmark Club 000', limit: '20' }), false), 20);
  const noHitSearch = await measure(() => registryQuery(new URLSearchParams({ view: 'clubs', q: 'no-such-benchmark-club', limit: '20' }), false), 20);
  const sample = await registrySnapshot(false);
  const snapshot = await measure(() => registrySnapshot(false), 5);
  process.stdout.write(JSON.stringify({ clubs: size, bootstrapMs:bootstrapTiming, bootstrapBytes:Buffer.byteLength(JSON.stringify(bootstrap)), list100Ms: list, list100Bytes:Buffer.byteLength(JSON.stringify(firstPage)), search20Ms:search, noHitSearch20Ms:noHitSearch, fullSnapshotMs: snapshot, fullSnapshotBytes: Buffer.byteLength(JSON.stringify(sample)) }) + '\n');
} finally {
  await closeRegistryPool();
  await client.query('DELETE FROM clubs WHERE school_id=$1', [schoolId]);
  await client.query('DELETE FROM schools WHERE id=$1', [schoolId]);
  await client.end();
}
