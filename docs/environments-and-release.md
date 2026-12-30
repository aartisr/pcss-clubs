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

The [database guide](registry-backend-implementation.md) covers migrations, Neon URLs, and publication behavior. [Architecture](architecture.md) records component boundaries and local performance measurements.
