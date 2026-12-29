import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import { loadEnv } from 'vite';
import { INITIAL_CAMPUSES, INITIAL_CLUBS } from '../src/data/registry.js';

const env = loadEnv('prod', process.cwd(), '');
if (env.VITE_PUBLIC_ENV !== 'production' || env.VITE_REGISTRY_BACKEND !== 'database') {
  throw new Error('Production seed requires VITE_PUBLIC_ENV=production and VITE_REGISTRY_BACKEND=database.');
}
let pooled: URL;
let direct: URL;
try {
  pooled = new URL(env.DATABASE_URL || '');
  direct = new URL(env.DATABASE_URL_DIRECT || env.DATABASE_URL || '');
} catch {
  throw new Error('Production seed requires valid DATABASE_URL and DATABASE_URL_DIRECT PostgreSQL URLs.');
}
if (!pooled.hostname.endsWith('.neon.tech') || !['postgres:', 'postgresql:'].includes(pooled.protocol) ||
    direct.hostname !== pooled.hostname.replace('-pooler.', '.') || direct.pathname !== pooled.pathname ||
    direct.username !== pooled.username || direct.password !== pooled.password) {
  throw new Error('Production pooled and direct URLs must identify the same Neon database and role.');
}

const school = INITIAL_CAMPUSES.find((item) => item.slug === 'pcss2');
const club = INITIAL_CLUBS.find((item) => item.campusSlug === 'pcss2' && item.slug === 'robotics');
if (!school || !club) throw new Error('PCSS II Robotics seed records are missing.');

const sql = neon(direct.href, { fetchOptions: { signal: AbortSignal.timeout(30000) } });
const migrations = (await sql.query('SELECT version FROM schema_migrations ORDER BY version')).map((row) => row.version);
const expectedMigrations = fs.readdirSync(path.join(process.cwd(), 'db/migrations'))
  .filter((name) => /^\d+_.*\.sql$/.test(name)).sort();
if (JSON.stringify(migrations) !== JSON.stringify(expectedMigrations)) {
  throw new Error('Production migrations are incomplete. Run db:migrate before seeding.');
}

const tables = ['schools', 'clubs', 'club_meeting_days', 'page_layouts', 'route_paths',
  'registry_events', 'idempotency_requests', 'legacy_registry_ids'];
async function currentState() {
  const counts: Record<string, number> = {};
  for (const table of tables) counts[table] = Number((await sql.query(`SELECT count(*)::int AS n FROM ${table}`))[0].n);
  const revision = String((await sql.query('SELECT revision FROM registry_state WHERE id=true'))[0]?.revision ?? 'missing');
  const schools = await sql.query('SELECT slug, name, status FROM schools ORDER BY slug');
  const clubs = await sql.query('SELECT s.slug AS school_slug, c.slug, c.name, c.status FROM clubs c JOIN schools s ON s.id=c.school_id ORDER BY s.slug, c.slug');
  return { counts, revision, schools, clubs };
}

const before = await currentState();
if (Object.values(before.counts).some((count) => count !== 0) || before.revision !== '0') {
  console.log(JSON.stringify({ result: 'skipped', reason: 'production registry is not empty', ...before }, null, 2));
} else if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ result: 'ready', willAdd: { school: school.name, club: club.name, status: 'published' }, before }, null, 2));
} else {
  if (env.REGISTRY_PUBLICATION_ENABLED !== 'false' || env.VITE_REGISTRY_PUBLICATION_ENABLED !== 'false') {
    throw new Error('Production seed expects publication flags to remain disabled for sample content.');
  }
  const schoolId = randomUUID();
  const clubId = randomUUID();
  const emptyCondition = tables.map((table) => `(SELECT count(*) FROM ${table}) = 0`).join(' AND ');
  const queries = [
    sql.query(`LOCK TABLE ${tables.join(', ')}, registry_state IN SHARE ROW EXCLUSIVE MODE`),
    sql.query(`DO $$ BEGIN IF NOT (${emptyCondition} AND (SELECT revision FROM registry_state WHERE id=true) = 0) THEN RAISE EXCEPTION 'Production registry was populated before seed'; END IF; END $$`),
    sql.query(`INSERT INTO schools(id,slug,name,short_name,city,address,grades_served,theme_color,founded_year,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'published')`,
      [schoolId, school.slug, school.name, school.shortName, school.city, school.address, school.gradesServed, school.themeColor, school.foundedYear]),
    sql.query(`INSERT INTO clubs(id,school_id,slug,name,category,short_description,advisor_name,advisor_email,student_lead,
      meeting_time,room_number,member_count,cover_image_url,open_enrollment,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'published')`,
      [clubId, schoolId, club.slug, club.name, club.category, club.shortDescription, club.advisorName, club.advisorEmail,
        club.studentLead, club.meetingTime, club.roomNumber, club.memberCount, club.coverImage, club.openEnrollment]),
  ];
  for (const day of club.meetingDays) {
    const dayNumber = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(day) + 1;
    if (dayNumber === 0) throw new Error(`Unsupported meeting day: ${day}`);
    queries.push(sql.query('INSERT INTO club_meeting_days(club_id,day_number) VALUES($1,$2)', [clubId, dayNumber]));
  }
  queries.push(
    sql.query('INSERT INTO route_paths(path,school_id,is_canonical) VALUES($1,$2,true)', [`/campus/${school.slug}`, schoolId]),
    sql.query('INSERT INTO route_paths(path,club_id,is_canonical) VALUES($1,$2,true)', [`/sites/${school.slug}/${club.slug}`, clubId]),
    sql.query("INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('school',$1,$2)", [school.id, schoolId]),
    sql.query("INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('club',$1,$2)", [club.id, clubId]),
    sql.query('UPDATE registry_state SET revision=revision+1 WHERE id=true'),
    sql.query(`DO $$ BEGIN IF (SELECT count(*) FROM schools) <> 1 OR (SELECT count(*) FROM clubs) <> 1 OR
      (SELECT count(*) FROM clubs c JOIN schools s ON s.id=c.school_id WHERE s.slug='pcss2' AND c.slug='robotics' AND s.status='published' AND c.status='published') <> 1
      THEN RAISE EXCEPTION 'Production Robotics seed verification failed'; END IF; END $$`),
  );
  await sql.transaction(queries);
  const after = await currentState();
  if (after.counts.schools !== 1 || after.counts.clubs !== 1 || after.clubs[0]?.slug !== 'robotics') {
    throw new Error('Production seed committed, but the post-commit verification failed. Inspect production before rerunning.');
  }
  console.log(JSON.stringify({ result: 'seeded', ...after }, null, 2));
}
