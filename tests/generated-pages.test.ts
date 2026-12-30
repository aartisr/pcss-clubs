import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { parseSiteReviewMode, siteReviewCopy } from '../src/data/siteReview';
import { createDefaultPageData } from '../src/puck/pageModel';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const manifest = JSON.parse(fs.readFileSync(path.join(dist,'registry-build-manifest.json'),'utf8')) as {schoolSlugs:string[];clubPaths:string[];indexable:boolean;databaseMode:boolean};
const reviewCopy = siteReviewCopy(parseSiteReviewMode(loadEnv('production', path.resolve(dist, '..'), 'VITE_').VITE_SITE_REVIEW_STATUS));
const paths = [
  'index.html', 'credits/index.html', 'privacy/index.html', 'terms/index.html', 'support/index.html',
  ...manifest.schoolSlugs.map((slug) => `campus/${slug}/index.html`),
  ...manifest.clubPaths,
];

describe('generated public pages', () => {
  it('keeps an intentional loading shell until the page is ready, with a recovery path', () => {
    for (const filename of paths) {
      const html = fs.readFileSync(path.join(dist, filename), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      assert.match(head, /\.js-loading #root \{ display: none; \}/, filename);
      assert.match(head, /document\.documentElement\.classList\.add\('js-loading'\)/, filename);
      assert.match(head, /document\.documentElement\.classList\.add\('js-loading-error'\)/, filename);
      assert.match(head, /\.js-loading #app-loading \.boot-retry \{ display: none;/, filename);
      assert.match(head, /\.js-loading\.js-loading-error #app-loading \.boot-retry \{ display: inline-flex; \}/, filename);
      assert.match(head, /id="app-fonts"[^>]*rel="stylesheet" media="print"/, filename);
      assert.match(head, /this\.media = 'all'/, filename);
      assert.match(head, /<link rel="stylesheet" crossorigin href="\/assets\/main-[^"]+\.css">/, filename);
      assert.ok(html.indexOf('id="app-loading"') < html.indexOf('id="root"'), filename);
      assert.match(html, /id="app-loading"/, filename);
      assert.match(html, /class="boot-card" role="status" aria-live="polite"/, filename);
      assert.match(html, /Opening your clubs/, filename);
      assert.match(head, /title\.textContent = 'This is taking longer than expected'/, filename);
      assert.match(html, /href="">Reload page<\/a>/, filename);
    }
    const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    const credits = fs.readFileSync(path.join(dist, 'credits/index.html'), 'utf8');
    assert.equal(home.match(/<style>[\s\S]*?<\/style>/)?.[0], credits.match(/<style>[\s\S]*?<\/style>/)?.[0]);
    assert.equal(home.match(/<link id="app-fonts"[^>]+>/)?.[0], credits.match(/<link id="app-fonts"[^>]+>/)?.[0]);
    assert.equal(home.match(/<div id="app-loading"[\s\S]*?<div id="root"/)?.[0], credits.match(/<div id="app-loading"[\s\S]*?<div id="root"/)?.[0]);
  });

  it('shows the configured review stage in every public HTML page before JavaScript runs', () => {
    for (const filename of paths) {
      const html = fs.readFileSync(path.join(dist, filename), 'utf8');
      if (!reviewCopy) {
        assert.doesNotMatch(html, /aria-label="Project status"/, filename);
      } else {
        assert.match(html, /aria-label="Project status"/, filename);
        for (const label of reviewCopy.labels) assert.ok(html.includes(label), `${filename}: ${label}`);
      }
    }
  });

  it('builds route-specific HTML and parseable structured data for every Puck page', () => {
    assert.equal(paths.length, 5 + manifest.schoolSlugs.length + manifest.clubPaths.length);
    for (const filename of paths) {
      const html = fs.readFileSync(path.join(dist, filename), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      assert.match(html, /<main>/, filename);
      assert.match(html, /<h1>/, filename);
      assert.match(html, /<link rel="canonical" href="https:\/\/pcssclubs\.org\//, filename);
      const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(jsonLd, filename);
      const structuredData = JSON.parse(jsonLd[1]);
      assert.ok(structuredData['@type'], filename);
      assert.deepEqual(structuredData.creator, { '@type': 'Person', name: 'Aarti S Ravikumar', url: 'https://ai-aarti.com/' }, filename);
      assert.match(head, /<meta name="author" content="Aarti S Ravikumar" \/>/, filename);
      assert.match(head, /<link rel="author" href="https:\/\/ai-aarti\.com\/" \/>/, filename);
      assert.match(html, /Created by <a href="https:\/\/ai-aarti\.com\/">Aarti S Ravikumar<\/a>/, filename);
      if (manifest.databaseMode && !manifest.indexable) assert.match(head, /<meta name="robots" content="noindex, follow" data-build-gate="true" \/>/, filename);
      if (['credits/index.html', 'privacy/index.html', 'terms/index.html'].includes(filename) && !manifest.databaseMode) assert.doesNotMatch(html, /noindex, follow/);
      else assert.equal(html.includes('noindex, follow'), !manifest.indexable, filename);
    }
  });

  it('uses Puck defaults as the source for public page text', () => {
    const credits = fs.readFileSync(path.join(dist, 'credits/index.html'), 'utf8');
    const puckCredits = createDefaultPageData({ kind: 'credits' }).content[0].props;
    assert.ok(credits.includes(puckCredits.title));
    assert.ok(credits.includes('Aarti S Ravikumar'));
    if (manifest.indexable) {
      const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
      assert.ok(home.includes(createDefaultPageData({ kind: 'home' }).content[0].props.title));
    }
  });

  it('publishes the student-run policy pages with their key disclosures', () => {
    const privacy = fs.readFileSync(path.join(dist, 'privacy/index.html'), 'utf8');
    const terms = fs.readFileSync(path.join(dist, 'terms/index.html'), 'utf8');
    assert.match(privacy, /student-created club directory operated by the <a href="\/credits#student-web-admin">Student Web Admin<\/a>/);
    const credits = fs.readFileSync(path.join(dist, 'credits/index.html'), 'utf8');
    assert.match(credits, /<li id="student-web-admin"><h4><a href="https:\/\/ai-aarti\.com\/">Aarti S Ravikumar<\/a>/);
    assert.match(privacy, /encrypted, HttpOnly session cookie/);
    assert.match(privacy, /saved-club choices/);
    assert.match(terms, /PCSS is not responsible for independently authored club information/);
    assert.match(terms, /Nothing in these terms removes any duty or right/);
  });

  it('publishes useful support answers without presenting the request as already sent', () => {
    const support = fs.readFileSync(path.join(dist, 'support/index.html'), 'utf8');
    assert.match(support, /Support Center/);
    assert.match(support, /Does saving a club mean I joined it/);
    assert.match(support, /No email app is needed/);
    assert.equal(support.includes('noindex, follow'), !manifest.indexable);
  });

  it('keeps unapproved sample clubs out of the sitemap', () => {
    const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    assert.equal(urls.length, manifest.indexable ? paths.length : manifest.databaseMode ? 0 : 3);
    if (!manifest.databaseMode || manifest.indexable) {
      assert.ok(urls.includes('https://pcssclubs.org/credits'));
      assert.ok(urls.includes('https://pcssclubs.org/privacy'));
      assert.ok(urls.includes('https://pcssclubs.org/terms'));
    }
    const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
    assert.ok(robots.includes('Sitemap: https://pcssclubs.org/sitemap.xml'));
    const aiSummary = fs.readFileSync(path.join(dist, 'llms.txt'), 'utf8');
    assert.ok(aiSummary.includes('Aarti S Ravikumar: https://ai-aarti.com/'));
    assert.ok(aiSummary.includes(manifest.indexable ? 'production publication gate' : 'unapproved for public search indexing'));
  });

  it('publishes an attributable, self-canonical GitHub Pages guide and sitemap', () => {
    const pagesRoot = path.resolve(dist, '../pages');
    const html = fs.readFileSync(path.join(pagesRoot, 'index.html'), 'utf8');
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '{}');
    assert.match(html, /<link rel="canonical" href="https:\/\/aartisr\.github\.io\/pcss-clubs\/" \/>/);
    assert.match(html, /Created by <a href="https:\/\/ai-aarti\.com\/" rel="author">Aarti S Ravikumar<\/a>/);
    assert.ok(data['@graph']?.some((item: { '@type': string; url?: string }) => item['@type'] === 'Person' && item.url === 'https://ai-aarti.com/'));
    const sitemap = fs.readFileSync(path.join(pagesRoot, 'sitemap.xml'), 'utf8');
    assert.match(sitemap, /<loc>https:\/\/aartisr\.github\.io\/pcss-clubs\/<\/loc>/);
  });
});
