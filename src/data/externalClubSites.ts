// Set published to true only after the destination, DNS, TLS, and health endpoint are verified.
export interface ExternalClubSite { url: string; healthApp: string; published: boolean }
export type ClubSiteStatus = 'unpublished' | 'checking' | 'available' | 'unavailable';

export const EXTERNAL_CLUB_SITES: Record<string, ExternalClubSite> = {
  'club-pcss2-robotics': {
    url: 'https://pcssii.robotics.pcssclubs.org',
    healthApp: 'PCSS II Robotics (FTC #23548)',
    published: false,
  },
};
