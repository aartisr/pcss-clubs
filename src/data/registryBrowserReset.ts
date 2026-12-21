import { browserStorage, CAMPUSES_KEY, CLUBS_KEY } from './registryBrowserStorage';

export function clearBrowserRegistry(storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(CAMPUSES_KEY);
    storage.removeItem(CLUBS_KEY);
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key && (key.startsWith('pcss_puck_layout_v1_') || key.startsWith('pcss_page_layout_v1_'))) storage.removeItem(key);
    }
  } catch { /* Storage is optional. */ }
}
