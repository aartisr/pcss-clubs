import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { registryCommand, registryQuery, registrySnapshot, readLayout, writeLayout, resetLayout, publishLayout } from '../src/server/registryDb.ts';
import { getPool } from '../src/server/registryDbCore.ts';
import { editableRegistryDraft } from '../src/shared/registryEditableFields.ts';

test('imported club update accepts the editor payload, preserves metadata, and rejects invalid updates', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const slug = `edit-${randomUUID().slice(0, 8)}`;
  await registryCommand({ action: 'createSchool', input: { slug, name: 'Edit test school', shortName: 'Edit', city: 'Test', address: '', gradesServed: '9-12', themeColor: 'navy', foundedYear: 2000 } }, 'test', true);
  const created = await registryCommand({ action: 'createClub', input: { slug: 'science', campusSlug: slug, name: 'Science', category: 'Science', shortDescription: '', advisorName: '', advisorEmail: '', studentLead: '', meetingDays: ['Monday'], meetingTime: '', roomNumber: '', memberCount: 0, coverImage: '', openEnrollment: true } }, 'test', true) as { id: string };
  await getPool().query("INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('club',$1,$2)", [`legacy-${slug}`, created.id]);
  const read = () => registryQuery(new URLSearchParams({ view: 'club', id: created.id }), true) as Promise<{ id: string; version: number; legacyId: string; name: string; advisorEmail: string; memberCount: number; meetingDays: string[]; roomNumber: string }>;
  const record = await read();
  assert.equal(record.legacyId, `legacy-${slug}`);
  const input = { ...editableRegistryDraft('club', record), name: 'Updated Science', advisorEmail: 'advisor@example.org', meetingDays: ['Monday', 'Thursday'], memberCount: 29 };
  const saved = await registryCommand({ action: 'updateClub', id: record.id, version: record.version, input }, 'test', false) as { name: string; legacyId: string; version: number };
  assert.equal(saved.name, 'Updated Science');
  assert.equal(saved.legacyId, `legacy-${slug}`);
  assert.equal(saved.version, record.version + 1);
  assert.deepEqual(await read(), { ...record, ...input, version: saved.version });

  for (const field of ['legacyId', 'id', 'version', 'status', 'subdomain', 'futureServerField']) {
    await assert.rejects(registryCommand({ action: 'updateClub', id: record.id, version: saved.version, input: { name: 'Should not save', [field]: 'unexpected' } }, 'test', false), { code: 'VALIDATION' }, `Rejected ${field}`);
  }
  for (const invalid of [
    { advisorEmail: 'invalid' },
    { meetingDays: ['Monday', 'Monday'] },
    { memberCount: -1 },
    { coverImage: 'http://insecure.example/image.png' },
    { campusSlug: 'another-campus' },
    { name: '' },
  ]) {
    await assert.rejects(registryCommand({ action: 'updateClub', id: record.id, version: saved.version, input: invalid }, 'test', false), { code: 'VALIDATION' });
  }
  await assert.rejects(registryCommand({ action: 'updateClub', id: record.id, version: record.version, input: { roomNumber: 'Changed' } }, 'test', false), { code: 'VERSION_CONFLICT' });
  assert.equal((await read()).version, saved.version);
  assert.equal((await read()).name, 'Updated Science');
  const partial = await registryCommand({ action: 'updateClub', id: record.id, version: saved.version, input: { roomNumber: 'Lab 2' } }, 'test', false) as { version: number; roomNumber: string; advisorEmail: string; meetingDays: string[] };
  assert.equal(partial.roomNumber, 'Lab 2');
  assert.equal(partial.advisorEmail, 'advisor@example.org');
  assert.deepEqual(partial.meetingDays, ['Monday', 'Thursday']);
  assert.equal(partial.version, saved.version + 1);
});

test('school update accepts only editable fields and preserves a valid partial update', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const slug = `school-edit-${randomUUID().slice(0, 8)}`;
  const record = await registryCommand({ action: 'createSchool', input: { slug, name: 'School to edit', shortName: 'Edit', city: 'Test', address: '', gradesServed: '9-12', themeColor: 'navy', foundedYear: 2000 } }, 'test', true) as { id: string; version: number; name: string; status: string };
  const input = { ...editableRegistryDraft('school', record), name: 'School updated', city: 'Boston, MA' };
  const updated = await registryCommand({ action: 'updateSchool', id: record.id, version: record.version, input }, 'test', false) as { id: string; version: number; name: string; city: string };
  assert.equal(updated.name, 'School updated');
  assert.equal(updated.city, 'Boston, MA');
  assert.equal(updated.version, record.version + 1);
  for (const field of ['id', 'version', 'status', 'subdomain', 'legacyId']) {
    await assert.rejects(registryCommand({ action: 'updateSchool', id: record.id, version: updated.version, input: { [field]: 'unexpected' } }, 'test', false), { code: 'VALIDATION' });
  }
  await assert.rejects(registryCommand({ action: 'updateSchool', id: record.id, version: record.version, input: { address: 'Stale' } }, 'test', false), { code: 'VERSION_CONFLICT' });
  const partial = await registryCommand({ action: 'updateSchool', id: record.id, version: updated.version, input: { address: '1 Main St' } }, 'test', false) as { version: number; name: string; city: string; address: string };
  assert.equal(partial.name, 'School updated');
  assert.equal(partial.city, 'Boston, MA');
  assert.equal(partial.address, '1 Main St');
  assert.equal(partial.version, updated.version + 1);
});

test('simultaneous club saves cannot overwrite one another and retries are idempotent', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const slug = `race-${randomUUID().slice(0, 8)}`;
  await registryCommand({ action: 'createSchool', input: { slug, name: 'Race test school', shortName: 'Race', city: 'Test', address: '', gradesServed: '9-12', themeColor: 'navy', foundedYear: 2000 } }, 'test', true);
  const club = await registryCommand({ action: 'createClub', input: { slug: 'club', campusSlug: slug, name: 'Original', category: 'General Interest', shortDescription: '', advisorName: '', advisorEmail: '', studentLead: '', meetingDays: [], meetingTime: '', roomNumber: '', memberCount: 0, coverImage: '', openEnrollment: true } }, 'test', true) as { id: string; version: number };
  const results = await Promise.allSettled([
    registryCommand({ action: 'updateClub', id: club.id, version: club.version, input: { name: 'First editor' } }, 'editor-a', false),
    registryCommand({ action: 'updateClub', id: club.id, version: club.version, input: { name: 'Second editor' } }, 'editor-b', false),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const rejected = results.find((result) => result.status === 'rejected');
  assert.equal(rejected?.status, 'rejected');
  if (rejected?.status === 'rejected') assert.equal(rejected.reason.code, 'VERSION_CONFLICT');
  const current = await registryQuery(new URLSearchParams({ view: 'club', id: club.id }), true) as { name: string; version: number };
  assert.ok(['First editor', 'Second editor'].includes(current.name));
  assert.equal(current.version, club.version + 1);

  const command = { action: 'updateClub', id: club.id, version: current.version, input: { roomNumber: 'Room 7' } };
  const key = `retry-${randomUUID()}`;
  const first = await registryCommand(command, 'editor-a', false, key) as { version: number; roomNumber: string };
  const retry = await registryCommand(command, 'editor-a', false, key) as { version: number; roomNumber: string };
  assert.deepEqual(retry, first);
  assert.equal(first.version, current.version + 1);
  await assert.rejects(registryCommand({ ...command, input: { roomNumber: 'Different' } }, 'editor-a', false, key), { code: 'VALIDATION' });
  const stored = await registryQuery(new URLSearchParams({ view: 'club', id: club.id }), true) as { version: number; roomNumber: string };
  assert.equal(stored.version, first.version);
  assert.equal(stored.roomNumber, 'Room 7');
});

test('PostgreSQL registry lifecycle and constraints', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
  const suffix=randomUUID().slice(0,8);
  const input=(slug:string)=>({slug,name:slug,shortName:slug,city:'Test',address:'',gradesServed:'9-12',themeColor:'navy',foundedYear:2000});
  const first=await registryCommand({action:'createSchool',input:input(`db-${suffix}-a`)},'test',true) as {id:string;slug:string;version:number};
  const second=await registryCommand({action:'createSchool',input:input(`db-${suffix}-b`)},'test',true) as {id:string;slug:string;version:number};
  const clubData={slug:'robotics',campusSlug:first.slug,name:'Robotics',category:'STEM & Robotics',shortDescription:'',advisorName:'',advisorEmail:'',studentLead:'',meetingDays:['Monday'],meetingTime:'',roomNumber:'',memberCount:0,coverImage:'',openEnrollment:true};
  const club=await registryCommand({action:'createClub',input:clubData},'test',true) as {id:string;version:number};
  await assert.rejects(registryCommand({action:'createClub',input:clubData},'test',true),{code:'23505'});
  await assert.rejects(registryCommand({action:'updateClub',id:club.id,version:club.version+1,input:{name:'Other'}},'test',true),{code:'VERSION_CONFLICT'});
  const moved=await registryCommand({action:'moveClub',id:club.id,version:club.version,targetCampusSlug:second.slug},'test',true) as {id:string;campusSlug:string;version:number};
  assert.equal(moved.id,club.id); assert.equal(moved.campusSlug,second.slug);
  const oldRoute=await registryQuery(new URLSearchParams({view:'route',path:`/sites/${first.slug}/robotics`}),true) as {redirect:boolean;canonicalPath:string};
  assert.equal(oldRoute.redirect,true); assert.equal(oldRoute.canonicalPath,`/sites/${second.slug}/robotics`);
  const layout={root:{props:{title:'Test'}},content:[{type:'ClubHero',props:{id:'hero-test'}}]};
  const ref={kind:'club' as const,campusSlug:second.slug,clubSlug:'robotics'};
  const saved=await writeLayout(ref,layout,null,'test');
  assert.equal(saved.version,1); assert.deepEqual((await readLayout(ref,true)).data,layout);
  await assert.rejects(writeLayout(ref,layout,null,'test'),{code:'VERSION_CONFLICT'});
  await resetLayout(ref,1,'test'); assert.equal((await readLayout(ref,true)).data,null);
  const listed=await registryQuery(new URLSearchParams({view:'clubs',schoolId:second.id,limit:'1'}),true) as {items:Array<{id:string}>};
  assert.equal(listed.items[0].id,club.id);
  const another=await registryCommand({action:'createClub',input:{...clubData,slug:'arts',name:'Arts',campusSlug:second.slug}},'test',true) as {id:string};
  const firstPage=await registryQuery(new URLSearchParams({view:'clubs',schoolId:second.id,limit:'1'}),true) as {items:Array<{id:string}>;nextCursor:string};
  const nextPage=await registryQuery(new URLSearchParams({view:'clubs',schoolId:second.id,limit:'1',cursor:firstPage.nextCursor}),true) as {items:Array<{id:string}>};
  assert.deepEqual([firstPage.items[0].id,nextPage.items[0].id],[another.id,club.id]);
  await assert.rejects(registryCommand({action:'archiveSchool',id:second.id,version:second.version},'test',true),{code:'DEPENDENTS_EXIST'});
  const archived=await registryCommand({action:'archiveClub',id:club.id,version:moved.version},'test',true);
  assert.deepEqual(archived,{ok:true,wasPublished:false});
  assert.equal((await registrySnapshot(true)).clubs.some((item)=>item.id===club.id),false);
});

test('published content stays separate from editor drafts', {skip:!process.env.TEST_DATABASE_URL},async()=>{
  process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
  process.env.REGISTRY_PUBLICATION_ENABLED='true';
  const suffix=randomUUID().slice(0,8);
  const command={action:'createSchool',input:{slug:`published-${suffix}`,name:'Published test school',shortName:'Published',city:'Test',address:'',gradesServed:'9-12',themeColor:'navy',foundedYear:2000}};
  const first=await registryCommand(command,'test',true,`seed-${suffix}`) as {id:string;slug:string;version:number};
  const replay=await registryCommand(command,'test',true,`seed-${suffix}`) as {id:string};
  assert.equal(replay.id,first.id);
  const publishedSchool=await registryCommand({action:'publishSchool',id:first.id,version:first.version},'test',true) as {version:number};
  assert.equal(publishedSchool.version,2);
  const club=await registryCommand({action:'createClub',input:{slug:'science',campusSlug:first.slug,name:'Science',category:'Science',shortDescription:'',advisorName:'',advisorEmail:'',studentLead:'',meetingDays:[],meetingTime:'',roomNumber:'',memberCount:0,coverImage:'',openEnrollment:true}},'test',true) as {id:string;version:number};
  await registryCommand({action:'publishClub',id:club.id,version:club.version},'test',true);
  const bootstrap=await registryQuery(new URLSearchParams({view:'bootstrap'}),false) as {campuses:Array<{id:string}>;categories:string[];clubs?:unknown};
  assert.ok(bootstrap.campuses.some((item)=>item.id===first.id));
  assert.ok(bootstrap.categories.includes('Science'));
  assert.equal(bootstrap.clubs,undefined);
  const page=await registryQuery(new URLSearchParams({view:'clubs',campusSlugs:first.slug,category:'Science',q:'Science',limit:'1'}),false) as {items:Array<{id:string}>};
  assert.equal(page.items[0]?.id,club.id);
  const byId=await registryQuery(new URLSearchParams({view:'clubs',ids:club.id,limit:'1'}),false) as {items:Array<{id:string}>};
  assert.equal(byId.items[0]?.id,club.id);
  const hidden=await registryQuery(new URLSearchParams({view:'clubs',ids:club.id,excludeIds:club.id,limit:'1'}),false) as {items:Array<{id:string}>};
  assert.equal(hidden.items.length,0);
  const ref={kind:'club' as const,campusSlug:first.slug,clubSlug:'science'};
  const draft={root:{props:{title:'Draft'}},content:[{type:'ClubHero',props:{id:'hero-draft'}}]};
  const saved=await writeLayout(ref,draft,null,'test');
  assert.equal((await readLayout(ref,false)).data,null);
  const publicVersion=await publishLayout(ref,saved.version,'test');
  assert.deepEqual((await readLayout(ref,false)).data,draft);
  await writeLayout(ref,{...draft,root:{props:{title:'New draft'}}},publicVersion.version,'test');
  assert.deepEqual((await readLayout(ref,false)).data,draft);
});

test('editors can archive and restore drafts while public club removal needs an administrator', {skip:!process.env.TEST_DATABASE_URL},async()=>{
  process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
  process.env.REGISTRY_PUBLICATION_ENABLED='true';
  const slug=`remove-${randomUUID().slice(0,8)}`;
  const school=await registryCommand({action:'createSchool',input:{slug,name:'Removal test school',shortName:'Removal',city:'Test',address:'',gradesServed:'9-12',themeColor:'navy',foundedYear:2000}},'test',true) as {id:string;version:number};
  const club=await registryCommand({action:'createClub',input:{slug:'club',campusSlug:slug,name:'Removal test club',category:'General Interest',shortDescription:'',advisorName:'',advisorEmail:'',studentLead:'',meetingDays:[],meetingTime:'',roomNumber:'',memberCount:0,coverImage:'',openEnrollment:true}},'editor',false) as {id:string;version:number};
  await registryCommand({action:'archiveClub',id:club.id,version:club.version},'editor',false);
  const archived=await registryQuery(new URLSearchParams({view:'clubs',status:'archived',ids:club.id}),true,false) as {items:Array<{id:string;version:number}>};
  assert.equal(archived.items[0]?.id,club.id);
  await assert.rejects(registryQuery(new URLSearchParams({view:'clubs',status:'archived',ids:club.id}),false,false),{code:'FORBIDDEN'});
  const restored=await registryCommand({action:'restoreClub',id:club.id,version:archived.items[0].version},'editor',false) as {status:string;version:number};
  assert.equal(restored.status,'draft');
  const publishedSchool=await registryCommand({action:'publishSchool',id:school.id,version:school.version},'admin',true) as {version:number};
  assert.ok(publishedSchool.version>school.version);
  const publishedClub=await registryCommand({action:'publishClub',id:club.id,version:restored.version},'admin',true) as {version:number};
  await assert.rejects(registryCommand({action:'archiveClub',id:club.id,version:publishedClub.version},'editor',false),{code:'FORBIDDEN'});
});
