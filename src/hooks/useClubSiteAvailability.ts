import { useEffect, useState } from 'react';
import { fetchJson } from '../data/httpClient';
import { EXTERNAL_CLUB_SITES, type ClubSiteStatus } from '../data/externalClubSites';

export function useClubSiteAvailability(clubId: string | undefined): ClubSiteStatus {
  const [status, setStatus] = useState<ClubSiteStatus>('checking');
  const site = clubId ? EXTERNAL_CLUB_SITES[clubId] : undefined;

  useEffect(() => {
    if (!site || !clubId) return;
    const controller = new AbortController();
    setStatus('checking');
    fetchJson<{ status?: ClubSiteStatus }>(`/api/club-site-status?clubId=${encodeURIComponent(clubId)}`, { signal: controller.signal })
      .then(({ ok, body }) => { if (!controller.signal.aborted) setStatus(ok && body?.status === 'available' ? 'available' : 'unavailable'); })
      .catch(() => { if (!controller.signal.aborted) setStatus('unavailable'); });
    return () => controller.abort();
  }, [clubId, site]);

  return site ? status : 'unavailable';
}
