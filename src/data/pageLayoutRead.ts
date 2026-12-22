import type { Data } from '@measured/puck';
import type { PageReference } from '../puck/pageModel';

export type PageLayoutRecord = { data: Data | null; version: number | null };

export function pageLayoutUrl(page: PageReference): string {
  const query = new URLSearchParams({ kind: page.kind });
  if (page.kind === 'campus' || page.kind === 'club') query.set('campusSlug', page.campusSlug);
  if (page.kind === 'club') query.set('clubSlug', page.clubSlug);
  return `/api/registry-layout?${query}`;
}

export async function readPageLayout(page: PageReference, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<PageLayoutRecord> {
  const response = await fetcher(pageLayoutUrl(page), { method: 'GET', signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load page layout.');
  return body as PageLayoutRecord;
}
