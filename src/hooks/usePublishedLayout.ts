import { useEffect, useState } from 'react';
import type { Data } from '@measured/puck';
import { DATABASE_REGISTRY } from '../data/registryApi';
import { readPageLayout } from '../data/pageLayoutRead';
import { pageKey, type PageReference } from '../puck/pageModel';

/** Public pages read only the published layout; edit operations stay in the editor bundle. */
export function usePublishedLayout(page: PageReference | null, fallback: Data | null) {
  const key = page ? pageKey(page) : '';
  const [result, setResult] = useState<{key: string; data: Data | null; error: string} | null>(null);
  useEffect(() => {
    setResult(null);
    if (!DATABASE_REGISTRY || !page) return;
    const controller = new AbortController();
    readPageLayout(page, controller.signal)
      .then(({data}) => { if (!controller.signal.aborted) setResult({key, data, error: ''}); })
      .catch((cause) => { if (!controller.signal.aborted) setResult({key, data: null, error: cause instanceof Error ? cause.message : 'Could not load page layout.'}); });
    return () => controller.abort();
  }, [key]);
  return {data: result?.key === key ? result.data ?? fallback : fallback, error: result?.key === key ? result.error : ''};
}
