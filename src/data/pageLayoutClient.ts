import type { Data } from '@measured/puck';
import type { PageReference } from '../puck/pageModel';

export type PageLayoutRecord = { data: Data | null; version: number | null };
export interface PageLayoutClient {
  read(page: PageReference, signal?: AbortSignal): Promise<PageLayoutRecord>;
  save(page: PageReference, data: Data, version: number | null): Promise<{ version: number }>;
  reset(page: PageReference, version: number | null): Promise<PageLayoutRecord>;
  publish(page: PageReference, version: number | null): Promise<{ version: number }>;
}

export function pageLayoutUrl(page: PageReference): string {
  const query = new URLSearchParams({ kind: page.kind });
  if (page.kind === 'campus' || page.kind === 'club') query.set('campusSlug', page.campusSlug);
  if (page.kind === 'club') query.set('clubSlug', page.clubSlug);
  return `/api/registry-layout?${query}`;
}

export function createHttpPageLayoutClient(fetcher: typeof fetch = fetch): PageLayoutClient {
  async function request<T>(page: PageReference, method: string, payload?: unknown, signal?: AbortSignal): Promise<T> {
    const response = await fetcher(pageLayoutUrl(page), {
      method, signal,
      ...(payload === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Request failed.');
    return body as T;
  }
  return {
    read: (page, signal) => request(page, 'GET', undefined, signal),
    save: (page, data, version) => request(page, 'PUT', { data, version }),
    reset: (page, version) => request(page, 'DELETE', { version }),
    publish: (page, version) => request(page, 'POST', { version }),
  };
}

export const pageLayoutClient = createHttpPageLayoutClient();
