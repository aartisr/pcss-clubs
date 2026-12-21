/** The editor and HTTP API depend on this contract, not on a database driver. */
export type PageRef =
  | { kind: 'home' | 'credits'; campusSlug?: never; clubSlug?: never }
  | { kind: 'campus'; campusSlug: string; clubSlug?: never }
  | { kind: 'club'; campusSlug: string; clubSlug: string };

export type LayoutVersion = number | null;
export type StoredLayout = { data: unknown; version: LayoutVersion };

export interface PageLayoutStore {
  ready(): Promise<boolean>;
  read(page: PageRef, includeDrafts: boolean): Promise<StoredLayout>;
  save(page: PageRef, data: unknown, expectedVersion: LayoutVersion, actor: string): Promise<{ data: unknown; version: number }>;
  reset(page: PageRef, expectedVersion: LayoutVersion, actor: string): Promise<StoredLayout>;
  publish(page: PageRef, expectedVersion: LayoutVersion, actor: string): Promise<{ version: number }>;
}
