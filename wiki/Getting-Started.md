# Getting started

Project created by [Aarti S Ravikumar](https://ai-aarti.com/).

**[Open the main Pioneer Clubs website](https://pcssclubs.org/)** for the public directory. These steps are for local development of the source repository.

## 1. Preview the portal

Install Node.js 22 and npm, then clone [aartisr/pcss-clubs](https://github.com/aartisr/pcss-clubs). From the repository directory, run:

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. Without database configuration, browser mode shows checked-in **example** records. It is useful for exploring the interface; changes made there stay in that browser.

## 2. Turn on shared editing when you need it

Run `npm run db:local` to start or connect to a local PostgreSQL instance, apply migrations, and insert missing sample records as drafts. Add the matching `DATABASE_URL`, `DATABASE_URL_DIRECT`, and `VITE_REGISTRY_BACKEND=database` values to an ignored `.env.local`, then restart the app. Follow the exact [local database instructions](https://github.com/aartisr/pcss-clubs#local-database) and [registry guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/registry-backend-implementation.md).

Database mode shows only **published** records to signed-out visitors. An empty public directory after seeding is expected; sign in as an approved editor to inspect drafts. Do not publish sample facts simply to fill the public page.

## 3. Configure sign-in for member and editor features

The portal uses a separate login service with a registered client and exact callback URL. Follow [central login setup](https://github.com/aartisr/pcss-clubs/blob/main/docs/central-login-setup.md) for local and deployed settings. Keep client secrets and database URLs in server-side environment values, never in Git or `VITE_` variables.

## If something looks wrong

| Symptom | First check |
| --- | --- |
| Local database command cannot start PostgreSQL | Start the installed PostgreSQL service and rerun `npm run db:local`. |
| Public directory is empty in database mode | Seed records are drafts; inspect them with an approved editor account. |
| Sign-in fails | Check the broker client ID, secret, and exact callback for this environment. |
| Changes stay in one browser | Confirm `VITE_REGISTRY_BACKEND=database` and restart the dev server. |

The [README](https://github.com/aartisr/pcss-clubs#quick-start) has the complete command reference. The [release guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/environments-and-release.md) covers staging and production checks.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
