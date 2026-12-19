import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubSiteStatusHandler } from '../src/server/clubSiteStatus';
import { EXTERNAL_CLUB_SITES } from '../src/data/externalClubSites';

const endpoint = 'https://pcssclubs.org/api/club-site-status?clubId=club-pcss2-robotics';
const destination = 'https://pcssii.robotics.pcssclubs.org';

test('a club website is enabled only when the approved destination serves an HTML page', async () => {
  const requests: string[] = [];
  const reachable = await clubSiteStatusHandler(new Request(endpoint), async (input, init) => {
    requests.push(String(input));
    assert.equal(init?.method, 'GET');
    assert.equal(init?.redirect, 'manual');
    return new Response('<!doctype html><title>Robotics</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  });
  assert.deepEqual(await reachable.json(), { available: true, status: 'available' });
  assert.deepEqual(requests, [destination]);

  const missing = await clubSiteStatusHandler(new Request(endpoint), async () => new Response(null, { status: 404 }));
  assert.deepEqual(await missing.json(), { available: false, status: 'unavailable' });
  const wrongContent = await clubSiteStatusHandler(new Request(endpoint), async () => Response.json({ status: 'ok' }));
  assert.deepEqual(await wrongContent.json(), { available: false, status: 'unavailable' });
  const redirected = await clubSiteStatusHandler(new Request(endpoint), async () => new Response(null, { status: 302, headers: { Location: 'https://other.example' } }));
  assert.deepEqual(await redirected.json(), { available: false, status: 'unavailable' });
  const offline = await clubSiteStatusHandler(new Request(endpoint), async () => { throw new Error('DNS failed'); });
  assert.deepEqual(await offline.json(), { available: false, status: 'unavailable' });

  const unknown = await clubSiteStatusHandler(new Request('https://pcssclubs.org/api/club-site-status?clubId=other'), async () => { throw new Error('Should not fetch'); });
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { available: false, status: 'unknown' });
});
