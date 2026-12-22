import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLayoutHandler } from '../src/server/layoutApi.ts';
import { validatePageLayout } from '../src/server/pageLayoutValidation.ts';
import type { PageLayoutStore, PageRef } from '../src/server/pageLayoutPort.ts';
import { createHttpPageLayoutClient } from '../src/data/pageLayoutClient.ts';

test('layout HTTP API reads through an injected storage adapter', async () => {
  const calls: Array<{ page: PageRef; includeDrafts: boolean }> = [];
  const stored = { root: { props: { title: 'Stored page' } }, content: [] };
  const adapter: PageLayoutStore = {
    ready: async () => true,
    read: async (page, includeDrafts) => {
      calls.push({ page, includeDrafts });
      return { data: stored, version: 7 };
    },
    save: async () => { throw new Error('Unexpected write'); },
    reset: async () => { throw new Error('Unexpected reset'); },
    publish: async () => { throw new Error('Unexpected publish'); },
  };
  const handle = createLayoutHandler(adapter);
  const response = await handle(new Request('http://localhost/api/registry-layout?kind=club&campusSlug=pcss1&clubSlug=robotics'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: stored, version: 7 });
  assert.deepEqual(calls, [{ page: { kind: 'club', campusSlug: 'pcss1', clubSlug: 'robotics' }, includeDrafts: false }]);
  const invalid = await handle(new Request('http://localhost/api/registry-layout?kind=club&campusSlug=pcss1'));
  assert.equal(invalid.status, 400);
  assert.equal(calls.length, 1);
});

test('Puck document rules are independent of the storage adapter', () => {
  const page: PageRef = { kind: 'home' };
  const document = { root: { props: {} }, content: [{ type: 'DirectoryExperience', props: { id: 'directory' } }] };
  assert.doesNotThrow(() => validatePageLayout(page, document));
  assert.throws(() => validatePageLayout(page, { ...document, content: [] }), { code: 'VALIDATION' });
});

test('the Puck client uses the same page identity and version across reads and writes', async () => {
  const requests: Array<{ url: string; method: string; body: unknown }> = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), method: init?.method || 'GET', body: init?.body ? JSON.parse(String(init.body)) : null });
    return Response.json(init?.method === 'GET' ? { data: null, version: 3 } : { version: 4 });
  }) as typeof fetch;
  const client = createHttpPageLayoutClient(fetcher);
  const page = { kind: 'club' as const, campusSlug: 'pcss1', clubSlug: 'robotics' };
  const document = { root: { props: {} }, content: [{ type: 'ClubHero', props: { id: 'hero' } }] };
  assert.equal((await client.read(page)).version, 3);
  assert.equal((await client.save(page, document, 3)).version, 4);
  assert.equal((await client.publish(page, 4)).version, 4);
  assert.deepEqual(requests, [
    { url: '/api/registry-layout?kind=club&campusSlug=pcss1&clubSlug=robotics', method: 'GET', body: null },
    { url: '/api/registry-layout?kind=club&campusSlug=pcss1&clubSlug=robotics', method: 'PUT', body: { data: document, version: 3 } },
    { url: '/api/registry-layout?kind=club&campusSlug=pcss1&clubSlug=robotics', method: 'POST', body: { version: 4 } },
  ]);
});

test('a failed draft save reports the server error and never starts public publication', async () => {
  const methods: string[] = [];
  const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    methods.push(init?.method || 'GET');
    return Response.json({ error: 'Page changed since you opened it.' }, { status: 412 });
  }) as typeof fetch;
  const client = createHttpPageLayoutClient(fetcher);
  await assert.rejects(client.save({ kind: 'credits' }, { root: { props: {} }, content: [] }, 2), /Page changed since you opened it/);
  assert.deepEqual(methods, ['PUT']);
});
