import type { Club } from './registry';

export function migrateSavedClubs(ids:string[],clubs:Club[]):string[] {
  return ids.map((id)=>clubs.find((club)=>(club as Club & {legacyId?:string}).legacyId===id)?.id || id);
}
