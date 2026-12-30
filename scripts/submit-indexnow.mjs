import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const usage = 'Usage: node scripts/submit-indexnow.mjs --site <name|all> [--config scripts/indexnow-sites.json] [--apply]';
const args = process.argv.slice(2);
let site = 'all';
let configFile = 'scripts/indexnow-sites.json';
let apply = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--site' && args[i + 1]) site = args[++i];
  else if (args[i] === '--config' && args[i + 1]) configFile = args[++i];
  else if (args[i] === '--apply') apply = true;
  else throw new Error(usage);
}

const configurations = JSON.parse(await readFile(path.resolve(root, configFile), 'utf8'));
const selected = site === 'all' ? Object.entries(configurations) : [[site, configurations[site]]];
if (selected.length === 0 || selected.some(([, config]) => !config)) throw new Error(usage);

async function get(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'PioneerClubs-IndexNow/1.0' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response;
}

function xmlLocations(xml) {
  return [...xml.matchAll(/<loc\s*>\s*([^<]+?)\s*<\/loc\s*>/gi)]
    .map((match) => match[1].replaceAll('&amp;', '&'));
}

async function sitemapLocations(url, origin, prefix, visited = new Set()) {
  if (visited.has(url.href)) return [];
  if (visited.size >= 1000) throw new Error('Too many nested sitemaps');
  visited.add(url.href);
  const xml = await (await get(url)).text();
  const locations = xmlLocations(xml);
  if (!/<sitemapindex\b/i.test(xml)) return locations;
  const nested = [];
  for (const value of locations) {
    const child = new URL(value, url);
    if (child.origin !== origin.origin || !child.pathname.startsWith(prefix)) throw new Error(`Sitemap index references an unverified host or path: ${value}`);
    nested.push(...await sitemapLocations(child, origin, prefix, visited));
  }
  return nested;
}

function hasNoindex(html, header) {
  if (/\bnoindex\b/i.test(header || '')) return true;
  return [...html.matchAll(/<meta\b[^>]*>/gi)].some(([tag]) => {
    const name = tag.match(/\bname\s*=\s*["']?([^\s"'>]+)/i)?.[1];
    return /^(robots|googlebot|bingbot)$/i.test(name || '') && /\bnoindex\b/i.test(tag);
  });
}

function hasDifferentCanonical(html, pageUrl) {
  const tag = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map(([value]) => value)
    .find((value) => /\brel\s*=\s*["']?canonical\b/i.test(value));
  if (!tag) return false;
  const href = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (!href) return false;
  try { return new URL(href[1] ?? href[2], pageUrl).href !== pageUrl; }
  catch { return true; }
}

function anchorLinks(html) {
  return [...html.matchAll(/<a\b[^>]*>/gi)]
    .filter(([tag]) => !/\brel\s*=\s*["'][^"']*\bnofollow\b/i.test(tag))
    .map(([tag]) => tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i))
    .filter(Boolean)
    .map((match) => (match[1] ?? match[2]).replaceAll('&amp;', '&'));
}

async function submit(name, config) {
  const origin = new URL(config.origin);
  if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.search || origin.hash || !config.prefix?.startsWith('/') || !config.prefix.endsWith('/')) {
    throw new Error(`${name}: origin must be an HTTPS host and prefix must start and end with /`);
  }
  const files = (await readdir(path.resolve(root, config.keyDirectory)))
    .filter((file) => /^[a-f0-9]{32}\.txt$/.test(file));
  if (files.length !== 1) throw new Error(`${name}: expected one IndexNow key file in ${config.keyDirectory}/`);
  const key = files[0].slice(0, -4);
  if ((await readFile(path.resolve(root, config.keyDirectory, files[0]), 'utf8')).trim() !== key) {
    throw new Error(`${name}: key file content does not match its filename`);
  }
  const keyLocation = new URL(config.prefix + files[0], origin).href;
  let keyResponseDetails = 'no successful response';
  let verifiedKey = false;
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
  if (!verifiedKey) throw new Error(`${name}: published key ${keyLocation} does not match (${keyResponseDetails})`);

  const sitemapUrl = new URL(config.sitemap, origin);
  if (sitemapUrl.origin !== origin.origin || !sitemapUrl.pathname.startsWith(config.prefix)) {
    throw new Error(`${name}: sitemap is outside the verified host and prefix`);
  }
  const seeds = await sitemapLocations(sitemapUrl, origin, config.prefix);
  const queue = [];
  const seen = new Set();
  const seeded = new Set();
  const eligible = [];
  const skipped = [];
  function enqueue(value, base) {
    let url;
    try { url = new URL(value, base); } catch { return; }
    url.hash = '';
    if (url.protocol !== 'https:' || url.origin !== origin.origin || !url.pathname.startsWith(config.prefix) || url.search || seen.has(url.href)) return;
    seen.add(url.href);
    queue.push(url.href);
  }
  for (const seed of seeds) {
    enqueue(seed, sitemapUrl);
    try { seeded.add(new URL(seed, sitemapUrl).href); } catch { /* Invalid URLs are ignored. */ }
  }
  for (let i = 0; i < queue.length; i++) {
    if (queue.length > 100000) throw new Error(`${name}: more than 100,000 discovered URLs; narrow the sitemap or scope`);
    const url = queue[i];
    try {
      const response = await get(url);
      const html = await response.text();
      if (response.url !== url || !/\btext\/html\b/i.test(response.headers.get('content-type') || '') || hasNoindex(html, response.headers.get('x-robots-tag')) || hasDifferentCanonical(html, url)) {
        skipped.push(url);
        continue;
      }
      eligible.push(url);
      for (const link of anchorLinks(html)) enqueue(link, url);
    } catch (error) {
      if (seeded.has(url)) throw new Error(`${name}: sitemap page failed inspection: ${url}: ${error.message}`);
      skipped.push(url);
    }
  }

  console.log(`${name}: ${eligible.length} eligible URLs; ${skipped.length} skipped after inspection; ${seeds.length} sitemap entries.`);
  if (eligible.length === 0) return;
  if (!apply) {
    console.log(`${name}: dry run. Add --apply to submit.`);
    console.log(eligible.join('\n'));
    return;
  }
  for (let i = 0; i < eligible.length; i += 10000) {
    const urlList = eligible.slice(i, i + 10000);
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: origin.host, key, keyLocation, urlList }),
      signal: AbortSignal.timeout(15000),
    });
    if (![200, 202].includes(response.status)) throw new Error(`${name}: IndexNow returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
    console.log(`${name}: submitted ${urlList.length} URLs (HTTP ${response.status}).`);
  }
  console.log(eligible.join('\n'));
}

for (const [name, config] of selected) await submit(name, config);
