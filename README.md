# Pioneer Clubs

**A place to find your people.**

A club can be the start of a new skill, a friendship, or a sense of belonging. Pioneer Clubs brings that first connection closer: discover student organizations, explore campus communities, and give every club a place to share its story.

Built for **Pioneer Charter School of Science** with React, TypeScript, Puck, and an optional shared PostgreSQL backend.

Project created by [Aarti S Ravikumar](https://ai-aarti.com/).

> **Project status:** working prototype with example content, not a declaration of production readiness. Keep publication and public indexing disabled until school content, access, and operational checks are approved. Start with the [current status and release checklist](docs/environments-and-release.md).

[Main website](https://pcssclubs.org/) · [GitHub Pages guide](https://aartisr.github.io/pcss-clubs/) · [Project wiki](https://github.com/aartisr/pcss-clubs/wiki) · [Quick start](#quick-start) · [Guides](#guides)

## The experience

| For | What the portal supports |
| --- | --- |
| Students | Browse campuses, search clubs, filter by category or meeting day, and explore club pages in light or dark mode. |
| Signed-in members | Save clubs and preview a weekly schedule in My space. Favorites stay in the current browser; they do not sync across devices. |
| Editors | Manage schools and clubs, import/export registry snapshots, and compose home, campus, club, and credits pages with Puck. |
| Administrators | In database mode, review drafts, manage publication, and use permission-gated archive, restore, and import operations. |
| Club organizers | Read the Support Center and, when sign-in and email are configured, submit a club website request without opening an email app. Requests still need team review. |

### Choose the right data mode

| | Browser mode | Database mode |
| --- | --- | --- |
| Best for | Exploring the prototype and its sample content | Shared editing and staging/production workflows |
| Selection | Default when `VITE_REGISTRY_BACKEND` is not `database` | `VITE_REGISTRY_BACKEND=database` |
| Registry and layout edits | Stored in the current browser | Stored in PostgreSQL |
| Database setup | None | Migrations, database credentials, and editor sign-in |
| Public directory | Checked-in example records, with browser-local edits | Published database records; unpublished seeds remain drafts |

Switching modes does not automatically move all browser-local edits into PostgreSQL. Use the documented [registry import and layout migration workflows](docs/registry-backend-implementation.md).

## Quick start

**Prerequisites:** Node.js **22.x** and npm. PostgreSQL is optional for browser-mode exploration. Run these commands from the repository root:

```bash
npm ci
npm run dev
```

Open **http://localhost:3000**. Without database-mode configuration, the directory uses the checked-in sample records. Editing and member-only features require the appropriate [central login configuration](docs/central-login-setup.md).

If an existing local environment selects database mode, complete the setup below rather than expecting the browser-mode samples.

## Local database

Use your **native PostgreSQL installation, not Docker**. The helper uses Bash and includes macOS Homebrew/Postgres.app discovery; on other systems, make PostgreSQL tools available on `PATH` and start the server yourself.

### 1. Install PostgreSQL if needed

Skip this step if PostgreSQL is already installed. On macOS, use Homebrew:

```bash
brew install postgresql@16
```

Or install [Postgres.app](https://postgresapp.com). The project does not install database software automatically: if required tools are missing, the helper prints instructions and exits.

### 2. Start, migrate, and seed

After `npm ci`, run:

```bash
npm run db:local
```

The [local database helper](scripts/local-db.sh):

1. Connects to `127.0.0.1:5432` using your operating-system username as the PostgreSQL role.
2. Attempts to start an installed Homebrew service if needed, with a `pg_ctl` fallback for an existing data directory.
3. Creates `pcss_clubs` if it does not exist.
4. Applies pending versioned migrations and inserts missing sample schools and clubs as **drafts**.
5. Prints the connection URLs for your local environment.

**Safe to rerun:** existing records and edits are preserved. The helper does not reset or publish records, modify environment files, or stop PostgreSQL afterward. It targets the local server, not a Neon URL from your environment files.

### 3. Connect the app

Add or update these entries in your untracked `.env.local`, using the actual URLs printed by the helper. Replace `<your-local-user>` with your PostgreSQL role:

```dotenv
VITE_REGISTRY_BACKEND=database
DATABASE_URL=postgresql://<your-local-user>@127.0.0.1:5432/pcss_clubs
DATABASE_URL_DIRECT=postgresql://<your-local-user>@127.0.0.1:5432/pcss_clubs
REGISTRY_PUBLICATION_ENABLED=false
VITE_REGISTRY_PUBLICATION_ENABLED=false
```

Keep your existing OIDC settings; do not overwrite the rest of the file. Database credentials, OIDC secrets, administrator subjects, and deployment hooks are server-only. **Never prefix a secret with `VITE_`: those values are exposed to the browser.**

Start or restart the development server after configuration changes:

```bash
npm run dev
```

### 4. Check the result

- Open **http://localhost:3000** and sign in as an authorized editor to inspect and edit seeded drafts.
- A second `npm run db:local` should report no newly inserted seed records unless samples are missing.
- Signed-out visitors see only published records. An empty public directory after seeding is expected; **do not enable publication just to make sample data visible**.
- Database failures produce an error rather than silently switching to browser-local records.

For publishing, administrator permissions, and migration details, use the [shared backend guide](docs/registry-backend-implementation.md).

### Connection options

| Variable | Default | Use |
| --- | --- | --- |
| `LOCAL_DB_USER` | Operating-system username | Connect as another PostgreSQL role |
| `LOCAL_DB_PORT` | `5432` | Target another local port |
| `LOCAL_DB_NAME` | `pcss_clubs` | Use another local database |
| `PGPASSWORD` | Unset | Supply a password when local authentication requires one |
| `PGDATA` | Discovered Homebrew data directory | Point the `pg_ctl` fallback at an existing cluster |

For example:

```bash
LOCAL_DB_USER=postgres LOCAL_DB_PORT=5433 LOCAL_DB_NAME=pcss_clubs_dev npm run db:local
```

An already running server must listen on the selected port. The role needs access to the `postgres` database and permission to create the target database if it is missing. Supply passwords through your local environment, not committed files or command examples. **The helper prints password-bearing URLs when `PGPASSWORD` is set; treat its output as sensitive.**

### Troubleshooting

| Symptom | Next step |
| --- | --- |
| PostgreSQL tools are missing | Install PostgreSQL and make `psql`, `pg_isready`, and, for automatic startup, `pg_ctl` available. |
| Automatic startup fails | Start Postgres.app or your PostgreSQL service manually, then rerun the helper. For Homebrew: `brew services start postgresql@16`, substituting your installed version. |
| Role or authentication error | Set `LOCAL_DB_USER` to an existing role and provide `PGPASSWORD` if required. |
| Wrong server or port | Check which local instance is running, then set `LOCAL_DB_PORT` and use the matching URLs in `.env.local`. |
| Public directory is empty after seeding | Seeds are drafts. Inspect them as an authorized editor. |
| Editing or sign-in is unavailable | Follow [central login setup](docs/central-login-setup.md); creating a database does not grant editor access. |
| Changes still appear browser-local | Confirm `VITE_REGISTRY_BACKEND=database` and restart the app. |

## Architecture

The app separates public browsing, editing, API contracts, and persistence:

```text
Browser: React + TypeScript + Tailwind CSS
  |-- Public pages and lightweight Puck renderers
  |-- Lazy-loaded editor and optional features
  `-- Shared clients and hooks
         |
         v
HTTP handlers: Express locally / Vercel functions when deployed
  |-- OIDC sessions and server-side authorization
  |-- Registry validation, commands, and publication
  `-- Page layout service and email providers
         |
         v
Storage ports: RegistryStore + PageLayoutStore
         |
         v
PostgreSQL: native local server or Neon
```

Browser mode keeps registry/layout edits in browser storage instead of the shared database. Saved clubs remain browser-local in either mode.

| Location | Responsibility |
| --- | --- |
| [src/components/](src/components/) and [src/pages/](src/pages/) | Reusable UI and route-level experiences |
| [src/hooks/](src/hooks/), [src/context/](src/context/), and [src/data/](src/data/) | Client state, data contracts, transports, and sample content |
| [src/puck/](src/puck/) | Page model, editor blocks, and public rendering |
| [src/server/](src/server/) and [api/](api/) | Services, adapters, authorization, and deployment entry points |
| [db/migrations/](db/migrations/) | Versioned PostgreSQL schema |
| [scripts/](scripts/) and [tests/](tests/) | Database operations, build tooling, and verification |

Public database browsing uses bounded reads; editor workflows can still load a complete draft. Route-level code splitting and a bundle budget guard the public load path, but they are not production latency guarantees. See [architecture and performance](docs/architecture.md) for boundaries, measurements, and remaining limits.

## Verification

| Command | What it checks or does |
| --- | --- |
| `npm run lint` | TypeScript checking |
| `npm test` | Application tests |
| `npm run check:functions` | Function compilation and runtime tests |
| `npm run build` | Configuration preflights, type checks, app/function tests, production build, generated-page checks, and bundle budgets |
| `npm run db:local` | Start local PostgreSQL if needed, migrate, and seed missing records |
| `npm run db:migrate` | Apply migrations using exported `DATABASE_URL_DIRECT`, falling back to `DATABASE_URL` |
| `npm run db:seed` | Insert missing draft seed records using the same URL precedence |
| `npm run test:db` | PostgreSQL integration tests when `TEST_DATABASE_URL` is set; otherwise tests are skipped |
| `npm run bench:registry` | Registry benchmark against a disposable test database |

**Database commands can write data.** Set `TEST_DATABASE_URL` only to a disposable, migrated database. The benchmark additionally requires a database name containing `test`; never point either command at staging or production data.

**A database-mode build also applies pending migrations** before generating public pages from published records. Verify the target environment before running it. The build does not seed or publish records. Standalone migration and seed commands need exported connection variables; use `npm run db:local` for the combined local workflow.

## Deployment

The deployment target is **Vercel**, using Node.js 22, `npm ci --include=dev`, `npm run build`, and the `dist` output directory. Local development uses Express; deployed API routes use Vercel functions.

Keep local, staging, and production database credentials and OIDC clients separate. For Neon, request traffic uses a pooled `DATABASE_URL`; migrations and seeding prefer the matching direct `DATABASE_URL_DIRECT`.

Before a production release:

1. Replace example school/club details and media with approved content.
2. Verify school-member, editor, administrator, and denied-account flows on the actual host.
3. Validate draft saves, publication, rebuild failure/retry, and database backup/restore.
4. Review generated pages and indexing settings before enabling public discovery.

The checked-in content is illustrative, and its [verification flag](src/data/publication.ts) is off. Database-mode indexing additionally depends on production/publication configuration. `VITE_SITE_REVIEW_STATUS` controls the visible editorial notice (`both`, `approval`, `development`, or `off`); hiding it **does not** enable publication or indexing.

`pcssclubs.org` is the configured production URL, not proof of a verified deployment. Use the [environment and release guide](docs/environments-and-release.md) as the release checklist.

## Guides

| I want to... | Start here |
| --- | --- |
| Understand the product and components | [Architecture](docs/architecture.md) |
| See what is implemented and what remains | [Current status and release guide](docs/environments-and-release.md) |
| Configure PostgreSQL, Neon, migrations, or publication | [Shared registry backend](docs/registry-backend-implementation.md) |
| Set up portal authentication | [Central login setup and permissions](docs/central-login-setup.md) |
| Connect a separately deployed club site | [Club site login](docs/connect-club-sites-to-central-login.md) |
| Enable club website request emails | [Email provider setup](docs/email-provider-setup.md) |
| Extend page blocks and layouts | [Architecture](docs/architecture.md#puck-pages-and-extension) |
| Understand reuse boundaries and performance limits | [Architecture](docs/architecture.md#feedback-and-performance-rules) |
| Find the rest of the documentation | [Documentation index](docs/README.md) |

## Contributing

Keep changes focused, reuse existing component and service boundaries, and add tests for changed behavior. Keep the Puck editor off the initial public load path. Never commit credentials or use real student/member data in fixtures. Run the relevant checks above and the full build before proposing a release.

## Credits

Begun by [Aarti S Ravikumar](https://ai-aarti.com) of [PCSS II](https://saugus.pioneercss.org) in service of the PCSS club community. The [credits page](credits/index.html) recognizes everyone whose confirmed work helps it grow.

## Authorship and AI acknowledgment

The original idea, direction, design, and responsibility for Pioneer Clubs belong to [**Aarti S Ravikumar**](https://ai-aarti.com/). AI tools assisted with development, testing, documentation, and refinement. The project's decisions and accountability remain with its author.
