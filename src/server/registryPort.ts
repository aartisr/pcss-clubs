import type { Campus, Club } from '../data/registry.js';
import type { RegistryCommand } from './registryDb.js';

export interface RegistryStore {
  ready():Promise<boolean>;
  snapshot(includeDrafts:boolean):Promise<{campuses:Campus[];clubs:Club[];revision:number}>;
  query(options:URLSearchParams,includeDrafts:boolean,admin:boolean):Promise<unknown>;
  command(command:RegistryCommand,actor:string,admin:boolean,idempotencyKey?:string):Promise<unknown>;
  importSnapshot(raw:string,dryRun:boolean,expectedRevision:number|undefined,actor:string):Promise<unknown>;
}
