import type { Data } from '@measured/puck';
import type { PageReference } from '../puck/pageModel';
import { pageLayoutUrl, readPageLayout, type PageLayoutRecord } from './pageLayoutRead';

export { pageLayoutUrl, type PageLayoutRecord } from './pageLayoutRead';
export interface PageLayoutClient {
  read(page: PageReference, signal?: AbortSignal): Promise<PageLayoutRecord>;
  save(page: PageReference, data: Data, version: number | null): Promise<{ version: number }>;
  reset(page: PageReference, version: number | null): Promise<PageLayoutRecord>;
  publish(page: PageReference, version: number | null): Promise<{ version: number }>;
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
    read: (page, signal) => readPageLayout(page, signal, fetcher),
    save: (page, data, version) => request(page, 'PUT', { data, version }),
    reset: (page, version) => request(page, 'DELETE', { version }),
    publish: (page, version) => request(page, 'POST', { version }),
  };
}

export const pageLayoutClient = createHttpPageLayoutClient();
