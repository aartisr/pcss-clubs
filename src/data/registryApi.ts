import { fetchJson } from './httpClient';
import type { Campus, Club } from './registry';

export const DATABASE_REGISTRY = Boolean(import.meta.env && import.meta.env.VITE_REGISTRY_BACKEND === 'database');
export type Versioned<T> = T & { version: number; status: 'draft' | 'published' | 'archived' };
export type RegistryResponse = { campuses: Versioned<Campus>[]; clubs: Versioned<Club>[]; revision: number };
export type RegistryBootstrap = { campuses: Versioned<Campus>[]; categories: string[]; revision: number };
export type ClubPage = { items: Versioned<Club>[]; nextCursor: string | null };

/** Single JSON transport for the registry endpoint: one place for parsing and error mapping. */
async function requestRegistry<T>(params: URLSearchParams | null, fallback: string, init: RequestInit = {}): Promise<T> {
  const { ok, body } = await fetchJson<T & { error?: string }>(params ? `/api/registry?${params}` : '/api/registry', init);
  if (!ok) throw new Error(body?.error || fallback);
  return (body ?? {}) as T;
}

function readRegistry<T>(params: URLSearchParams, signal?: AbortSignal): Promise<T> {
  return requestRegistry<T>(params, 'Could not load the directory.', { signal });
}

export function fetchRegistryBootstrap(signal?: AbortSignal): Promise<RegistryBootstrap> {
  return readRegistry(new URLSearchParams({view:'bootstrap'}),signal);
}

export function fetchClubPage(params: URLSearchParams, signal?: AbortSignal): Promise<ClubPage> {
  const query = new URLSearchParams(params);
  query.set('view','clubs');
  return readRegistry(query,signal);
}

export function fetchClubDetail(campusSlug: string, slug: string, signal?: AbortSignal): Promise<Versioned<Club>> {
  return readRegistry(new URLSearchParams({view:'club',schoolSlug:campusSlug,slug}),signal);
}

export async function fetchLegacyClubIds(ids: string[]): Promise<Record<string,string>> {
  if (!ids.length) return {};
  const result=await readRegistry<{ids:Record<string,string>}>(new URLSearchParams({view:'legacy',ids:ids.join(',')}));
  return result.ids;
}

export function fetchRegistry(): Promise<RegistryResponse> {
  return requestRegistry(null, 'Could not load the shared directory.');
}

export function sendRegistryCommand<T>(command: Record<string, unknown>): Promise<T> {
  return requestRegistry<T>(null, 'Could not save directory change.', {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify(command),
  });
}

export async function fetchRegistryPermissions(): Promise<{ admin: boolean }> {
  const body = await requestRegistry<{ admin?: boolean }>(new URLSearchParams({ view: 'permissions' }), 'Could not load registry permissions.', { credentials: 'same-origin', cache: 'no-store' });
  return { admin: body.admin === true };
}

export async function fetchArchivedSchools(signal?: AbortSignal): Promise<Versioned<Campus>[]> {
  const body = await requestRegistry<{ items?: Versioned<Campus>[] }>(new URLSearchParams({ view: 'schools', status: 'archived', limit: '100' }), 'Could not load archived schools.', { credentials: 'same-origin', signal });
  return body.items ?? [];
}
