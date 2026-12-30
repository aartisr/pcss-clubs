# Environments and release

The repository builds a Vite site for Vercel. `main` is the intended production branch; use a fixed staging host and a separate Preview deployment for each change. These environments have not all been verified from this workspace.

## Current status

The portal is a working prototype ready for staging validation, not a school-approved production release. Public directory routes, search, saved clubs, weekly preview, Support, Puck pages, PostgreSQL-backed drafts, version checks, archive/restore, and administrator publication exist. Saved clubs remain browser-local. Club website requests can send email when configured, but there is no durable request queue. Checked-in school and club facts and media need school verification. Real deployed member/editor/denied-account login, Neon backup recovery, publication and rebuild, accessibility, email delivery, and latency still require checks on the target environment. Keep publication and public indexing disabled until those gates are satisfied.

| Environment | Data and identity | Indexing |
| --- | --- | --- |
| Local | Local PostgreSQL and local broker/client | Off |
| Preview/staging | Separate Neon branch, broker client, callback, and session secret | Off |
| Production | Production Neon branch, broker client, and secrets | On only after school approval |

## Before staging

1. Commit and review the source, migrations, tests, and docs. Run `npm ci`, `npm run build`, and PostgreSQL integration tests against a disposable migrated database.
2. In Vercel, confirm Node 22, the repo root, `npm ci --include=dev`, `npm run build`, and `dist`. Assign a fixed staging hostname so the broker callback can be registered exactly.
3. Configure [central login](central-login-setup.md) and [database mode](registry-backend-implementation.md) with separate credentials for each environment. Keep database URLs, OIDC secrets, administrator subjects, and deploy hook server-side. `VITE_` values are public.
4. Keep `REGISTRY_PUBLICATION_ENABLED` and `VITE_REGISTRY_PUBLICATION_ENABLED` false, and keep indexing disabled while records remain examples. Configure `VERCEL_DEPLOY_HOOK_URL` before enabling publication.

The Production build now fails early unless `VITE_REGISTRY_BACKEND=database`, `VITE_PUBLIC_ENV=production`, `DATABASE_URL` is a PostgreSQL URL, and the publication flags agree. If publication is enabled, it also requires administrator subject IDs and an HTTPS deploy hook. The separate sign-in preflight requires valid OIDC settings. The build applies pending registry migrations before generating pages. `DATABASE_URL_DIRECT` is preferred for that step; if provided, it must target the same database and role as `DATABASE_URL`. Review and seed approved content separately; the build does not seed or publish records.

For the initial production registry, `node --import tsx scripts/seed-production-robotics.ts` reports what it would do without writing. `npm run db:seed:production` inserts only published PCSS II — Saugus and PCSS II Robotics, with their meeting days and routes, if every application table is empty and the registry revision is zero. On a populated database it reports the existing schools and clubs and changes nothing. The Robotics advisor and student leader in the built-in record are labeled sample values; verify them before public approval. Seeding is a separate operator action, never part of a Vercel build.

## Staging acceptance

- Verify direct loads of home, campus, club, credits, editor, My space, and Support. Test narrow layouts, keyboard navigation, and the browser console.
- Test real school member, approved editor, and denied-account sign-in; sign-out and account switching; draft save, version conflict, administrator publication, and rebuild failure/retry.
- Check generated HTML, sitemap, canonical URLs, and `noindex` before enabling indexing. Confirm the approved facts, names, images, and meeting details with their school owner.
- Run a backup and restore rehearsal, measure browser and Neon latency, and confirm the request email reaches the monitored inbox if that feature is enabled.

## Production release and recovery

Promote the reviewed commit through a protected `main` pull request with passing CI and school content approval. Run the same route and account checks on the production host. Record the deployment, approver, and observed results. If a release fails, roll back the Vercel deployment and handle database recovery separately; a site rollback does not undo database writes. Keep publication and indexing closed until all relevant checks pass.

## Search and AI discovery after approval

The project guide on GitHub Pages and the public wiki link to `pcssclubs.org` and credit [Aarti S Ravikumar](https://ai-aarti.com/) as project creator. The portal emits route-specific titles, descriptions, canonical URLs, visible creator credit, structured data, `robots.txt`, and a sitemap. It keeps sample club pages `noindex` and out of the sitemap until the school approves their facts and the production publication gates are enabled. Do not switch `PUBLIC_CONTENT_VERIFIED` on merely to increase search exposure.

After approved content is deployed, check the **actual production response** for a representative directory, campus, club, and credits URL: successful status, visible content without requiring sign-in, one intended canonical URL, correct author/creator attribution, no `noindex`, and sitemap inclusion. Verify the staging equivalents remain excluded. Submit `https://pcssclubs.org/sitemap.xml` to Google Search Console and Bing Webmaster Tools after proving domain ownership. Submit the separate project-guide sitemap at `https://aartisr.github.io/pcss-clubs/sitemap.xml` under its own property if that property can be verified. GitHub controls wiki crawling and page metadata; the tracked wiki pages contain visible attribution and backlinks. A `robots.txt` placed under `/pcss-clubs/` on the shared `github.io` host would not be a host-root robots policy.

Monitor indexing, crawl errors, and search queries in the webmaster tools. A sitemap and structured data help discovery but do not guarantee indexing, ranking, an author byline in results, or citation by every AI system. Clear, accurate public content and real links from relevant school or club pages matter more than adding speculative search markup. The optional `llms.txt` summaries are navigation aids; Google does not require them for its AI search features.

IndexNow submissions are separate from Google Search Console. The GitHub Pages deployment verifies its public key file and automatically submits the guide URL after each Pages release. For both configured hosts, run `node scripts/submit-indexnow.mjs` to preview, then `node scripts/submit-indexnow.mjs --apply` to submit, or select `all` in the **Submit published URLs to IndexNow** GitHub workflow. Use `--site main` or `--site pages` for one host. Add future verified hosts to [`scripts/indexnow-sites.json`](../scripts/indexnow-sites.json) with an HTTPS origin, path prefix, sitemap, and directory containing that host's published IndexNow key file. `--config` can select another configuration file. The script reads live sitemaps (including sitemap indexes), follows internal links from indexable pages, verifies each host's public key, and excludes redirects, non-HTML pages, pages with a different canonical URL, and `noindex` pages. It submits at most 10,000 URLs per request. The key files in `pages/` and `public/` are public host-verification files, not application secrets. The GitHub wiki and repository URLs belong to `github.com`; this project cannot submit those URLs using its own IndexNow keys.

The [database guide](registry-backend-implementation.md) covers migrations, Neon URLs, and publication behavior. [Architecture](architecture.md) records component boundaries and local performance measurements.
