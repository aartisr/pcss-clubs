import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubSiteStatusHandler } from '../src/server/clubSiteStatus';
import { EXTERNAL_CLUB_SITES } from '../src/data/externalClubSites';

const endpoint = 'https://pcssclubs.org/api/club-site-status?clubId=club-pcss2-robotics';
const destination = 'https://pcssii.robotics.pcssclubs.org/api/health';
const publishedSites = {
  ...EXTERNAL_CLUB_SITES,
  'club-pcss2-robotics': { ...EXTERNAL_CLUB_SITES['club-pcss2-robotics'], published: true },
};

test('an unpublished club website cannot be enabled by an accidental live deployment', async () => {
  const response = await clubSiteStatusHandler(new Request(endpoint), async () => { throw new Error('Unpublished site should not be probed'); });
  assert.deepEqual(await response.json(), { available: false, status: 'unpublished' });
});

test('a published club website is enabled only when the approved destination responds', async () => {
  const requests: string[] = [];
  const reachable = await clubSiteStatusHandler(new Request(endpoint), async (input, init) => {
    requests.push(String(input));
    assert.equal(init?.method, 'GET');
    return Response.json({ status: 'ok', app: 'PCSS II Robotics (FTC #23548)' });
  }, publishedSites);
  assert.deepEqual(await reachable.json(), { available: true, status: 'available' });
  assert.deepEqual(requests, [destination]);

  const missing = await clubSiteStatusHandler(new Request(endpoint), async () => new Response(null, { status: 404 }), publishedSites);
  assert.deepEqual(await missing.json(), { available: false, status: 'unavailable' });
  const wrongApp = await clubSiteStatusHandler(new Request(endpoint), async () => Response.json({ status: 'ok', app: 'Other site' }), publishedSites);
  assert.deepEqual(await wrongApp.json(), { available: false, status: 'unavailable' });
  const offline = await clubSiteStatusHandler(new Request(endpoint), async () => { throw new Error('DNS failed'); }, publishedSites);
  assert.deepEqual(await offline.json(), { available: false, status: 'unavailable' });

  const unknown = await clubSiteStatusHandler(new Request('https://pcssclubs.org/api/club-site-status?clubId=other'), async () => { throw new Error('Should not fetch'); });
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { available: false, status: 'unknown' });
});
