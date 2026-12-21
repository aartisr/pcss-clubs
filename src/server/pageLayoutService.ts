import { registryReady } from './registryDbCore.js';
import { readLayout, writeLayout, resetLayout, publishLayout } from './pageLayoutPostgres.js';
import type { PageLayoutStore } from './pageLayoutPort.js';

/** PostgreSQL is one adapter. Pass another PageLayoutStore to use a different backend. */
export const postgresPageLayoutStore: PageLayoutStore = {
  ready: registryReady,
  read: readLayout,
  save: writeLayout,
  reset: resetLayout,
  publish: publishLayout,
};

export function createPageLayoutService(store: PageLayoutStore = postgresPageLayoutStore): PageLayoutStore {
  return store;
}
