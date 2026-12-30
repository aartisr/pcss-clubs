# Getting started

**[Open the main Pioneer Clubs website](https://pcssclubs.org/)** for the public directory. These steps are for local development of the source repository.

1. Install Node.js 22 and npm.
2. Clone [aartisr/pcss-clubs](https://github.com/aartisr/pcss-clubs) and run `npm ci` then `npm run dev`.
3. Open `http://localhost:3000`. Without database configuration, the portal shows checked-in example records in browser mode.
4. For shared editing, run `npm run db:local`, configure the database and broker settings in an ignored `.env.local`, and restart the app. Database seeds are drafts, so signed-out visitors may see an empty directory until approved content is published.

Use the [README](https://github.com/aartisr/pcss-clubs#quick-start) for prerequisites and commands, the [registry guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/registry-backend-implementation.md) for PostgreSQL and Neon, and the [central login guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/central-login-setup.md) for sign-in and editor permissions. Never commit database URLs or client secrets.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
