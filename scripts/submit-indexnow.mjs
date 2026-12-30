import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configurations = {
  pages: {
    host: 'aartisr.github.io',
    prefix: '/pcss-clubs/',
    keyDirectory: 'pages',
    sitemap: 'https://aartisr.github.io/pcss-clubs/sitemap.xml',
  },
  main: {
    host: 'pcssclubs.org',
    prefix: '/',
    keyDirectory: 'public',
    sitemap: 'https://pcssclubs.org/sitemap.xml',
  },
};

const site = process.argv[process.argv.indexOf('--site') + 1];
const config = configurations[site];
const apply = process.argv.includes('--apply');
if (!config || process.argv.some((arg) => arg.startsWith('--') && !['--site', '--apply'].includes(arg))) {
  throw new Error('Usage: node scripts/submit-indexnow.mjs --site pages|main [--apply]');
}

const directory = path.join(root, config.keyDirectory);
const files = (await readdir(directory)).filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
if (files.length !== 1) throw new Error(`Expected one IndexNow key file in ${config.keyDirectory}/`);
const key = files[0].slice(0, -4);
if ((await readFile(path.join(directory, files[0]), 'utf8')).trim() !== key) throw new Error('IndexNow key file content does not match its filename.');

const origin = `https://${config.host}`;
const keyLocation = `${origin}${config.prefix}${files[0]}`;

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'PioneerClubs-IndexNow/1.0' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response;
}

// Pages may be visible from the deployment action before the edge cache has the new key.
let verifiedKey = false;
let keyResponseDetails = 'no successful response';
for (let attempt = 0; attempt < 5; attempt++) {
  try {
    const response = await get(keyLocation);
    const body = await response.text();
    verifiedKey = body.trim() === key;
    keyResponseDetails = `HTTP ${response.status}, content-type ${response.headers.get('content-type') || 'missing'}, ${body.length} characters`;
    if (verifiedKey) break;
  } catch (error) {
    keyResponseDetails = error.message;
  }
  if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 3000));
}
if (!verifiedKey) throw new Error(`Published IndexNow key at ${keyLocation} does not match the local key (${keyResponseDetails}).`);

const sitemap = await (await get(config.sitemap)).text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replaceAll('&amp;', '&'));
if (urls.length === 0) {
  console.log(`${site}: sitemap has no approved public URLs; nothing submitted.`);
  process.exit(0);
}
if (urls.length > 10000) throw new Error('IndexNow allows at most 10,000 URLs in one submission.');
for (const value of urls) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.hostname !== config.host || !url.pathname.startsWith(config.prefix) || url.search || url.hash) {
    throw new Error(`Sitemap URL is outside the verified IndexNow scope: ${value}`);
  }
  const response = await get(value);
  const robotsHeader = response.headers.get('x-robots-tag') || '';
  const html = await response.text();
  if (/noindex/i.test(robotsHeader) || /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
    throw new Error(`Sitemap URL is marked noindex: ${value}`);
  }
}

if (!apply) {
  console.log(`${site}: verified key and ${urls.length} public URLs. Dry run only.`);
  console.log(urls.join('\n'));
  process.exit(0);
}

const payload = { host: config.host, key, keyLocation, urlList: urls };
const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
  signal: AbortSignal.timeout(15000),
});
if (![200, 202].includes(response.status)) throw new Error(`IndexNow rejected ${site} submission with HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
console.log(`${site}: submitted ${urls.length} URLs to IndexNow (HTTP ${response.status}).`);
console.log(urls.join('\n'));
