import type { Campus, Club } from './registry';

export const DATABASE_REGISTRY = Boolean(import.meta.env && import.meta.env.VITE_REGISTRY_BACKEND === 'database');
export type Versioned<T> = T & { version: number; status: 'draft' | 'published' | 'archived' };
export type RegistryResponse = { campuses: Versioned<Campus>[]; clubs: Versioned<Club>[]; revision: number };
export type RegistryBootstrap = { campuses: Versioned<Campus>[]; categories: string[]; revision: number };
export type ClubPage = { items: Versioned<Club>[]; nextCursor: string | null };

async function readRegistry<T>(params: URLSearchParams, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/registry?${params}`, { signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load the directory.');
  return body as T;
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

export async function fetchRegistry(): Promise<RegistryResponse> {
  const response = await fetch('/api/registry');
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load the shared directory.');
  return body as RegistryResponse;
}
export async function sendRegistryCommand<T>(command: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/registry', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type':'application/json', 'Idempotency-Key':crypto.randomUUID() }, body: JSON.stringify(command) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not save directory change.');
  return body as T;
}

export async function fetchRegistryPermissions(): Promise<{ admin: boolean }> {
  const response = await fetch('/api/registry?view=permissions', { credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load registry permissions.');
  return { admin: body.admin === true };
}
