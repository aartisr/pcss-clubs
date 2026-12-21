import type { Campus, Club } from './registry';
import { isValidPageData, normalizePageData, type PageReference } from '../puck/pageModel';
import { layoutStorageKey } from '../puck/pageLayoutStore';
import { pageLayoutClient, type PageLayoutClient } from './pageLayoutClient';

export async function migrateBrowserLayouts(campuses:Campus[],clubs:Club[],client:PageLayoutClient=pageLayoutClient):Promise<{imported:number;skipped:number}> {
  const pages:PageReference[]=[{kind:'home'},{kind:'credits'},...campuses.map((item)=>({kind:'campus' as const,campusSlug:item.slug})),...clubs.map((item)=>({kind:'club' as const,campusSlug:item.campusSlug,clubSlug:item.slug}))];
  let imported=0,skipped=0;
  for (const page of pages) {
    const raw=window.localStorage.getItem(layoutStorageKey(page));
    if (!raw) continue;
    let data;
    try { data=normalizePageData(page,JSON.parse(raw)); } catch { skipped++; continue; }
    if (!isValidPageData(page,data)) { skipped++; continue; }
    try {
      const current=await client.read(page);
      if (current.version!==null) { skipped++; continue; }
      await client.save(page,data,null);
      imported++;
    } catch { skipped++; }
  }
  return {imported,skipped};
}
