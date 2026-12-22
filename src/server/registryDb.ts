import { createHash, randomUUID } from 'node:crypto';
import type { Campus, Club } from '../data/registry.js';
import { campusHostname, clubHostname } from '../data/registryModel.js';
import { parseRegistrySnapshot } from '../data/registrySnapshot.js';
import { SCHOOL_EDITABLE_KEYS, CLUB_EDITABLE_KEYS } from '../shared/registryEditableFields.js';
import { getPool, transaction, fail, str, safeSlug, event, type Db, type Row } from './registryDbCore.js';
export { registryConfigured, closeRegistryPool, registryReady } from './registryDbCore.js';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
function school(row: Row): Campus & { version: number; status: string } {
  return { id: row.id, slug: row.slug, name: row.name, shortName: row.short_name, city: row.city || '', address: row.address || '', gradesServed: row.grades_served || '', themeColor: row.theme_color, foundedYear: row.founded_year || 1, subdomain: campusHostname(row.slug), version: Number(row.version), status: row.status };
}
function club(row: Row): Club & { version: number; status: string } {
  return { id: row.id, slug: row.slug, campusSlug: row.school_slug, name: row.name, category: row.category, shortDescription: row.short_description || '', advisorName: row.advisor_name || '', advisorEmail: row.advisor_email || '', studentLead: row.student_lead || '', meetingDays: row.meeting_days || [], meetingTime: row.meeting_time || '', roomNumber: row.room_number || '', memberCount: row.member_count, subdomain: clubHostname(row.school_slug, row.slug), coverImage: row.cover_image_url || '', openEnrollment: row.open_enrollment, version: Number(row.version), status: row.status, ...(row.legacy_id ? { legacyId:row.legacy_id } : {}) };
}
const clubSelect = `SELECT c.*, s.slug AS school_slug, l.legacy_id, COALESCE((SELECT array_agg(CASE d.day_number WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday' WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' ELSE 'Saturday' END ORDER BY d.day_number) FROM club_meeting_days d WHERE d.club_id=c.id), ARRAY[]::text[]) AS meeting_days FROM clubs c JOIN schools s ON s.id=c.school_id LEFT JOIN legacy_registry_ids l ON l.entity_id=c.id AND l.kind='club'`;
export async function registrySnapshot(includeDrafts: boolean): Promise<{ campuses: Campus[]; clubs: Club[]; revision: number }> {
  const db = await getPool().connect();
  try {
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const schoolsResult = await db.query(`SELECT * FROM schools ${includeDrafts ? "WHERE status <> 'archived'" : "WHERE status = 'published'"} ORDER BY name,id`);
    const clubsResult = await db.query(`${clubSelect} WHERE c.status ${includeDrafts ? "<> 'archived'" : "= 'published' AND s.status = 'published'"} ORDER BY c.name,c.id`);
    const revision = await db.query('SELECT revision FROM registry_state WHERE id=true');
    await db.query('COMMIT');
    return { campuses: schoolsResult.rows.map(school), clubs: clubsResult.rows.map(club), revision: Number(revision.rows[0].revision) };
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
function cursorValue(raw: string | null): { name:string; id:string; filter:string } | null {
  if (!raw) return null;
  try {
    const value=JSON.parse(Buffer.from(raw,'base64url').toString());
    if (typeof value.name==='string' && typeof value.id==='string' && typeof value.filter==='string') return value;
  } catch { /* Invalid cursor. */ }
  fail('VALIDATION','Invalid pagination cursor.');
}
export async function registryQuery(params: URLSearchParams, includeDrafts: boolean, admin = false): Promise<unknown> {
  const view=params.get('view');
  if (!['bootstrap','legacy','school','club','schools','clubs','route'].includes(view || '')) fail('VALIDATION','Unknown registry view.');
  if (view==='bootstrap') {
    const [schoolRows,categoryRows,state] = await Promise.all([
      getPool().query(`SELECT * FROM schools WHERE status ${includeDrafts?"<>'archived'":"='published'"} ORDER BY name,id`),
      getPool().query(`SELECT DISTINCT c.category FROM clubs c JOIN schools s ON s.id=c.school_id WHERE c.status ${includeDrafts?"<>'archived'":"='published' AND s.status='published'"} ORDER BY c.category`),
      getPool().query('SELECT revision FROM registry_state WHERE id=true'),
    ]);
    return {campuses:schoolRows.rows.map(school),categories:categoryRows.rows.map((row)=>row.category as string),revision:Number(state.rows[0].revision)};
  }
  if (view==='legacy') {
    const ids=(params.get('ids')||'').split(',').filter(Boolean);
    if (ids.length>50 || ids.some((id)=>id.length>100)) fail('VALIDATION','Invalid legacy IDs.');
    if (!ids.length) return {ids:{}};
    const result=await getPool().query(`SELECT l.legacy_id,l.entity_id FROM legacy_registry_ids l JOIN clubs c ON c.id=l.entity_id JOIN schools s ON s.id=c.school_id WHERE l.kind='club' AND l.legacy_id=ANY($1::text[]) AND c.status ${includeDrafts?"<>'archived'":"='published' AND s.status='published'"}`,[ids]);
    return {ids:Object.fromEntries(result.rows.map((row)=>[row.legacy_id,row.entity_id]))};
  }
  if (view==='school') {
    const id=params.get('id'),slug=params.get('slug');
    if (!id && !slug) fail('VALIDATION','School ID or slug required.');
    const result=await getPool().query(`SELECT * FROM schools WHERE ${id?'id::text=$1':'slug=$1'} AND status ${includeDrafts?"<>'archived'":"='published'"}`,[id || safeSlug(slug)]);
    if (!result.rows[0]) fail('NOT_FOUND','School not found.');
    return school(result.rows[0]);
  }
  if (view==='club') {
    const id=params.get('id'),schoolSlug=params.get('schoolSlug'),slug=params.get('slug');
    if (!id && (!schoolSlug || !slug)) fail('VALIDATION','Club ID or school and club slugs required.');
    const where=id ? 'c.id::text=$1' : 's.slug=$1 AND c.slug=$2';
    const result=await getPool().query(`${clubSelect} WHERE ${where} AND c.status ${includeDrafts?"<>'archived'":"='published' AND s.status='published'"}`,[...(id?[id]:[safeSlug(schoolSlug),safeSlug(slug)])]);
    if (!result.rows[0]) fail('NOT_FOUND','Club not found.');
    return club(result.rows[0]);
  }
  if (view==='route') {
    const path=params.get('path') || '';
    if (!/^\/(campus|sites)\/[a-z0-9/-]+$/.test(path) || path.length>200) fail('VALIDATION','Invalid route.');
    const result=await getPool().query('SELECT path,school_id,club_id,is_canonical FROM route_paths WHERE path=$1',[path]);
    if (!result.rows[0]) fail('NOT_FOUND','Route not found.');
    const target=result.rows[0];
    if (target.school_id) {
      const schoolResult=await getPool().query('SELECT slug,status FROM schools WHERE id=$1',[target.school_id]);
      if (!schoolResult.rows[0] || (!includeDrafts && schoolResult.rows[0].status!=='published')) fail('NOT_FOUND','Route not found.');
      return {canonicalPath:`/campus/${schoolResult.rows[0].slug}`,redirect:!target.is_canonical};
    }
    const clubResult=await getPool().query('SELECT c.slug,c.status,s.slug AS school_slug,s.status AS school_status FROM clubs c JOIN schools s ON s.id=c.school_id WHERE c.id=$1',[target.club_id]);
    if (!clubResult.rows[0] || (!includeDrafts && (clubResult.rows[0].status!=='published' || clubResult.rows[0].school_status!=='published'))) fail('NOT_FOUND','Route not found.');
    return {canonicalPath:`/sites/${clubResult.rows[0].school_slug}/${clubResult.rows[0].slug}`,redirect:!target.is_canonical};
  }
  const limitRaw=Number(params.get('limit') || 25);
  if (!Number.isInteger(limitRaw) || limitRaw<1 || limitRaw>100) fail('VALIDATION','Limit must be 1–100.');
  const filter=JSON.stringify({view,schoolId:params.get('schoolId'),campusSlugs:params.get('campusSlugs'),ids:params.get('ids'),excludeIds:params.get('excludeIds'),category:params.get('category'),day:params.get('day'),q:params.get('q'),status:params.get('status'),includeDrafts});
  const cursor=cursorValue(params.get('cursor'));
  if (cursor && cursor.filter!==filter) fail('VALIDATION','Cursor does not match filters.');
  const args:unknown[]=[];
  const where:string[]=[];
  const bind=(value:unknown)=>{args.push(value);return `$${args.length}`;};
  const status=params.get('status');
  if (status && !['draft','published','archived'].includes(status)) fail('VALIDATION','Invalid status.');
  if (status==='archived' && !includeDrafts) fail('FORBIDDEN','Editor access required.');
  if (status==='archived' && view==='schools' && !admin) fail('FORBIDDEN','Administrator access required.');
  if (!includeDrafts) where.push(view==='schools' ? "s.status='published'" : "c.status='published' AND s.status='published'");
  else if (status) where.push(view==='schools' ? `s.status=${bind(status)}` : `c.status=${bind(status)}`);
  else where.push(view==='schools' ? "s.status<>'archived'" : "c.status<>'archived' AND s.status<>'archived'");
  if (view==='clubs') {
    const schoolId=params.get('schoolId'); if (schoolId) where.push(`c.school_id=${bind(schoolId)}`);
    const campusSlugs=params.get('campusSlugs');
    if (campusSlugs) {
      const slugs=campusSlugs.split(',').map(safeSlug);
      if (slugs.length>50) fail('VALIDATION','Too many campuses.');
      where.push(`s.slug=ANY(${bind(slugs)}::text[])`);
    }
    const ids=params.get('ids');
    if (ids) {
      const clubIds=ids.split(',').map(entityId);
      if (clubIds.length>50) fail('VALIDATION','Too many club IDs.');
      where.push(`c.id=ANY(${bind(clubIds)}::uuid[])`);
    }
    const excludeIds=params.get('excludeIds');
    if (excludeIds) {
      const clubIds=excludeIds.split(',').map(entityId);
      if (clubIds.length>100) fail('VALIDATION','Too many excluded clubs.');
      where.push(`c.id<>ALL(${bind(clubIds)}::uuid[])`);
    }
    const category=params.get('category'); if (category) where.push(`c.category=${bind(str(category,'category',100))}`);
    const day=params.get('day'); if (day) {
      const dayNumber=days.indexOf(day as typeof days[number])+1;
      if (!dayNumber) fail('VALIDATION','Invalid day.');
      where.push(`EXISTS (SELECT 1 FROM club_meeting_days d WHERE d.club_id=c.id AND d.day_number=${bind(dayNumber)})`);
    }
  }
  const q=params.get('q');
  if (q) {
    if (q.length>100) fail('VALIDATION','Search query too long.');
    const pattern=`%${q.replace(/[\\%_]/g,'\\$&')}%`;
    where.push(view==='schools' ? `s.name ILIKE ${bind(pattern)} ESCAPE '\\'` : `(c.name ILIKE ${bind(pattern)} ESCAPE '\\' OR c.category ILIKE ${bind(pattern)} ESCAPE '\\' OR c.short_description ILIKE ${bind(pattern)} ESCAPE '\\' OR c.advisor_name ILIKE ${bind(pattern)} ESCAPE '\\' OR c.advisor_email ILIKE ${bind(pattern)} ESCAPE '\\' OR c.student_lead ILIKE ${bind(pattern)} ESCAPE '\\' OR c.slug ILIKE ${bind(pattern)} ESCAPE '\\' OR s.name ILIKE ${bind(pattern)} ESCAPE '\\')`);
  }
  if (cursor) where.push(view==='schools' ? `(s.name,s.id)>(${bind(cursor.name)},${bind(cursor.id)})` : `(c.name,c.id)>(${bind(cursor.name)},${bind(cursor.id)})`);
  const sql=view==='schools'
    ? `SELECT s.* FROM schools s WHERE ${where.join(' AND ')} ORDER BY s.name,s.id LIMIT ${bind(limitRaw+1)}`
    : `${clubSelect} WHERE ${where.join(' AND ')} ORDER BY c.name,c.id LIMIT ${bind(limitRaw+1)}`;
  const result=await getPool().query(sql,args);
  const rows=result.rows.slice(0,limitRaw);
  const last=rows.at(-1);
  return {items:view==='schools'?rows.map(school):rows.map(club),nextCursor:result.rows.length>limitRaw && last?Buffer.from(JSON.stringify({name:last.name,id:last.id,filter})).toString('base64url'):null};
}
export async function registryAliases(): Promise<Array<{path:string;canonicalPath:string}>> {
  const result=await getPool().query(`
    SELECT old.path, current.path AS canonical_path
    FROM route_paths old JOIN route_paths current
      ON current.is_canonical AND ((old.school_id IS NOT NULL AND old.school_id=current.school_id) OR (old.club_id IS NOT NULL AND old.club_id=current.club_id))
    LEFT JOIN schools s ON s.id=old.school_id
    LEFT JOIN clubs c ON c.id=old.club_id
    LEFT JOIN schools parent ON parent.id=c.school_id
    WHERE NOT old.is_canonical AND ((s.status='published') OR (c.status='published' AND parent.status='published'))
  `);
  return result.rows.map((row)=>({path:row.path,canonicalPath:row.canonical_path}));
}
function assertObject(value: unknown): asserts value is Row { if (!value || typeof value !== 'object' || Array.isArray(value)) fail('VALIDATION', 'Expected an object.'); }
function entityId(value:unknown):string { const id=str(value,'id',100,true); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) fail('VALIDATION','Invalid ID.'); return id; }
function expectedVersion(value: unknown): number { if (!Number.isSafeInteger(value) || Number(value) < 1) fail('VALIDATION', 'A valid version is required.'); return Number(value); }
function knownKeys(value: Row, keys: readonly string[]) { for (const key of Object.keys(value)) if (!keys.includes(key)) fail('VALIDATION', `Unknown field: ${key}.`); }
const schoolFields = SCHOOL_EDITABLE_KEYS;
const clubFields = CLUB_EDITABLE_KEYS;
function fields(value: Row, allowed: readonly string[]): Row { return Object.fromEntries(allowed.filter((key) => value[key] !== undefined).map((key) => [key, value[key]])); }
function schoolInput(input: unknown): Omit<Campus, 'id' | 'subdomain'> {
  assertObject(input);
  knownKeys(input, schoolFields);
  const themeColor = str(input.themeColor, 'themeColor', 20);
  if (!['navy','crimson','slate','gold'].includes(themeColor)) fail('VALIDATION', 'Invalid themeColor.');
  if (!Number.isInteger(input.foundedYear) || input.foundedYear < 1 || input.foundedYear > 9999) fail('VALIDATION', 'Invalid foundedYear.');
  return { slug: safeSlug(input.slug || input.shortName || input.name), name: str(input.name, 'name', 150, true), shortName: str(input.shortName, 'shortName', 80, true), city: str(input.city, 'city', 150), address: str(input.address, 'address', 300), gradesServed: str(input.gradesServed, 'gradesServed', 100), themeColor: themeColor as Campus['themeColor'], foundedYear: input.foundedYear };
}
function clubInput(input: unknown): Omit<Club, 'id' | 'subdomain'> {
  assertObject(input);
  knownKeys(input, clubFields);
  const meetingDays = input.meetingDays;
  if (!Array.isArray(meetingDays) || meetingDays.length > 6 || new Set(meetingDays).size !== meetingDays.length || meetingDays.some((day) => !days.includes(day))) fail('VALIDATION', 'Invalid meetingDays.');
  if (!Number.isInteger(input.memberCount) || input.memberCount < 0) fail('VALIDATION', 'Invalid memberCount.');
  if (typeof input.openEnrollment !== 'boolean') fail('VALIDATION', 'Invalid openEnrollment.');
  const advisorEmail = str(input.advisorEmail, 'advisorEmail', 254);
  if (advisorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(advisorEmail)) fail('VALIDATION', 'Invalid advisorEmail.');
  const coverImage = str(input.coverImage, 'coverImage', 2048);
  if (coverImage && !coverImage.startsWith('/') && !/^https:\/\//.test(coverImage)) fail('VALIDATION', 'Invalid coverImage.');
  return { slug: safeSlug(input.slug || input.name), campusSlug: safeSlug(input.campusSlug), name: str(input.name, 'name', 150, true), category: str(input.category, 'category', 100, true), shortDescription: str(input.shortDescription, 'shortDescription', 1000), advisorName: str(input.advisorName, 'advisorName', 150), advisorEmail, studentLead: str(input.studentLead, 'studentLead', 150), meetingDays, meetingTime: str(input.meetingTime, 'meetingTime', 100), roomNumber: str(input.roomNumber, 'roomNumber', 100), memberCount: input.memberCount, coverImage, openEnrollment: input.openEnrollment };
}
async function schoolBySlug(db: Db, slug: string) { const result = await db.query('SELECT * FROM schools WHERE slug=$1 AND status<>\'archived\' FOR UPDATE', [slug]); if (!result.rows[0]) fail('NOT_FOUND', 'School not found.'); return result.rows[0] as Row; }
async function schoolById(db: Db, id: string) { const result = await db.query('SELECT * FROM schools WHERE id=$1 AND status<>\'archived\' FOR UPDATE', [id]); if (!result.rows[0]) fail('NOT_FOUND', 'School not found.'); return result.rows[0] as Row; }
async function clubById(db: Db, id: string) { const result = await db.query('SELECT * FROM clubs WHERE id=$1 AND status<>\'archived\' FOR UPDATE', [id]); if (!result.rows[0]) fail('NOT_FOUND', 'Club not found.'); return result.rows[0] as Row; }
async function route(db: Db, path: string, column: 'school_id' | 'club_id', id: string) {
  await db.query(`UPDATE route_paths SET is_canonical=false WHERE ${column}=$1 AND is_canonical`, [id]);
  const existing = await db.query('SELECT * FROM route_paths WHERE path=$1 FOR UPDATE', [path]);
  if (existing.rows[0]) {
    if (existing.rows[0][column] !== id) fail('ROUTE_CONFLICT', 'Route is reserved by another record.');
    await db.query('UPDATE route_paths SET is_canonical=true WHERE path=$1', [path]);
  } else await db.query(`INSERT INTO route_paths(path,${column},is_canonical) VALUES($1,$2,true)`, [path,id]);
}
async function replaceDays(db: Db, id: string, meetingDays: string[]) {
  await db.query('DELETE FROM club_meeting_days WHERE club_id=$1', [id]);
  for (const day of meetingDays) await db.query('INSERT INTO club_meeting_days(club_id,day_number) VALUES($1,$2)', [id, days.indexOf(day as typeof days[number]) + 1]);
}
async function fullClub(db: Db, id: string): Promise<Club> { const result = await db.query(`${clubSelect} WHERE c.id=$1`, [id]); return club(result.rows[0]); }

export type RegistryCommand = { action: string; input?: unknown; id?: string; version?: number; targetCampusSlug?: string; expectedRevision?: number };
export async function registryCommand(command: RegistryCommand, actor: string, admin: boolean, idempotencyKey?: string): Promise<unknown> {
  if (!command || typeof command !== 'object') fail('VALIDATION', 'Invalid command.');
  const { action } = command;
  if (['archiveSchool','restoreSchool','import','publishSchool','publishClub'].includes(action) && !admin) fail('FORBIDDEN', 'Administrator access required.');
  const db=await getPool().connect();
  try {
    await db.query('BEGIN');
    let key:string|undefined;
    if (idempotencyKey) {
      key=str(idempotencyKey,'Idempotency-Key',100,true);
      const hash=createHash('sha256').update(JSON.stringify(command)).digest('hex');
      await db.query('DELETE FROM idempotency_requests WHERE actor_subject=$1 AND operation=$2 AND key=$3 AND expires_at<now()',[actor,action,key]);
      const inserted=await db.query(`INSERT INTO idempotency_requests(actor_subject,operation,key,request_hash,response_json,expires_at) VALUES($1,$2,$3,$4,'{}',now()+interval '24 hours') ON CONFLICT DO NOTHING RETURNING key`,[actor,action,key,hash]);
      if (!inserted.rowCount) {
        const existing=await db.query('SELECT request_hash,response_json FROM idempotency_requests WHERE actor_subject=$1 AND operation=$2 AND key=$3 FOR UPDATE',[actor,action,key]);
        if (existing.rows[0]?.request_hash!==hash) fail('VALIDATION','Idempotency key was used with different content.');
        await db.query('COMMIT'); return existing.rows[0].response_json;
      }
    }
    const result=await performRegistryCommand(db,command,actor,admin);
    if (key) await db.query('UPDATE idempotency_requests SET response_json=$4 WHERE actor_subject=$1 AND operation=$2 AND key=$3',[actor,action,key,JSON.stringify(result)]);
    await db.query('UPDATE registry_state SET revision=revision+1 WHERE id=true');
    await db.query('COMMIT'); return result;
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
async function performRegistryCommand(db:Db, command:RegistryCommand, actor:string,admin:boolean):Promise<unknown> {
    const {action,id,input}=command;
    if (action === 'createSchool') {
      const data = schoolInput(input); const newId = randomUUID();
      const result = await db.query(`INSERT INTO schools(id,slug,name,short_name,city,address,grades_served,theme_color,founded_year) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [newId,data.slug,data.name,data.shortName,data.city,data.address,data.gradesServed,data.themeColor,data.foundedYear]);
      await route(db, `/campus/${data.slug}`, 'school_id', newId); await event(db,actor,action,'school',newId); return school(result.rows[0]);
    }
    if (action === 'updateSchool') {
      const previous = await schoolById(db, entityId(id));
      if (Number(previous.version) !== expectedVersion(command.version)) fail('VERSION_CONFLICT','School changed since you opened it.');
      assertObject(input); knownKeys(input, schoolFields);
      const data = schoolInput({ ...fields(school(previous),schoolFields), ...input });
      const result = await db.query(`UPDATE schools SET slug=$2,name=$3,short_name=$4,city=$5,address=$6,grades_served=$7,theme_color=$8,founded_year=$9,version=version+1,updated_at=now() WHERE id=$1 RETURNING *`, [id,data.slug,data.name,data.shortName,data.city,data.address,data.gradesServed,data.themeColor,data.foundedYear]);
      if (data.slug !== previous.slug) {
        await route(db, `/campus/${data.slug}`, 'school_id', id!);
        const clubs = await db.query("SELECT id,slug FROM clubs WHERE school_id=$1 AND status<>'archived'", [id]);
        for (const item of clubs.rows) await route(db, `/sites/${data.slug}/${item.slug}`, 'club_id', item.id);
      }
      await event(db,actor,action,'school',id!); return school(result.rows[0]);
    }
    if (action === 'archiveSchool') {
      const active = await db.query("SELECT id FROM schools WHERE status<>'archived' ORDER BY id FOR UPDATE");
      const previous = await schoolById(db, entityId(id));
      if (Number(previous.version) !== expectedVersion(command.version)) fail('VERSION_CONFLICT','School changed since you opened it.');
      const dependents = await db.query("SELECT count(*)::int AS n FROM clubs WHERE school_id=$1 AND status<>'archived'", [id]);
      if (dependents.rows[0].n) fail('DEPENDENTS_EXIST', `${dependents.rows[0].n} clubs still belong to this school.`);
      if (active.rows.length <= 1) fail('DEPENDENTS_EXIST','Keep at least one school.');
      await db.query("UPDATE schools SET status='archived',version=version+1,updated_at=now() WHERE id=$1",[id]); await event(db,actor,action,'school',id!); return { ok:true,wasPublished:previous.status==='published' };
    }
    if (action === 'restoreSchool' || action === 'publishSchool') {
      const previous = await db.query('SELECT * FROM schools WHERE id=$1 FOR UPDATE',[entityId(id)]);
      if (!previous.rows[0]) fail('NOT_FOUND','School not found.');
      if (Number(previous.rows[0].version) !== expectedVersion(command.version)) fail('VERSION_CONFLICT','School changed since you opened it.');
      if (action==='restoreSchool' && previous.rows[0].status!=='archived') fail('VALIDATION','Only an archived school can be restored.');
      if (action==='publishSchool' && previous.rows[0].status!=='draft') fail('VALIDATION','Only a draft school can be published.');
      if (action === 'publishSchool' && process.env.REGISTRY_PUBLICATION_ENABLED !== 'true') fail('PUBLICATION_BLOCKED','Publication has not been enabled.');
      const status = action === 'publishSchool' ? 'published' : 'draft';
      const result = await db.query('UPDATE schools SET status=$2,version=version+1,updated_at=now() WHERE id=$1 RETURNING *',[id,status]);
      await event(db,actor,action,'school',id!); return school(result.rows[0]);
    }
    if (action === 'createClub') {
      const data = clubInput(input); const parent = await schoolBySlug(db,data.campusSlug); const newId=randomUUID();
      await db.query(`INSERT INTO clubs(id,school_id,slug,name,category,short_description,advisor_name,advisor_email,student_lead,meeting_time,room_number,member_count,cover_image_url,open_enrollment) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`, [newId,parent.id,data.slug,data.name,data.category,data.shortDescription,data.advisorName,data.advisorEmail,data.studentLead,data.meetingTime,data.roomNumber,data.memberCount,data.coverImage,data.openEnrollment]);
      await replaceDays(db,newId,data.meetingDays); await route(db,`/sites/${parent.slug}/${data.slug}`,'club_id',newId); await event(db,actor,action,'club',newId); return fullClub(db,newId);
    }
    if (action === 'updateClub' || action === 'moveClub') {
      const previous=await clubById(db,entityId(id));
      if (Number(previous.version)!==expectedVersion(command.version)) fail('VERSION_CONFLICT','Club changed since you opened it.');
      const parentResult=await db.query('SELECT slug FROM schools WHERE id=$1',[previous.school_id]);
      const before=await fullClub(db,id!);
      if (action === 'updateClub') { assertObject(input); knownKeys(input,clubFields); }
      const data=clubInput({ ...fields(before,clubFields), ...(action==='moveClub'? {campusSlug:command.targetCampusSlug}: input as object) });
      if (action==='updateClub' && data.campusSlug!==before.campusSlug) fail('VALIDATION','Use the move operation to change a club school.');
      const parent=await schoolBySlug(db,data.campusSlug);
      await db.query(`UPDATE clubs SET school_id=$2,slug=$3,name=$4,category=$5,short_description=$6,advisor_name=$7,advisor_email=$8,student_lead=$9,meeting_time=$10,room_number=$11,member_count=$12,cover_image_url=$13,open_enrollment=$14,version=version+1,updated_at=now() WHERE id=$1`, [id,parent.id,data.slug,data.name,data.category,data.shortDescription,data.advisorName,data.advisorEmail,data.studentLead,data.meetingTime,data.roomNumber,data.memberCount,data.coverImage,data.openEnrollment]);
      await replaceDays(db,id!,data.meetingDays);
      if (data.slug!==previous.slug || parent.slug!==parentResult.rows[0].slug) await route(db,`/sites/${parent.slug}/${data.slug}`,'club_id',id!);
      await event(db,actor,action,'club',id!); return fullClub(db,id!);
    }
    if (action === 'cloneClub') {
      await clubById(db,entityId(id));
      const source=await fullClub(db,id!);
      const data=clubInput({ ...fields(source,clubFields), campusSlug:command.targetCampusSlug });
      const parent=await schoolBySlug(db,data.campusSlug); const newId=randomUUID();
      await db.query(`INSERT INTO clubs(id,school_id,slug,name,category,short_description,advisor_name,advisor_email,student_lead,meeting_time,room_number,member_count,cover_image_url,open_enrollment) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,[newId,parent.id,data.slug,data.name,data.category,data.shortDescription,data.advisorName,data.advisorEmail,data.studentLead,data.meetingTime,data.roomNumber,data.memberCount,data.coverImage,data.openEnrollment]);
      await replaceDays(db,newId,data.meetingDays); await route(db,`/sites/${parent.slug}/${data.slug}`,'club_id',newId);
      await db.query(`INSERT INTO page_layouts(id,scope,club_id,content_json) SELECT $2,'club',$2,content_json FROM page_layouts WHERE club_id=$1`,[id,newId]);
      await event(db,actor,action,'club',newId); return fullClub(db,newId);
    }
    if (action === 'archiveClub') {
      const previous=await clubById(db,entityId(id));
      if (Number(previous.version)!==expectedVersion(command.version)) fail('VERSION_CONFLICT','Club changed since you opened it.');
      if (previous.status==='published' && !admin) fail('FORBIDDEN','Administrator access required to archive a published club.');
      await db.query("UPDATE clubs SET status='archived',version=version+1,updated_at=now() WHERE id=$1",[id]); await event(db,actor,action,'club',id!); return {ok:true,wasPublished:previous.status==='published'};
    }
    if (action === 'restoreClub' || action === 'publishClub') {
      const previous = await db.query('SELECT * FROM clubs WHERE id=$1 FOR UPDATE',[entityId(id)]);
      if (!previous.rows[0]) fail('NOT_FOUND','Club not found.');
      if (Number(previous.rows[0].version) !== expectedVersion(command.version)) fail('VERSION_CONFLICT','Club changed since you opened it.');
      if (action==='restoreClub' && previous.rows[0].status!=='archived') fail('VALIDATION','Only an archived club can be restored.');
      if (action==='publishClub' && previous.rows[0].status!=='draft') fail('VALIDATION','Only a draft club can be published.');
      if (action==='restoreClub') {
        const parent=await db.query('SELECT status FROM schools WHERE id=$1',[previous.rows[0].school_id]);
        if (parent.rows[0]?.status==='archived') fail('DEPENDENTS_EXIST','Restore the school before restoring this club.');
      }
      if (action === 'publishClub') {
        if (process.env.REGISTRY_PUBLICATION_ENABLED !== 'true') fail('PUBLICATION_BLOCKED','Publication has not been enabled.');
        const parent = await db.query('SELECT status FROM schools WHERE id=$1',[previous.rows[0].school_id]);
        if (parent.rows[0]?.status !== 'published') fail('PUBLICATION_BLOCKED','Publish the school first.');
      }
      const status = action === 'publishClub' ? 'published' : 'draft';
      await db.query('UPDATE clubs SET status=$2,version=version+1,updated_at=now() WHERE id=$1',[id,status]);
      if (action === 'restoreClub') {
        const parent=await db.query('SELECT slug FROM schools WHERE id=$1',[previous.rows[0].school_id]);
        if (!parent.rows[0]) fail('NOT_FOUND','School not found.');
        await route(db,`/sites/${parent.rows[0].slug}/${previous.rows[0].slug}`,'club_id',id!);
      }
      await event(db,actor,action,'club',id!); return fullClub(db,id!);
    }
    fail('VALIDATION','Unknown registry action.');

}

export async function registryImport(raw: string, dryRun: boolean, expectedRevision: number | undefined, actor: string): Promise<{schools:number;clubs:number;conflicts:string[];revision:number;applied:boolean}> {
  if (raw.length>500000) fail('VALIDATION','Snapshot is too large.');
  const parsed=parseRegistrySnapshot(raw);
  if (!parsed.ok) fail('VALIDATION',parsed.error);
  const inspect=async (db:Db, apply:boolean) => {
    const state=await db.query(`SELECT revision FROM registry_state WHERE id=true ${apply?'FOR UPDATE':''}`);
    const revision=Number(state.rows[0].revision);
    if (apply && revision!==expectedRevision) fail('VERSION_CONFLICT','Registry changed since the dry run.');
    const conflicts:string[]=[];
    for (const item of parsed.campuses) {
      const exists=await db.query('SELECT id FROM schools WHERE slug=$1 OR id::text=$2',[item.slug,item.id]);
      const legacy=await db.query("SELECT 1 FROM legacy_registry_ids WHERE kind='school' AND legacy_id=$1",[item.id]);
      const routeExists=await db.query('SELECT 1 FROM route_paths WHERE path=$1',[`/campus/${item.slug}`]);
      if (exists.rowCount || legacy.rowCount || routeExists.rowCount) conflicts.push(`School ${item.slug} already exists or its route is reserved.`);
    }
    for (const item of parsed.clubs) {
      const schoolItem=parsed.campuses.find((candidate)=>candidate.slug===item.campusSlug)!;
      const exists=await db.query('SELECT 1 FROM clubs c JOIN schools s ON s.id=c.school_id WHERE s.slug=$1 AND c.slug=$2',[item.campusSlug,item.slug]);
      const legacy=await db.query("SELECT 1 FROM legacy_registry_ids WHERE kind='club' AND legacy_id=$1",[item.id]);
      const routeExists=await db.query('SELECT 1 FROM route_paths WHERE path=$1',[`/sites/${item.campusSlug}/${item.slug}`]);
      if (exists.rowCount || legacy.rowCount || routeExists.rowCount || !schoolItem) conflicts.push(`Club ${item.campusSlug}/${item.slug} already exists or its route is reserved.`);
    }
    if (apply && conflicts.length) fail('SLUG_CONFLICT','Snapshot has conflicts. Run a dry run and resolve them.');
    if (apply) {
      const schoolIds=new Map<string,string>();
      for (const item of parsed.campuses) {
        const id=randomUUID(); schoolIds.set(item.slug,id);
        await db.query(`INSERT INTO schools(id,slug,name,short_name,city,address,grades_served,theme_color,founded_year) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[id,item.slug,item.name,item.shortName,item.city,item.address,item.gradesServed,item.themeColor,item.foundedYear]);
        await db.query(`INSERT INTO route_paths(path,school_id,is_canonical) VALUES($1,$2,true)`,[`/campus/${item.slug}`,id]);
        await db.query(`INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('school',$1,$2)`,[item.id,id]);
        await event(db,actor,'importSchool','school',id);
      }
      for (const item of parsed.clubs) {
        const id=randomUUID(),schoolId=schoolIds.get(item.campusSlug)!;
        await db.query(`INSERT INTO clubs(id,school_id,slug,name,category,short_description,advisor_name,advisor_email,student_lead,meeting_time,room_number,member_count,cover_image_url,open_enrollment) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,[id,schoolId,item.slug,item.name,item.category,item.shortDescription,item.advisorName,item.advisorEmail,item.studentLead,item.meetingTime,item.roomNumber,item.memberCount,item.coverImage,item.openEnrollment]);
        await replaceDays(db,id,item.meetingDays);
        await db.query(`INSERT INTO route_paths(path,club_id,is_canonical) VALUES($1,$2,true)`,[`/sites/${item.campusSlug}/${item.slug}`,id]);
        await db.query(`INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('club',$1,$2)`,[item.id,id]);
        await event(db,actor,'importClub','club',id);
      }
    }
    return {schools:parsed.campuses.length,clubs:parsed.clubs.length,conflicts,revision:revision+(apply?1:0),applied:apply};
  };
  if (!dryRun) return transaction((db)=>inspect(db,true));
  const db=await getPool().connect();
  try { return await inspect(db,false); } finally { db.release(); }
}

export { readLayout, writeLayout, resetLayout, publishLayout } from './pageLayoutPostgres.js';
