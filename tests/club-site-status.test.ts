import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubSiteStatusHandler } from '../src/server/clubSiteStatus';
import { clubSiteKey, externalClubSiteUrl } from '../src/data/externalClubSites';

const siteKey = clubSiteKey('pcss2', 'robotics');
const endpoint = `https://pcssclubs.org/api/club-site-status?siteKey=${encodeURIComponent(siteKey)}`;
const destination = 'https://pcssii.robotics.pcssclubs.org';
const stagingDestination = 'https://pcssii.robotics.staging.pcssclubs.org';

test('a club website is enabled only when the approved destination serves an HTML page', async () => {
  assert.equal(externalClubSiteUrl(siteKey, 'pcssclubs.org'), destination);
  assert.equal(externalClubSiteUrl(siteKey, 'staging.pcssclubs.org'), stagingDestination);
  assert.equal(externalClubSiteUrl(siteKey, 'pcss1.staging.pcssclubs.org'), stagingDestination);
  assert.equal(externalClubSiteUrl('pcss1/robotics', 'staging.pcssclubs.org'), undefined);
  const additionalSites = { 'pcss1/science': { url: 'https://science.example.org' } };
  assert.equal(externalClubSiteUrl(clubSiteKey('PCSS1', 'SCIENCE'), 'staging.pcssclubs.org', additionalSites), 'https://science.example.org');
  const additionalClub = await clubSiteStatusHandler(
    new Request('https://staging.pcssclubs.org/api/club-site-status?siteKey=pcss1%2Fscience'),
    async (input) => {
      assert.equal(String(input), 'https://science.example.org');
      return new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } });
    },
    additionalSites,
  );
  assert.equal((await additionalClub.json()).status, 'available');
  const requests: string[] = [];
  const reachable = await clubSiteStatusHandler(new Request(endpoint), async (input, init) => {
    requests.push(String(input));
    assert.equal(init?.method, 'GET');
    assert.equal(init?.redirect, 'manual');
    return new Response('<!doctype html><title>Robotics</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  });
  assert.deepEqual(await reachable.json(), { available: true, status: 'available' });
  assert.deepEqual(requests, [destination]);

  const stagingRequests: string[] = [];
  const staging = await clubSiteStatusHandler(new Request(endpoint.replace('https://pcssclubs.org', 'https://staging.pcssclubs.org')), async (input) => {
    stagingRequests.push(String(input));
    return new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } });
  });
  assert.deepEqual(await staging.json(), { available: true, status: 'available' });
  assert.deepEqual(stagingRequests, [stagingDestination]);

  const missing = await clubSiteStatusHandler(new Request(endpoint), async () => new Response(null, { status: 404 }));
  assert.deepEqual(await missing.json(), { available: false, status: 'unavailable' });
  const wrongContent = await clubSiteStatusHandler(new Request(endpoint), async () => Response.json({ status: 'ok' }));
  assert.deepEqual(await wrongContent.json(), { available: false, status: 'unavailable' });
  const redirected = await clubSiteStatusHandler(new Request(endpoint), async () => new Response(null, { status: 302, headers: { Location: 'https://other.example' } }));
  assert.deepEqual(await redirected.json(), { available: false, status: 'unavailable' });
  const offline = await clubSiteStatusHandler(new Request(endpoint), async () => { throw new Error('DNS failed'); });
  assert.deepEqual(await offline.json(), { available: false, status: 'unavailable' });

  const unknown = await clubSiteStatusHandler(new Request('https://pcssclubs.org/api/club-site-status?siteKey=other'), async () => { throw new Error('Should not fetch'); });
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { available: false, status: 'unknown' });
});
