# Modularity and performance review

This review covers the portal's client, registry, Puck pages, server routes, authentication, email, and build path as of December 20, 2026. It records the implemented boundaries and the limits that need a new deployment, data policy, or storage implementation. A passing bundle budget is a guard, not a load benchmark.

## Current feature boundaries

| Feature | Reusable boundary | Current implementation |
| --- | --- | --- |
| School and club directory | `RegistryStore` and HTTP registry contract | PostgreSQL adapter in `src/server/registryDb.ts`; browser-local compatibility mode in `RegistryContext` |
| Puck layouts | `PageLayoutStore` and `PageLayoutClient` | PostgreSQL adapter, versioned draft/public layouts, HTTP client; browser layout import uses the same client |
| Editor authorization | Registry permissions endpoint and `useRegistryAdmin` | Broker session and server-side authorization |
| Email notifications | Provider interface | Brevo and Resend adapters |
| Club site request/status | Dedicated HTTP handlers and hooks | Portal API |
| Routing | Tenant resolver | Express and browser route handling |
| Public pages | Puck page model and lightweight renderer | Route-level lazy loading and generated HTML |

## Changes from this review

- Puck reads, saves, resets, and publishes now share `src/data/pageLayoutClient.ts`. The editor hook accepts an injected client; browser layout migration uses the same transport and version contract. In-flight reads are aborted when the page changes.
- Both registry editing screens use `useRegistryAdmin` instead of duplicating permission requests and state handling.
- The page storage port remains separate from the school/club store. Validation runs before a storage adapter receives an HTTP write; the PostgreSQL adapter also validates direct calls.
- The full build enforces a 420 kB initial public JavaScript budget. The increase adds bounded PostgreSQL browsing, search, and targeted reads in place of the full public registry download. Route-level editor and optional dialog chunks remain outside the initial public route.
- PostgreSQL connection, transaction, and input helpers now live in `registryDbCore.ts`; Puck SQL lives in `pageLayoutPostgres.ts`. The existing `registryDb.ts` exports remain available to callers.
- Browser registry loading and writing live in `registryBrowserStorage.ts`. The rarely used reset routine loads on demand and removes only registry/layout keys, preserving theme and saved clubs.
- `npm run bench:registry` builds and removes a fixture in a disposable PostgreSQL test database. It requires `TEST_DATABASE_URL` whose database name contains `test`; `BENCH_CLUBS` sets the fixture size.
- Database-backed sessions now load only the school/category bootstrap at startup, including editor sessions. Opening Puck or registry management requests the full active draft once; concurrent consumers share that request. Public browsing stays paged until the full draft has loaded.
- Puck's club ordering control searches a deferred query and renders 40 rows at a time. A search result can be pinned first or hidden without rendering the full registry as DOM nodes.

## Performance evidence and remaining limits

- **Local registry benchmark:** A 10,000-club fixture gave p50 1.1 ms and p95 1.6 ms for a 100-item keyset page. A full snapshot measured p50 61.3 ms, p95 63 ms, and 4.16 MB of JSON. Public routes and signed-in browsing use bounded reads; management and Puck ordering still need the full draft after an editor opens them. These are one-machine database measurements, not production latency targets.
- **Editor memory:** The current Puck and registry management models require a complete draft in the browser for global ordering and cross-campus edits. The ordering control bounds rendered rows, but the full snapshot remains in memory while editing. If editor data grows beyond a usable size, introduce server-paged management and a sparse ordering API behind the existing store contract.
- **Module size:** `RegistryContext.tsx` still owns browser-mode mutation callbacks, and `puck.config.tsx` is a large declarative block registry. The database transport, persistence, fields, layout handling, and reset routine have separate modules. Further file splits should follow a new independent behavior or adapter, not line count alone.
- **Storage portability:** `RegistryStore` and `PageLayoutStore` make adapters replaceable. SQL and migrations are PostgreSQL-specific; another database needs its own adapter, migration set, and contract tests. Local PostgreSQL and Neon use the same adapter.
- **Browser compatibility:** The browser storage helpers support earlier local edits and migration. Retire them only with an explicit migration and support decision so those edits are not lost.
- **Deployed performance:** Correctness checks, the bundle budget, and a local database benchmark can run here. Production traffic profiles, browser render timings, CDN behavior, Neon latency, and backup/recovery checks require a deployed environment. Set targets from actual traffic before claiming maximum throughput.

## Verification

The final `npm run build` passed 74 app tests, 9 function tests, and 10 postbuild checks. The initial public JavaScript graph measured 419,902 bytes against the 420,000 byte ceiling. `npm run test:db` passed both PostgreSQL integration tests against an isolated local test database. `git diff --check` found no whitespace errors.

## Maintenance rules

Keep the Puck editor and optional dialogs on dynamic routes. Keep public blocks compatible with `PublicPageRenderer` and its parity tests. The branded HTML loading shell remains until React commits; built-in images are WebP and directory images load lazily. Run `npm run build` before release and `npm run bench:registry` only against a disposable migrated test database. Browser render and interaction checks belong in staging.

## Extension rule

Add a new persistence implementation behind `RegistryStore` or `PageLayoutStore`, and a new page transport behind `PageLayoutClient`. Keep authorization, validation, version conflicts, and draft/public semantics in the API and service contract. Add a contract test for the new adapter and measure the affected public bundle and database queries.
