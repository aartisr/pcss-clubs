export interface ExternalClubSite { url: string }
export type ClubSiteStatus = 'checking' | 'available' | 'unavailable';

export const EXTERNAL_CLUB_SITES: Record<string, ExternalClubSite> = {
  'club-pcss2-robotics': {
    url: 'https://pcssii.robotics.pcssclubs.org',
  },
};
