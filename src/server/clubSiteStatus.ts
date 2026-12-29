import { jsonResponse } from './http.js';
import { EXTERNAL_CLUB_SITES, externalClubSiteUrl, type ExternalClubSite } from '../data/externalClubSites.js';

type SiteFetch = typeof fetch;

export async function clubSiteStatusHandler(
  request: Request,
  fetchSite: SiteFetch = fetch,
  sites: Record<string, ExternalClubSite> = EXTERNAL_CLUB_SITES,
): Promise<Response> {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });

  const requestUrl = new URL(request.url);
  const siteKey = requestUrl.searchParams.get('siteKey') || '';
  if (!Object.hasOwn(sites, siteKey)) return jsonResponse({ available: false, status: 'unknown' }, 404);
  const siteUrl = externalClubSiteUrl(siteKey, requestUrl.hostname, sites)!;
  let available = false;
  try {
    const response = await fetchSite(siteUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'text/html' },
    });
    available = response.ok && response.headers.get('content-type')?.toLowerCase().includes('text/html') === true;
  } catch {
    // DNS, TLS, timeout, and network failures all leave the link disabled.
  }

  return jsonResponse({ available, status: available ? 'available' : 'unavailable' }, 200, { 'Cache-Control': 'public, max-age=60' });
}
