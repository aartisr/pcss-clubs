export interface ExternalClubSite { url: string; stagingUrl?: string }
export type ClubSiteStatus = 'checking' | 'available' | 'unavailable';

/** Opt-in websites are keyed by their public campus/club route, not database IDs. */
export const EXTERNAL_CLUB_SITES: Record<string, ExternalClubSite> = {
  'pcss2/robotics': {
    url: 'https://pcssii.robotics.pcssclubs.org',
    stagingUrl: 'https://pcssii.robotics.staging.pcssclubs.org',
  },
};

export function clubSiteKey(campusSlug: string, clubSlug: string): string {
  return `${campusSlug.toLowerCase()}/${clubSlug.toLowerCase()}`;
}

export function externalClubSiteUrl(
  siteKey: string | undefined,
  hostname: string | undefined,
  sites: Record<string, ExternalClubSite> = EXTERNAL_CLUB_SITES,
): string | undefined {
  const site = siteKey ? sites[siteKey] : undefined;
  if (!site) return undefined;
  const host = hostname?.toLowerCase();
  return site.stagingUrl && (host === 'staging.pcssclubs.org' || host?.endsWith('.staging.pcssclubs.org'))
    ? site.stagingUrl
    : site.url;
}
