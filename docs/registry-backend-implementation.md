# Shared registry backend: setup and operations

## Puck page persistence

Puck layout storage has its own `PageLayoutStore` contract in `src/server/pageLayoutPort.ts`. The editor calls `/api/registry-layout`; `src/server/layoutApi.ts` validates page references, authentication, request origin, version, and document shape, then delegates to the store. `createLayoutHandler(store)` accepts another adapter without changing HTTP routes or the editor. The current PostgreSQL adapter is wired in `src/server/pageLayoutService.ts`, with SQL in `src/server/pageLayoutPostgres.ts`, and uses `page_layouts` in the same database as schools and clubs. A replacement adapter must implement `ready`, `read`, `save`, `reset`, and `publish`, preserving optimistic version checks and draft/public separation. Document validation is shared in `src/server/pageLayoutValidation.ts`.

The Puck editor's **Save draft** button saves a shared draft and waits for the request before showing a result. Public visitors read the last published layout; if none exists, the page uses its generated default. **Publish to site** remains visible beside **Save draft** and states why it is disabled if the publication gate or administrator permission is missing. When enabled, it confirms the page name, saves the current edits, then copies the draft to the public version. Reset clears the draft and leaves the last published version intact. In local database mode, page changes are stored in PostgreSQL; browser layout storage is used only in the legacy browser mode or for explicit migration of older edits.

The repository now contains a PostgreSQL adapter, schema migrations, authenticated registry and page layout APIs, an editor integration, draft publication controls, a versioned import path, and build-time generation of public pages from published database records. `VITE_REGISTRY_BACKEND=database` selects it. It is not enabled by default and no Neon production database was created by this code change.

## Local setup

1. Start PostgreSQL and create a database, for example `createdb pcss_clubs`.
2. Set `DATABASE_URL_DIRECT=postgresql://<user>:<password>@127.0.0.1:5432/pcss_clubs` for migration commands. Run `npm run db:migrate`. The migration runner records versions in `schema_migrations` and is safe to rerun.
3. Run `npm run db:seed` with the same direct URL to add checked-in sample schools and clubs as **drafts**. Rerunning it preserves edited records. `legacy_registry_ids` retains the mapping from browser IDs to database UUIDs.
4. Put `VITE_REGISTRY_BACKEND=database` and `DATABASE_URL=postgresql://<user>:<password>@127.0.0.1:5432/pcss_clubs` in an untracked `.env.local`, along with the existing OIDC settings. Set `OIDC_REGISTRY_ADMIN_SUBJECTS` to the approved broker subject IDs for publishing, archiving published clubs or schools, restoring schools, and importing. Run `npm run dev`.
5. Keep both `REGISTRY_PUBLICATION_ENABLED=false` and `VITE_REGISTRY_PUBLICATION_ENABLED=false` until school approval and verified content are ready. To find your broker subject ID, sign in as an approved editor and open `/api/registry?view=permissions` on the same site; the `subject` field is visible only to that editor, and the response is not cached. To enable **Publish to site**, set both flags to `true`, set `OIDC_REGISTRY_ADMIN_SUBJECTS` to that subject ID, configure the Vercel deploy hook in production, and restart or redeploy. The button is beside **Save draft** above the editor preview; its disabled state explains which gate is missing. Use `npm run test:db` with `TEST_DATABASE_URL` pointed at a disposable migrated database for database integration tests.

The browser only receives the `VITE_` mode and publication flags. Database URLs, OIDC secrets, admin subjects, and the deploy hook are server-side variables. In database mode, a failed DB read shows an error instead of silently falling back to browser records.

## Neon and release setup

- Create isolated Neon development/staging and production data environments. Run the same checked-in migrations with each environment's **direct** URL. Request traffic uses the **pooled** `DATABASE_URL`; migration and seed commands use `DATABASE_URL_DIRECT`. Neon documents this split in its [connection pooling guide](https://neon.com/docs/connect/connection-pooling).
- Set `VITE_REGISTRY_BACKEND=database` for the deployment, `VITE_PUBLIC_ENV=staging` or `production`, and both `REGISTRY_PUBLICATION_ENABLED` and `VITE_REGISTRY_PUBLICATION_ENABLED` to the same value. The public indexing gate requires the production environment and both publication flags.
- In production, configure `VERCEL_DEPLOY_HOOK_URL` before enabling publication. Public-affecting registry mutations request a rebuild through that hook; draft-only edits do not. The build script reads **published** schools and clubs from the database and generates route-specific HTML, redirects for old slugs, and a matching sitemap. If a rebuild request fails after a database commit, the API reports `rebuildPending`; an administrator can retry with `rebuildPublicPages`.
- The database-backed build applies pending migrations before generating public pages, including on the first Vercel deployment. Its transaction-scoped lock serializes overlapping builds, and the migration history makes reruns safe. Set `DATABASE_URL_DIRECT` for Neon migrations; the pooled `DATABASE_URL` is the fallback. Back up the production branch and rehearse a restore. Review draft content before publishing; seed records are examples, not approved public entries.
- The Vercel Production build checks database mode, the public environment name, database URL shape, matching publication flags, and (when publication is enabled) administrator subjects and an HTTPS rebuild hook. This catches configuration mistakes before a release, but a Preview deployment still needs live database, login, and publication smoke tests.

## API contract

`GET /api/registry` returns the full registry snapshot and revision for editor workflows. Anonymous readers see published records; editors see active drafts too. `view=bootstrap` returns schools, categories, and revision without club rows. `view=schools|clubs` provides bounded keyset pages (`limit` 1–100, opaque `cursor`) with club filters `schoolId`, `campusSlugs`, `ids`, `excludeIds`, `category`, `day`, and `q`. `view=legacy` maps specified saved-club IDs to UUIDs. `view=school|club` reads one record by ID or slug; `view=route` resolves a canonical or old route; `view=permissions` reports editor/admin access. Editors can browse archived clubs; archived schools require administrator access.

`POST /api/registry` accepts `{ action, ... }`. Actions are `createSchool`, `updateSchool`, `archiveSchool`, `restoreSchool`, `publishSchool`, and the matching club operations, plus `moveClub`, `cloneClub`, `import`, and `rebuildPublicPages`. Updates, moves, archives, restores, and publishes require the current record `version`. `import` supports dry run and an `expectedRevision` on apply; imported records start as drafts. An `Idempotency-Key` header protects repeated ordinary commands. Each mutation writes an audit event and increments `registry_state.revision`.

`GET/PUT/DELETE/POST /api/registry-layout?kind=...&campusSlug=...&clubSlug=...` reads, saves a draft, resets a draft, and publishes a layout respectively. Body for writes contains `{ data, version }`; `version: null` creates the first draft. The server validates block types and required page blocks. Public reads return only explicitly published layout JSON. Editor saves do not immediately change published layouts.

Writes require a valid editor session and a same-origin request. Editors can archive draft clubs and restore archived clubs as drafts. Archiving a published club or a school, publishing, and importing require a subject in `OIDC_REGISTRY_ADMIN_SUBJECTS`. The Manage clubs tab offers search, a separate archive action with confirmation, and immediate restore; browser mode instead deletes only local records. The UI shows database errors and stale-version conflicts. Route paths remain reserved on rename or move, so old links redirect and cannot be claimed by another record.

## Save regression cases

The editable key lists in `src/shared/registryEditableFields.ts` are the shared contract for the form payload and backend allowlist. The form never submits API metadata such as `legacyId`, `id`, `version`, `status`, or `subdomain`. `npm test` covers field parity, metadata exclusion, inherited and future fields, and accessible pending/success/error feedback. With `TEST_DATABASE_URL` pointing to a disposable migrated PostgreSQL database, `npm run test:db` covers:

| Case | Required result |
| --- | --- |
| Edit an imported club with `legacyId` | All editable values save; `legacyId` remains available for old links; version advances once. |
| Edit a school | Editable values save; partial updates preserve fields not in the request. |
| Send read-only or unknown fields | Validation error; no record change. |
| Send invalid email, duplicate days, negative count, insecure image URL, empty name, or an unsupported school move | Validation error; no record change. |
| Save with a stale version | Conflict; the newer record is not overwritten. |
| Save concurrently from two editors | One succeeds and one gets a version conflict; no lost update. |
| Retry an update with the same idempotency key | Same result, one version increment; reusing the key for different content fails. |

Before release, complete these browser checks with a signed-in editor against a disposable database: save a long club form from the bottom of the drawer and verify pending then success beside the button; reload and confirm the edited values; simulate an API failure and confirm the error remains visible with the unsaved inputs intact; open the same record in two tabs and confirm a stale save reports a conflict; repeat on a narrow screen and with a screen reader. These browser checks are distinct from the automated database tests.

## Moving existing browser edits

Export local registry JSON from the old browser before switching modes. In database mode, an administrator can dry-run and import an independent snapshot as new draft records; conflicts are reported instead of overwriting the shared database. The More tools panel can copy valid local Puck layouts into *empty* shared draft layout slots. Existing shared layouts are skipped. Saved-club IDs from the checked-in sample records are mapped to UUIDs when the shortlist loads.

## Current boundaries

- All database-backed sessions start with a school/category bootstrap and use bounded club pages for browsing. Direct club routes and saved clubs use targeted reads. Opening registry management or Puck fetches the full active draft snapshot on demand; the Puck ordering field renders 40 rows at a time.
- The build/redeploy publication path gives eventual consistency. The API reflects a published change before the new static HTML deployment is ready. Deploy hook failures are reported but require an administrator retry.
- Hard purge, school-specific editor scopes, CDN invalidation, and automated backup/restore jobs are not enabled. Archive/restore and short-lived transaction isolation protect the normal CRUD path. Configure and verify those operational policies before a broad production rollout.
