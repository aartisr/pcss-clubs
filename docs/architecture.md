# Architecture and product boundaries

Pioneer Clubs is a school-governed directory, a page editor, and a shared registry. Visitors browse published schools and clubs. School members can save clubs and preview a schedule in their browser. Approved editors prepare registry and page drafts; allowlisted administrators publish or archive them. The checked-in school and club facts are examples until the school verifies them.

```mermaid
flowchart LR
  Visitor --> Public[Directory and club pages]
  Member[School member] --> Personal[My space and requests]
  Editor[Approved editor] --> Drafts[Registry and page drafts]
  Drafts --> Review[Administrator publication]
  Review --> Public
  Public --> ClubSite[Approved independent club site]
```

## Components and ownership

| Component | Responsibility |
| --- | --- |
| React routes and `RegistryContext` | Public browsing, editor UI, and browser-local compatibility mode |
| OIDC session and API handlers | Verify identity, authorize every protected write, validate input, and report errors |
| `RegistryStore` | Schools, clubs, routes, versioned edits, audit events, and publication |
| `PageLayoutStore` and `PageLayoutClient` | Puck draft/public layouts, version conflicts, reset, and publication |
| PostgreSQL adapter | Shared storage using the same migrations locally and on Neon |
| Build and public renderer | Generate public HTML from published records; render pages without loading the editor |
| Email provider adapter | Send club website request notices through Brevo or Resend when configured |
| Independent club website | Its own content, session, and editor permissions; linked from the directory only when configured |

The public app loads school/category bootstrap data and bounded club pages. Editor management and global Puck ordering can fetch the complete active draft on demand. Saved clubs remain in the current browser; they do not sync across devices. Email requests are notifications, not a durable ticket queue. Browser-mode registry and layout edits stay local until explicitly imported into database mode.

## Registry model and current API

Each club belongs to one school. Immutable UUIDs identify records and own layouts; mutable slugs form public routes. Renaming or moving a club retains its ID and reserves an old route as a redirect. A clone creates a new ID. Meeting days are separate rows. Registry facts live in `schools` and `clubs`; Puck JSON contains presentation blocks. Draft and published states are distinct, and archived records are hidden from public reads. Each mutation increments a registry revision and records an audit event.

The implemented HTTP entry point is `/api/registry`: bounded reads use `view=bootstrap|schools|clubs|school|club|route|legacy|permissions`; writes use actions such as `createClub`, `updateClub`, `moveClub`, `cloneClub`, `publishClub`, `archiveClub`, and `restoreClub`. `/api/registry-layout` handles versioned page drafts and publication. Protected writes require a valid server session and same-origin request. Version checks prevent an editor from silently overwriting another editor's work; idempotency keys protect repeated commands. See [database setup and operations](registry-backend-implementation.md) for the active contract. The old `/api/v1/*` routes in the original design plan were proposals and were never the implemented interface.

The database's foreign keys and uniqueness constraints are the final guard against orphan records and conflicting slugs. Public queries project only published content and use bounded pages. A separate database adapter would need its own migrations and contract tests; the domain boundary does not make PostgreSQL SQL portable by itself.

## Puck pages and extension

| Page | Public route | Editor route |
| --- | --- | --- |
| Home | `/` | `/editor/home` |
| Campus | `/campus/:campusSlug` | `/editor/campus/:campusSlug` |
| Credits | `/credits` | `/editor/credits` |
| Club | `/sites/:campusSlug/:clubSlug` | `/editor/:campusSlug/:clubSlug` |

`src/puck/pageModel.ts` defines page references, defaults, and required blocks. `src/puck/puck.config.tsx` defines editor fields. Public routes use `PublicPageRenderer` so the editor runtime stays off the initial public load path. The directory block controls presentation and ordering; club facts remain in the registry. In database mode, editors save versioned drafts through `PageLayoutClient`; visitors read the last published layout. Reset removes a draft without replacing the published version. A publish action is subject to the administrator and environment gates.

To add a page type, extend the page reference, paths, defaults, validation, blocks, public and editor routes, generated HTML, and renderer parity tests. Verify drag and drop in a staging browser after `npm run build`.

## Feedback and performance rules

Long-running actions show pending and result text beside the initiating control, preserve input after failure, block duplicate submission, and announce status to assistive technology. Save draft and publish are separate actions. Publication remains visible but disabled with a reason when the user or environment lacks permission. `ActionFeedback` is the shared result component.

Keep the editor and optional dialogs on lazy routes. Keep public blocks compatible with `PublicPageRenderer`. Run `npm run build` for the public bundle budget. `npm run bench:registry` requires a disposable migrated test database. A December 2026 local 10,000-club fixture measured p95 1.6 ms for a 100-item database page and p95 63 ms for a full snapshot (4.16 MB of JSON). These are local query measurements, not deployed latency guarantees. Editor memory still grows with the full draft; a larger registry may require paged management and sparse ordering. Measure browser rendering, Neon latency, CDN behavior, and recovery on a deployed environment before claiming capacity.

## Governance and release limits

School-specific editor scopes, automatic ownership transfer, automated backup/restore jobs, and hard purge are not enabled. Administrators must verify club facts, media, content ownership, and publication authority. The [release guide](environments-and-release.md) records the remaining staging and production checks.
