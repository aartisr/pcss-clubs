const key = process.env.INDEXNOW_TEST_KEY;
const pages = new Map([
  ['/sitemap.xml', ['application/xml', '<urlset><url><loc>https://example.test/</loc></url></urlset>']],
  ['/', ['text/html', '<a href="/about">About</a><a href="/private">Private</a><a href="/duplicate">Duplicate</a><a href="https://github.com/example">Source</a><a href="/about#team">Team</a>']],
  ['/about', ['text/html', '<h1>About</h1>']],
  ['/private', ['text/html', '<meta name="robots" content="noindex"><h1>Private</h1>']],
  ['/duplicate', ['text/html', '<link rel="canonical" href="https://example.test/"><h1>Duplicate</h1>']],
  [`/${key}.txt`, ['text/plain', key]],
]);

globalThis.fetch = async (value, options = {}) => {
  const url = new URL(value);
  if (url.hostname === 'api.indexnow.org') {
    const payload = JSON.parse(options.body);
    console.log(`MOCK_POST ${JSON.stringify(payload.urlList)}`);
    return { status: 202, ok: true, text: async () => '' };
  }
  const page = pages.get(url.pathname);
  return {
    url: url.href,
    status: page ? 200 : 404,
    ok: Boolean(page),
    headers: { get: (name) => name.toLowerCase() === 'content-type' ? page?.[0] : null },
    text: async () => page?.[1] ?? '',
  };
};
