import { EXTERNAL_CLUB_SITES, type ExternalClubSite } from '../data/externalClubSites.js';

type SiteFetch = typeof fetch;

export async function clubSiteStatusHandler(
  request: Request,
  fetchSite: SiteFetch = fetch,
  sites: Record<string, ExternalClubSite> = EXTERNAL_CLUB_SITES,
): Promise<Response> {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });

  const clubId = new URL(request.url).searchParams.get('clubId') || '';
  if (!Object.hasOwn(sites, clubId)) return Response.json({ available: false, status: 'unknown' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const site = sites[clubId];
  if (!site.published) return Response.json({ available: false, status: 'unpublished' }, { headers: { 'Cache-Control': 'public, max-age=60' } });

  let available = false;
  try {
    const response = await fetchSite(`${site.url}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const health = await response.json() as { status?: string; app?: string };
      available = health.status === 'ok' && health.app === site.healthApp;
    }
  } catch {
    // DNS, TLS, timeout, and network failures all leave the link disabled.
  }

  return Response.json({ available, status: available ? 'available' : 'unavailable' }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
