# Vercel deployment readiness

This portal builds with Vite and serves static files from `dist`. Vercel Functions in `api/` handle authentication, club website requests, and club website availability. `vercel.json` pins the Vite preset, `npm ci --include=dev`, `npm run build`, and `dist`. Its catch-all SPA rewrite leaves existing files and API functions reachable under [Vercel's filesystem precedence](https://vercel.com/docs/project-configuration/vercel-json#rewrites).

## Before deploying

1. Commit any pending source, tests, docs, `vercel.json`, `api/club-site-status.ts`, and `src/assets/images/pcss2_robotics_lab.webp` changes before deployment. Vercel's Git deployment builds committed files.
2. In the Vercel project, confirm **Root Directory** is this repo root, **Framework Preset** is Vite, and **Node.js Version** is 22. The build and output settings are pinned in `vercel.json`; remove conflicting dashboard overrides if necessary. See [Vercel build settings](https://vercel.com/docs/builds/configure-a-build).
3. Complete [Configure production at `auth.pcssclubs.org`](central-login-setup.md#5-configure-production-at-authpcssclubsorg) in order: set up the login service's Production domain, Google callback, database and signing settings; [provision this portal's Production client](central-login-setup.md#b-register-this-portal-with-the-production-login-service) using the Lab administrator UI or the Mac or Windows command-line steps; then enter the generated client ID and secret plus the portal's own OIDC variables in **this** Vercel project's Production environment. The portal client secret comes from the login service, not Google. Production builds fail early if required portal OIDC values are missing or malformed; complete the deployed browser checks in the guide as well.
4. Give each Preview or staging host its own broker client, callback, return URL, and session secret if sign-in will be tested there. Do not use the localhost fixture credentials in Vercel. Vercel environment variables apply to new deployments, so redeploy after changing them. See [Vercel environment variables](https://vercel.com/docs/environment-variables).
5. If club website request email is needed, configure `EMAIL_PROVIDER`, the matching provider key, `EMAIL_SENDER_EMAIL`, and `CLUB_SITE_REQUEST_RECIPIENT` together. Otherwise leave `EMAIL_PROVIDER` unset; the request form stays disabled.

The Support page also links approved club owners to the login service's credential request page. Production uses `https://auth.pcssclubs.org/clubs/credentials` by default. For local integration testing, set the public `VITE_AUTH_ORIGIN=http://localhost:4000` in the portal's `.env.local`, restart Vite, and sign in through the local login service first. The [club site guide](connect-club-sites-to-central-login.md#2-register-the-club-with-the-broker) describes owner requests and administrator review.

## Preview smoke test

Deploy a feature branch to Preview before changing `main`. Visit `/`, `/campus/pcss2`, `/sites/pcss2/robotics`, and `/api/club-site-status?clubId=club-pcss2-robotics` on the Preview URL. The status endpoint should currently return `{"available":false,"status":"unpublished"}`. The Robotics page should show **Club website coming soon** and the directory should show no external website link. Check the scaled Robotics image on both pages. Test `/api/auth/session`, sign-in, editor access, and sign-out on a fixed host whose callback is registered with the broker. A changing Preview URL is unsuitable for a fixed production callback.

The separate Robotics website is not yet published at `https://pcssii.robotics.pcssclubs.org`. Keep `published: false` in `src/data/externalClubSites.ts` for this deploy. After that host and its `/api/health` response are verified, follow [Publishing a club website link](club-website-links.md) to enable the link in a later portal deploy.

## Checks completed in this workspace

`npm run build` passes, including TypeScript, application tests, emitted Vercel Function imports, generated pages, and bundle/image checks. The generated `dist/sites/pcss2/robotics/index.html` and the optimized Robotics image are present. The local status endpoint returns `unpublished`.

The Vercel project is not linked in this workspace, so its actual dashboard settings, Production environment variables, deployed routes, and broker round trip still require the Preview and Production checks above. `npm run audit:deps` could not reach the npm audit service from this environment; run the CI workflow or that command in a networked environment before release. The current club details remain sample content and public indexing is held until they are verified.
