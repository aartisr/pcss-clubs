import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('submits indexable internal links from a sitemap and excludes external and noindex links', () => {
  const key = readdirSync(path.join(root, 'public')).find((file) => /^[a-f0-9]{32}\.txt$/.test(file)).slice(0, -4);
  const directory = mkdtempSync(path.join(os.tmpdir(), 'pcss-indexnow-'));
  const config = path.join(directory, 'sites.json');
  writeFileSync(config, JSON.stringify({ mock: { origin: 'https://example.test', prefix: '/', keyDirectory: 'public', sitemap: '/sitemap.xml' } }));
  try {
    const output = execFileSync(process.execPath, [
      '--import', path.join(root, 'tests/indexnow-fetch-mock.mjs'),
      path.join(root, 'scripts/submit-indexnow.mjs'), '--config', config, '--site', 'mock', '--apply',
    ], { cwd: root, encoding: 'utf8', env: { ...process.env, INDEXNOW_TEST_KEY: key } });
    assert.match(output, /2 eligible URLs; 2 skipped/);
    assert.match(output, /MOCK_POST \["https:\/\/example\.test\/","https:\/\/example\.test\/about"\]/);
    assert.doesNotMatch(output, /MOCK_POST .*private|MOCK_POST .*github/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
