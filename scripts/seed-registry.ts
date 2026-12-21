import { createHash } from 'node:crypto';
import pg from 'pg';
import { INITIAL_CAMPUSES, INITIAL_CLUBS } from '../src/data/registry.js';

const url=process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL_DIRECT or DATABASE_URL is required.');
function stableUuid(value:string):string {
  const hex=createHash('sha256').update(`pcss-registry-v1:${value}`).digest('hex').slice(0,32);
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-5${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20)}`;
}
const client=new pg.Client({connectionString:url});
await client.connect();
try {
  await client.query('BEGIN');
  let inserted=0;
  for (const item of INITIAL_CAMPUSES) {
    const id=stableUuid(item.id);
    const created=await client.query(`INSERT INTO schools(id,slug,name,short_name,city,address,grades_served,theme_color,founded_year,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft') ON CONFLICT (id) DO NOTHING RETURNING id`,[id,item.slug,item.name,item.shortName,item.city,item.address,item.gradesServed,item.themeColor,item.foundedYear]);
    if (created.rowCount) {
      inserted++;
      await client.query(`INSERT INTO route_paths(path,school_id,is_canonical) VALUES($1,$2,true)`,[`/campus/${item.slug}`,id]);
      await client.query(`INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('school',$1,$2)`,[item.id,id]);
    }
  }
  for (const item of INITIAL_CLUBS) {
    const id=stableUuid(item.id), school=INITIAL_CAMPUSES.find((entry)=>entry.slug===item.campusSlug);
    if (!school) throw new Error(`Unknown school for ${item.id}`);
    const created=await client.query(`INSERT INTO clubs(id,school_id,slug,name,category,short_description,advisor_name,advisor_email,student_lead,meeting_time,room_number,member_count,cover_image_url,open_enrollment,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'draft') ON CONFLICT (id) DO NOTHING RETURNING id`,[id,stableUuid(school.id),item.slug,item.name,item.category,item.shortDescription,item.advisorName,item.advisorEmail,item.studentLead,item.meetingTime,item.roomNumber,item.memberCount,item.coverImage,item.openEnrollment]);
    if (created.rowCount) {
      inserted++;
      for (const day of item.meetingDays) await client.query(`INSERT INTO club_meeting_days(club_id,day_number) VALUES($1,$2)`,[id,['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].indexOf(day)+1]);
      await client.query(`INSERT INTO route_paths(path,club_id,is_canonical) VALUES($1,$2,true)`,[`/sites/${item.campusSlug}/${item.slug}`,id]);
      await client.query(`INSERT INTO legacy_registry_ids(kind,legacy_id,entity_id) VALUES('club',$1,$2)`,[item.id,id]);
    }
  }
  if (inserted) await client.query('UPDATE registry_state SET revision=revision+1 WHERE id=true');
  await client.query('COMMIT');
  process.stdout.write(`Added ${inserted} draft records; existing records preserved.\n`);
} catch (error) { await client.query('ROLLBACK'); throw error; }
finally { await client.end(); }
