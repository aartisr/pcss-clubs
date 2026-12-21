import { randomUUID } from 'node:crypto';
import { getPool, transaction, fail, safeSlug, event, type Db } from './registryDbCore.js';
import { validatePageLayout } from './pageLayoutValidation.js';
import type { PageRef as LayoutRef } from './pageLayoutPort.js';

async function layoutOwner(db: Db, ref: LayoutRef, includeDrafts: boolean): Promise<{ scope: string; column: 'school_id' | 'club_id' | null; id: string | null }> {
  if (ref.kind === 'home' || ref.kind === 'credits') return { scope:ref.kind,column:null,id:null };
  if (!ref.campusSlug) fail('VALIDATION','School slug required.');
  const campus = await db.query('SELECT id,status FROM schools WHERE slug=$1',[safeSlug(ref.campusSlug)]);
  if (!campus.rows[0] || (!includeDrafts && campus.rows[0].status !== 'published')) fail('NOT_FOUND','Page not found.');
  if (ref.kind === 'campus') return {scope:'campus',column:'school_id',id:campus.rows[0].id};
  if (!ref.clubSlug) fail('VALIDATION','Club slug required.');
  const club = await db.query('SELECT id,status FROM clubs WHERE school_id=$1 AND slug=$2',[campus.rows[0].id,safeSlug(ref.clubSlug)]);
  if (!club.rows[0] || (!includeDrafts && club.rows[0].status !== 'published')) fail('NOT_FOUND','Page not found.');
  return {scope:'club',column:'club_id',id:club.rows[0].id};
}
export async function readLayout(ref: LayoutRef, includeDrafts: boolean): Promise<{ data: unknown; version: number | null }> {
  const db=await getPool().connect();
  try {
    const owner=await layoutOwner(db,ref,includeDrafts);
    const result=owner.column
      ? await db.query(`SELECT content_json,published_json,version FROM page_layouts WHERE scope=$1 AND ${owner.column}=$2`,[owner.scope,owner.id])
      : await db.query('SELECT content_json,published_json,version FROM page_layouts WHERE scope=$1',[owner.scope]);
    return {data:(includeDrafts ? result.rows[0]?.content_json : result.rows[0]?.published_json) ?? null,version:result.rows[0] ? Number(result.rows[0].version) : null};
  } finally { db.release(); }
}
export async function writeLayout(ref: LayoutRef, data: unknown, version: number | null, actor: string): Promise<{data:unknown;version:number}> {
  validatePageLayout(ref, data);
  return transaction(async (db) => {
    const owner=await layoutOwner(db,ref,true);
    const existing=owner.column
      ? await db.query(`SELECT id,version FROM page_layouts WHERE scope=$1 AND ${owner.column}=$2 FOR UPDATE`,[owner.scope,owner.id])
      : await db.query('SELECT id,version FROM page_layouts WHERE scope=$1 FOR UPDATE',[owner.scope]);
    const current=existing.rows[0];
    if (current && Number(current.version)!==version) fail('VERSION_CONFLICT','Page changed since you opened it.');
    if (!current && version!==null) fail('VERSION_CONFLICT','Page changed since you opened it.');
    let result;
    if (current) result=await db.query('UPDATE page_layouts SET content_json=$2,version=version+1,updated_at=now() WHERE id=$1 RETURNING version',[current.id,data]);
    else result=await db.query(`INSERT INTO page_layouts(id,scope,school_id,club_id,content_json) VALUES($1,$2,$3,$4,$5) RETURNING version`,[randomUUID(),owner.scope,owner.column==='school_id'?owner.id:null,owner.column==='club_id'?owner.id:null,data]);
    await event(db,actor,'saveLayout',owner.scope,owner.id || randomUUID());
    return {data,version:Number(result.rows[0].version)};
  });
}
export async function resetLayout(ref: LayoutRef, version: number | null, actor: string): Promise<{data:null;version:number|null}> {
  return transaction(async (db) => {
    const owner=await layoutOwner(db,ref,true);
    const existing=owner.column
      ? await db.query(`SELECT id,version FROM page_layouts WHERE scope=$1 AND ${owner.column}=$2 FOR UPDATE`,[owner.scope,owner.id])
      : await db.query('SELECT id,version FROM page_layouts WHERE scope=$1 FOR UPDATE',[owner.scope]);
    if (existing.rows[0] && Number(existing.rows[0].version)!==version) fail('VERSION_CONFLICT','Page changed since you opened it.');
    const updated=existing.rows[0] ? await db.query('UPDATE page_layouts SET content_json=NULL,version=version+1,updated_at=now() WHERE id=$1 RETURNING version',[existing.rows[0].id]) : null;
    await event(db,actor,'resetLayout',owner.scope,owner.id || randomUUID());
    return {data:null,version:updated?.rows[0] ? Number(updated.rows[0].version):null};
  });
}
export async function publishLayout(ref:LayoutRef, version:number|null, actor:string):Promise<{version:number}> {
  if (process.env.REGISTRY_PUBLICATION_ENABLED!=='true') fail('PUBLICATION_BLOCKED','Publication has not been enabled.');
  return transaction(async (db)=>{
    const owner=await layoutOwner(db,ref,true);
    if (owner.column) {
      const status=await db.query(`SELECT status FROM ${owner.column==='school_id'?'schools':'clubs'} WHERE id=$1`,[owner.id]);
      if (status.rows[0]?.status!=='published') fail('PUBLICATION_BLOCKED','Publish the school or club first.');
    }
    const existing=owner.column
      ? await db.query(`SELECT id,version FROM page_layouts WHERE scope=$1 AND ${owner.column}=$2 FOR UPDATE`,[owner.scope,owner.id])
      : await db.query('SELECT id,version FROM page_layouts WHERE scope=$1 FOR UPDATE',[owner.scope]);
    if (!existing.rows[0]) fail('NOT_FOUND','Save a draft layout first.');
    if (Number(existing.rows[0].version)!==version) fail('VERSION_CONFLICT','Page changed since you opened it.');
    const updated=await db.query('UPDATE page_layouts SET published_json=content_json,version=version+1,updated_at=now() WHERE id=$1 RETURNING version',[existing.rows[0].id]);
    await event(db,actor,'publishLayout',owner.scope,owner.id || randomUUID());
    return {version:Number(updated.rows[0].version)};
  });
}
