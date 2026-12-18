import { useEffect, useState } from 'react';
import { EXTERNAL_CLUB_SITES, type ClubSiteStatus } from '../data/externalClubSites';

export function useClubSiteAvailability(clubId: string | undefined): ClubSiteStatus {
  const [status, setStatus] = useState<ClubSiteStatus>('checking');
  const site = clubId ? EXTERNAL_CLUB_SITES[clubId] : undefined;

  useEffect(() => {
    if (!site?.published || !clubId) return;
    const controller = new AbortController();
    setStatus('checking');
    fetch(`/api/club-site-status?clubId=${encodeURIComponent(clubId)}`, { signal: controller.signal })
      .then(async (response) => response.ok ? await response.json() as { status?: ClubSiteStatus } : null)
      .then((result) => { if (!controller.signal.aborted) setStatus(result?.status === 'available' ? 'available' : 'unavailable'); })
      .catch(() => { if (!controller.signal.aborted) setStatus('unavailable'); });
    return () => controller.abort();
  }, [clubId, site]);

  return site?.published ? status : 'unpublished';
}
