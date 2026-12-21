import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearBrowserRegistry } from '../src/data/registryBrowserReset.ts';

test('resetting the local registry preserves account choices and theme', () => {
  const values = new Map([
    ['pcss_registry_campuses_v1', 'schools'],
    ['pcss_registry_clubs_v1', 'clubs'],
    ['pcss_puck_layout_v1_pcss1_robotics', 'layout'],
    ['pcss_page_layout_v1_home', 'layout'],
    ['pcss_saved_clubs_v1', 'saved clubs'],
    ['pcss_theme_mode_v2', 'dark'],
  ]);
  const storage = {
    get length() { return values.size; },
    key(index: number) { return [...values.keys()][index] ?? null; },
    removeItem(key: string) { values.delete(key); },
  };
  clearBrowserRegistry(storage);
  assert.deepEqual([...values.keys()], ['pcss_saved_clubs_v1', 'pcss_theme_mode_v2']);
});
