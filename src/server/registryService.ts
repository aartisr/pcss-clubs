import type { RegistryStore } from './registryPort.js';
import { registryReady,registrySnapshot,registryQuery,registryCommand,registryImport } from './registryDb.js';

export const postgresRegistryStore:RegistryStore={
  ready:registryReady,
  snapshot:registrySnapshot,
  query:registryQuery,
  command:registryCommand,
  importSnapshot:registryImport,
};

// HTTP handlers receive this port. A second adapter can be supplied without changing routes.
export function createRegistryService(store:RegistryStore=postgresRegistryStore):RegistryStore { return store; }
