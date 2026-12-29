import { useEffect, useState } from 'react';
import { fetchJson } from '../data/httpClient';
import { externalClubSiteUrl, type ClubSiteStatus } from '../data/externalClubSites';

export function useClubSiteAvailability(siteKey: string | undefined): ClubSiteStatus {
  const [status, setStatus] = useState<ClubSiteStatus>('checking');
  const siteUrl = externalClubSiteUrl(siteKey, typeof window === 'undefined' ? undefined : window.location.hostname);

  useEffect(() => {
    if (!siteUrl || !siteKey) return;
    const controller = new AbortController();
    setStatus('checking');
    fetchJson<{ status?: ClubSiteStatus }>(`/api/club-site-status?siteKey=${encodeURIComponent(siteKey)}`, { signal: controller.signal })
      .then(({ ok, body }) => { if (!controller.signal.aborted) setStatus(ok && body?.status === 'available' ? 'available' : 'unavailable'); })
      .catch(() => { if (!controller.signal.aborted) setStatus('unavailable'); });
    return () => controller.abort();
  }, [siteKey, siteUrl]);

  return siteUrl ? status : 'unavailable';
}
