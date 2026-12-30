# Connect the portal to central login

This guide connects this portal to a shared OIDC login service. The broker signs users in through the school's upstream OIDC provider. The portal then validates a broker-issued ID token and keeps its own session and editor permissions. No upstream provider client secret is needed in the portal after the switch.

The portal code supports this integration through `OIDC_IDENTITY_SOURCE=broker`. The broker must be running and must have a matching client registration before sign-in can work. A dedicated portal client is required for staging and production. The broker's built-in `robotics` fixture can be used for a portal-only local smoke test because its registered callback and logout URI match the portal's default local origin; do not use that fixture outside local development.

## Portal permissions and security

| Person | Access |
| --- | --- |
| Visitor | Public directory, pages, and Support |
| Verified school member | My space, browser-local saved clubs and schedule preview, and configured club website requests |
| Approved editor | Member access plus protected Puck and registry editing |
| Registry administrator | Editor access plus publication, archive/restore, and import when explicitly allowlisted |

`/api/auth/session` reports server-derived roles and capabilities. The portal checks school membership separately from `OIDC_ALLOWED_EMAILS` and `OIDC_ALLOWED_SUBJECTS`; `OIDC_REGISTRY_ADMIN_SUBJECTS` is a further allowlist for database administration. `OIDC_EDIT_POLICY=authenticated` grants editor access to every accepted account, so use it only if that is the intended policy. Server endpoints check permission on every protected write; a hidden button is not an access control.

The portal uses Authorization Code with PKCE, state, nonce, validated identity claims, and an encrypted HttpOnly session cookie. Each environment needs its own confidential client, exact callback, `OIDC_APP_ORIGIN`, and session secret. Keep credentials in server variables, never `VITE_` variables. Direct-provider mode remains available for other issuers, but the known `auth.pcssclubs.org` issuer uses broker request parameters even if an older deployment omitted `OIDC_IDENTITY_SOURCE`. Set it to `broker` and redeploy anyway.

## 1. Choose the exact addresses

Use one stable browser address for each service. The examples below assume:

| Environment | Broker issuer (`AUTH_ORIGIN` / portal `OIDC_ISSUER`) | Portal origin (`OIDC_APP_ORIGIN`) | Portal callback | Broker logout return |
| --- | --- | --- | --- | --- |
| Local | `http://localhost:4000` | `http://localhost:3000` | `http://localhost:3000/api/auth/callback` | `http://localhost:3000/` |
| Production | `https://auth.pcssclubs.org` | `https://pcssclubs.org` | `https://pcssclubs.org/api/auth/callback` | `https://pcssclubs.org/` |

If port 3000 is occupied, use port 3001 everywhere in that local portal column. Do not mix `localhost` with `127.0.0.1`, or the apex domain with `www`: callback and logout addresses must match the registered values exactly. For a staging portal, choose a fixed staging host and provision a separate broker client and secret.

There are **two different callbacks**:

1. Register `http://localhost:4000/callback` (or `https://auth.pcssclubs.org/callback`) with the upstream identity provider. This belongs to the **broker**.
2. Register `http://localhost:3000/api/auth/callback` (or the production equivalent) with the **broker's portal client**. This belongs to the **portal**.

## 2. Prepare and run the broker

From the root of your auth-service checkout:

```sh
npm ci
test -f .env.local || cp .env.example .env.local
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Edit the broker's `.env.local`. The command above keeps an existing file if one is present. Set `AUTH_ORIGIN=http://localhost:4000`, its upstream `UPSTREAM_OIDC_ISSUER`, `UPSTREAM_OIDC_CLIENT_ID`, and `UPSTREAM_OIDC_CLIENT_SECRET`, and paste the generated value into `AUTH_SESSION_SECRET`. If the broker should admit only school accounts, set `AUTH_ALLOWED_EMAIL_DOMAINS=pioneercss.org`. Configure the upstream provider to allow the broker callback from step 1. Follow that service's own setup instructions for any remaining settings.

**For a dedicated local portal client, use PostgreSQL.** The broker's memory store has only built-in test clients. For that setup, set `AUTH_STORAGE=postgres`, `DATABASE_URL` to a local PostgreSQL database, and `AUTH_SIGNING_PRIVATE_KEY` to a stable PKCS#8 RSA private key (at least 2048 bits). Complete the auth service's PostgreSQL setup, then run:

```sh
npm run db:migrate
npm run client:provision -- --client-id portal-local --display-name "Pioneer Clubs local" --redirect-uri http://localhost:3000/api/auth/callback --logout-uri http://localhost:3000/
npm run dev
```

The provision command prints `clientSecret` **once**. Save it in the portal's local environment file; do not commit it. If using port 3001, register both URIs with 3001 instead. Provisioning is normally a one-time operation per environment. To replace a lost secret, use the broker's `client:rotate` command rather than attempting to read it from the database.

For a **portal-only local smoke test** without PostgreSQL, leave the broker on `AUTH_STORAGE=memory` and use its fixture in the portal: `OIDC_CLIENT_ID=robotics` and `OIDC_CLIENT_SECRET=local-client-secret`. This fixture is registered only for `http://localhost:3000` and must never be deployed. Check your own ignored `.env.local`; its contents are not part of this repository. Switch to a dedicated client for repeatable multi-app development or any shared environment.

Check the running broker:

```sh
curl http://localhost:4000/health/ready
curl http://localhost:4000/.well-known/openid-configuration
```

The discovery response should say `issuer: http://localhost:4000`, `authorization_endpoint: http://localhost:4000/authorize`, and `token_endpoint: http://localhost:4000/oauth/token`. A healthy broker alone does not prove the upstream login or portal callback works; complete step 4.

## 3. Configure and run the portal

In **this** repository, edit the ignored `.env.local`. If it already contains settings, update the `OIDC_*` lines instead of overwriting unrelated email or site settings. Use the client ID and one-time secret from step 2, or the local-only fixture values described there:

```dotenv
OIDC_IDENTITY_SOURCE=broker
OIDC_ISSUER=http://localhost:4000
OIDC_CLIENT_ID=portal-local
OIDC_CLIENT_SECRET=PASTE_THE_PORTAL_CLIENT_SECRET
OIDC_APP_ORIGIN=http://localhost:3000
OIDC_SESSION_SECRET=PASTE_A_NEW_32_BYTE_BASE64URL_SECRET
OIDC_REQUIRED_HOSTED_DOMAIN=pioneercss.org
OIDC_ALLOWED_EMAILS=editor@pioneercss.org
OIDC_ALLOWED_SUBJECTS=
```

Generate the portal's **own** session secret with the same `node -e` command above. It must differ from the broker's secret. Leave `OIDC_CLIENT_AUTH_METHOD` unset or set it to `post`; the broker supports `client_secret_post`. Do not put any secret in a `VITE_` variable.

`OIDC_REQUIRED_HOSTED_DOMAIN` has a specific meaning in broker mode: the portal requires a **verified** broker email ending in `@pioneercss.org` for school-member access. The broker does not issue Google's `hd` claim. `OIDC_ALLOWED_EMAILS` grants editor access only to matching verified email addresses. `OIDC_ALLOWED_SUBJECTS` can also grant editor access, but the broker issues its **own** subject IDs; old Google subject IDs will not match. Keep `OIDC_EDIT_POLICY` unset unless every permitted broker account is intended to edit all portal pages.

```sh
npm ci
npm run dev
```

Restart the portal after changing its environment variables. Visit `http://localhost:3000/api/auth/session`; before signing in, it should return JSON with `configured: true` and `authenticated: false`.

## 4. Test the full login

Use a browser on the exact portal origin configured above.

1. Open `/my` and sign in. The browser should visit the broker, then the upstream provider if there is no broker session, and return to the portal.
2. Check `/api/auth/session` in the **same browser**. A school member should have `authenticated: true`, `role: "member"`, and `capabilities.requestClubSite: true`. An email on `OIDC_ALLOWED_EMAILS` should have `role: "editor"` and `canEdit: true`.
3. Open `/editor/home` with an allowed editor and with an ordinary member. Only the editor should gain access. A non-school or unverified email should be denied at sign-in.
4. Try **Use another account**. The portal sends `prompt=login`, which the broker accepts, so it asks the upstream provider to authenticate again. A denied switch should retain the previous portal session.
5. Sign out. The portal clears its cookie, sends the browser to the broker's `/logout`, and the broker returns to the portal root. A subsequent sign-in should go through authentication again.

The broker and portal use separate host-only cookies. Signing out of the portal clears its local session and its broker session; it does not clear another application's own session cookie. Existing portal sessions issued by the old direct-provider configuration will no longer be accepted after the issuer switch, so users will sign in again.

## 5. Configure production at `auth.pcssclubs.org`

The deployment design uses **separate Vercel projects** for the shared login service at `auth.pcssclubs.org` and this portal at `pcssclubs.org`. Confirm the actual project and domain assignments in Vercel before following these Production steps. Configure the login service first, register the portal as its client, and then configure this portal. The portal's `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` are issued by the login service; they are **not** Google credentials. The login service alone should hold the upstream Google web client ID and secret.

### A. Configure the login service

1. Assign `auth.pcssclubs.org` to the login service's Vercel project. Follow Vercel's DNS instructions and confirm HTTPS works at that exact host. Set `AUTH_ORIGIN=https://auth.pcssclubs.org` in that project's **Production** environment.
2. In Google Cloud, use a production OAuth web client for the login service. Add **`https://auth.pcssclubs.org/callback`** to its authorized redirect URIs. Its ID and secret go into the login service's `UPSTREAM_OIDC_CLIENT_ID` and `UPSTREAM_OIDC_CLIENT_SECRET`. An existing Google web client can be reused if its audience and settings are suitable and this exact callback is registered. The portal callback does not replace this Google callback.
3. Configure the login service's Vercel **Production** variables using its own deployment guide. These are the values relevant to this integration and its current Vercel build; follow that service's guide for migration and operational details:

   | Login service variable | Production value |
   | --- | --- |
   | `AUTH_ORIGIN` | `https://auth.pcssclubs.org` |
   | `UPSTREAM_OIDC_ISSUER` | `https://accounts.google.com` when Google is the upstream provider |
   | `UPSTREAM_OIDC_CLIENT_ID` / `UPSTREAM_OIDC_CLIENT_SECRET` | Matching production Google web client credentials |
   | `AUTH_STORAGE` | `postgres` |
   | `DATABASE_URL` | Production PostgreSQL runtime connection URL |
   | `DATABASE_DIRECT_URL` | Direct URL for the same database, used by the Vercel migration build |
   | `DATABASE_POOL_MAX` | `1` to start, then tune for the database connection limit |
   | `AUTH_SIGNING_PRIVATE_KEY` | Stable PKCS#8 RSA private key, at least 2048 bits; retain across deployments |
   | `AUTH_SESSION_SECRET` | Its own random 32-byte base64url secret |
   | `AUTH_ALLOWED_EMAIL_DOMAINS` | `pioneercss.org` if only verified school accounts should sign in |
   | `CRON_SECRET` | Separate random secret of at least 32 characters for its Vercel cleanup job |

   Keep database credentials, signing keys, and secrets in server-side Production variables. Apply the login service's database migrations and confirm `https://auth.pcssclubs.org/health/ready` returns a healthy response. Check that `https://auth.pcssclubs.org/.well-known/openid-configuration` reports `issuer` as exactly `https://auth.pcssclubs.org`. These checks do not establish that a portal client has been registered yet.

### B. Register this portal with the production login service

This is the step that **creates** the portal's production `OIDC_CLIENT_SECRET`. You cannot make up a value: the login service generates the secret and saves its hash in its production database. The command must run from the **login service checkout**, not from this `pcss-clubs` portal checkout. The login service's production database migrations must already be applied.

**Prefer the Lab UI when it is enabled:** sign in to the portal with your verified school account, open `https://auth.pcssclubs.org/lab` in the same browser, unlock it with the Lab access key, and use **Issue a client secret → Create a client**. The login service administrator must first configure a separate `AUTH_CLIENT_ADMIN_KEY` in its Vercel Production environment. The form is prefilled with `portal-prod`, `https://pcssclubs.org/api/auth/callback`, and `https://pcssclubs.org/`. Enter the administrator key, create the client, and copy the new secret immediately. If `portal-prod` already exists, use **Rotate a lost secret**; the old secret works for one hour while you update the portal. The UI runs against the deployed login service's database, so your computer does not need a direct database connection. Stored secrets cannot be revealed.

**Command-line alternative:** use the steps below if the administrator UI is not enabled.

Before running it, check these items:

1. Install Node.js 22 and get a local checkout of the login service on the computer you will use. Mac and Windows both work.
2. Put the login service's production `.env.prod` in the **root of that login service checkout**. It contains the production database connection and other login service settings. This file is Git-ignored, so a fresh checkout will not contain it; transfer it through a secure channel. Do not put it in the portal checkout or commit it.
3. Make sure this computer can connect to the production PostgreSQL database. Moving from Mac to Windows may help with a computer-specific problem, but a firewall or network block can affect both computers.

**Mac Terminal:** replace the example path with the folder where you checked out the login service. After `ls .env.prod`, stop if the file is missing.

```sh
cd /path/to/login-service
ls .env.prod
npm ci
npm run build
node --env-file=.env.prod dist/clients/provision.js provision --client-id portal-prod --display-name "Pioneer Clubs portal" --redirect-uri https://pcssclubs.org/api/auth/callback --logout-uri https://pcssclubs.org/
```

**Windows PowerShell:** replace the example path with your login service folder. `Test-Path .env.prod` must print `True`; stop if it prints `False`.

```powershell
Set-Location "C:\path\to\login-service"
Test-Path .env.prod
npm ci
npm run build
node --env-file=.env.prod dist/clients/provision.js provision --client-id portal-prod --display-name "Pioneer Clubs portal" --redirect-uri https://pcssclubs.org/api/auth/callback --logout-uri https://pcssclubs.org/
```

The last command prints JSON containing `clientId` and `clientSecret`. Copy the **`clientSecret` value**, without quotation marks, into this portal's Vercel **Production** `OIDC_CLIENT_SECRET` variable. You may also put it in the portal's ignored `.env.prod` for local reference; Vercel does not read that file automatically. Never paste the secret into chat, commit it, or put it in a `VITE_` variable. The client ID is `portal-prod` in both the command and the portal configuration below. If the secret is lost, rotate it in the login service and update the portal's Production variable. Do not use `portal-local`, `robotics`, or `local-client-secret` in Production. Keep the exact scheme, hostname, path, and trailing slash shown above. If the public portal uses `www` instead of the apex domain, choose that host consistently for registration, `OIDC_APP_ORIGIN`, and browser visits.

If provisioning reports that `portal-prod` already exists, **do not run the command again**. The existing secret cannot be read from the database; use the login service's client rotation procedure and update the portal's Vercel variable before the old secret expires.

### C. Configure this portal in Vercel

In **this portal's Vercel project → Settings → Environment Variables**, add the following values for **Production**. The example assumes the public portal address is `https://pcssclubs.org`:

| Portal variable | Production value | Where it comes from |
| --- | --- | --- |
| `OIDC_IDENTITY_SOURCE` | `broker` | Fixed value for this integration |
| `OIDC_ISSUER` | `https://auth.pcssclubs.org` | Login service's `AUTH_ORIGIN` and discovery `issuer` |
| `OIDC_CLIENT_ID` | `portal-prod` | Client ID chosen in step B |
| `OIDC_CLIENT_SECRET` | **Generated secret from step B** | Login service's one-time provisioning output; never a Google secret |
| `OIDC_APP_ORIGIN` | `https://pcssclubs.org` | Portal's exact public origin, without a path or trailing slash |
| `OIDC_SESSION_SECRET` | **New random 32-byte base64url value** | Generate separately from the login service's session secret |
| `OIDC_REQUIRED_HOSTED_DOMAIN` | `pioneercss.org` | Require a verified school email for portal membership |
| `OIDC_ALLOWED_EMAILS` | Comma-separated, verified editor emails | Choose approved portal editors; leave empty if none |
| `OIDC_ALLOWED_SUBJECTS` | Comma-separated login-service subject IDs, if used | Optional alternative editor allowlist; old Google subject IDs will not match |

Generate `OIDC_SESSION_SECRET` locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and enter only the output in Vercel. Leave `OIDC_CLIENT_AUTH_METHOD` unset or set it to `post`; the login service uses `client_secret_post`. Remove `OIDC_CLIENT_AUTH_METHOD=basic` if present. Leave `OIDC_EDIT_POLICY` unset unless every permitted account should edit portal pages. Do not copy the old direct-Google client ID or secret into the portal's broker client variables. Do not put any secret in a `VITE_` variable, `vercel.json`, or Git.

Environment variable edits affect new Vercel deployments, so **redeploy the portal** after saving them. Keep the portal's production hostname aligned with `OIDC_APP_ORIGIN`; if `www.pcssclubs.org` is also in use, redirect it to the chosen canonical host before starting login. Existing portal sessions will require users to sign in again after the issuer changes.

### D. Verify the deployed flow

1. Open `https://auth.pcssclubs.org/health/ready` and its `/.well-known/openid-configuration` endpoint. Confirm readiness and the exact issuer above.
2. Open `https://pcssclubs.org/api/auth/session`. Before sign-in, it should report `configured: true` and `authenticated: false`. If it reports `configured: false`, check the portal's Production variables and deployed version.
3. From `https://pcssclubs.org/my`, sign in with a school account. The browser should go to `auth.pcssclubs.org`, then Google if needed, and return through `https://pcssclubs.org/api/auth/callback`. Confirm `/api/auth/session` now reports `authenticated: true` and the expected member or editor role.
4. Check `/editor/home` with an allowed editor and an ordinary member. Test a non-school account, **Use another account**, and sign-out. Sign-out should return to `https://pcssclubs.org/`.

Run `npm run build` before release. Its Production preflight checks required portal variables and HTTPS URL shape when `VERCEL_ENV=production`; it cannot prove the login service is live, Google has the callback, or the portal client was provisioned. Complete the browser checks on the actual Production host.

For staging, use a fixed staging hostname, separate login-service database and credentials, a separately provisioned portal client and secret, and a separate portal session secret. Register that host's exact callback and logout URI. Avoid changing Preview deployment URLs for interactive login.

To roll back, restore the portal's previous direct OIDC issuer, client credentials, and `OIDC_IDENTITY_SOURCE=direct` (or remove that variable), then redeploy. Users must sign in again after switching issuers. Editor subject allowlists must match the active issuer.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `Cannot find module .../pcss-clubs/dist/clients/provision.js` | The command ran in the portal checkout. Change to the **login service** checkout, confirm its `.env.prod` exists there, run `npm run build`, then retry. |
| Production client command times out or reports `ENOTFOUND` | Check that the computer can resolve and reach the production database host. Changing operating systems does not fix a shared network or database access problem. Do not generate a standalone secret without provisioning the client. |
| Production client command says `portal-prod` already exists | Use the login service's client rotation procedure; provisioning is for a new client. Update the portal's Vercel Production secret when rotating. |
| Portal says sign-in is unavailable | Confirm all required `OIDC_*` values are present in the portal runtime and restart it. Check `/api/auth/session` and server logs. |
| Broker says `invalid_client_or_redirect_uri` | Compare the portal's `OIDC_CLIENT_ID`, `OIDC_APP_ORIGIN`, and exact registered `/api/auth/callback` URI, including scheme, host, port, and path. |
| Token exchange fails with `invalid_client` | Check that the portal holds the secret for that exact broker client and uses `client_secret_post`. Rotate a lost secret. |
| Browser returns with expired or failed flow | Check that portal flow cookies survive the browser round trip, the host stays the same, and the flow completes within five minutes. |
| School member is denied | The broker ID token must contain `email_verified=true` and an email at the configured school domain. The broker does not send `hd`. Also check the broker's `AUTH_ALLOWED_EMAIL_DOMAINS`. |
| Former editor is only a member | Recreate `OIDC_ALLOWED_SUBJECTS` using broker subject IDs, or use an approved verified address in `OIDC_ALLOWED_EMAILS`. |
| Logout stops at broker with an error | Register the exact portal root (`https://pcssclubs.org/` or local equivalent) as a broker logout URI for this client. |
| Local discovery or token exchange rejects HTTP | Use `http://localhost:4000`, not a non-local HTTP host. Production requires HTTPS. |

For broker protocol and client operations, use the auth service's own documentation.

For separately deployed club websites, follow [Connect individual club sites to central login](connect-club-sites-to-central-login.md). Portal-owned club pages already use the portal's client and session.
