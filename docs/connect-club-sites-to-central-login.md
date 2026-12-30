# Connect individual club sites to central login

This guide is for a club with its **own website and deployment**. It explains how that site signs people in through the shared login service while keeping its own member, editor, and publishing permissions. The PCSS II Robotics domain is used as an example.

If a club only has a page at `/sites/<campus>/<club>` **inside this portal**, there is no new broker client to create. That page uses the portal's login and editor permissions. A directory listing or a link from the portal to an independent site does not connect the site's login; the independent site must follow the steps below.

## The three roles

| Component | Owns | Does not own |
| --- | --- | --- |
| School identity provider (for example, Google Workspace) | School account authentication | Individual club editor permissions |
| Shared login broker | One central sign-in session, downstream client registrations, authorization codes, signed ID tokens | Club pages, team data, club editor lists |
| Each club website | Its own host-only session, Team/member rules, editor and publishing checks | The school's upstream Google client secret |

The browser goes **club → broker → school provider → broker → club**. When a user already has a broker session, another club can receive a new one-time code without asking for credentials again. This is shared sign-in, not shared application cookies or shared edit access. The broker cannot grant Puck access just because a user authenticated.

## 1. Assign one client per independent site and environment

Use a stable HTTPS origin for each deployed site. Confirm DNS and actual deployment hosts before provisioning.

| Site and environment | Client ID | Site origin | Exact callback | Exact logout return |
| --- | --- | --- | --- | --- |
| Portal production | `portal-prod` | `https://pcssclubs.org` | `https://pcssclubs.org/api/auth/callback` | `https://pcssclubs.org/` |
| PCSS II Robotics production | Assigned when the approved owner requests credentials | `https://pcssii.robotics.pcssclubs.org` | `https://pcssii.robotics.pcssclubs.org/api/auth/callback` | `https://pcssii.robotics.pcssclubs.org/` |
| Robotics local (default port) | `robotics-local` | `http://localhost:3010` | `http://localhost:3010/api/auth/callback` | `http://localhost:3010/` |
| Portal local (default port) | `portal-local` | `http://localhost:3000` | `http://localhost:3000/api/auth/callback` | `http://localhost:3000/` |

The local IDs are examples; the ID used in the app must equal its registered ID. The production owner workflow assigns a unique club ID after request. Each client gets a **different generated secret**. Reuse neither the broker's Google credentials nor another club's client secret. Keep staging separate from production. Do not register changing preview URLs or wildcard callbacks.

The broker's **upstream** callback (`https://auth.pcssclubs.org/callback`, or `http://localhost:4000/callback`) is registered once with the school provider for the broker. Each club's `/api/auth/callback` is registered **with the broker**, not with Google.

## 2. Register the club with the broker

**Club-owner workflow for Production:** sign in to the portal with a verified school account, then use **Support → Manage club sign-in credentials** or open `https://auth.pcssclubs.org/clubs/credentials`. Enter the club name, campus, advisor school email, exact callback, and logout URLs. A different verified school account with the separate administrator key reviews the club approval and hostname ownership in the login service's Lab. After approval, return with the same owner account and select **Create my client and show secret**. The login service assigns a client ID and shows the secret once. Store both in the club site's server-side Production environment. The owner can rotate a lost secret from the same page; the old secret remains valid for one hour.

The request page shows status, but it does not send email notifications. Club owners should return to the page to check their request, and administrators should check the Lab's pending request list regularly.

1. **Owner:** Request a client only after the club has an approved website hostname under `pcssclubs.org`. The callback and logout URLs must use that same HTTPS host. The request appears on the owner page as **Awaiting administrator review**.
2. **Reviewer:** Sign in to the portal with a separate verified school account. Open the login service's `/lab`, unlock it with the Lab access key, then open **Review club-owner credential requests**. Enter the separate administrator key to see pending requests. Confirm the club and advisor through the school's process and verify control of the requested DNS and hosting configuration. Enter the request ID and check the verification box before approving. The requester cannot approve their own request.
3. **Owner:** Return to `/clubs/credentials` with the same account. After approval, select **Create my client and show secret**, copy both values, and set them on the club site's server. The value is shown only on that response. If lost, rotate it from the same owner page and update the site within one hour.

The login service retains a record binding the claimed client to the approved owner account and records review and rotation events. Changing the owner requires the site team's separate recovery process; do not share school accounts. The site's own editor list remains independent of this credential workflow.

The **administrator command-line alternative** requires `AUTH_STORAGE=postgres`, its `DATABASE_URL`, and completed migrations. Run it from the auth-service checkout with the settings for the **same environment** where the club will run:

```sh
npm run db:migrate
npm run client:provision -- \
  --client-id robotics-prod \
  --display-name "PCSS II Robotics" \
  --redirect-uri https://pcssii.robotics.pcssclubs.org/api/auth/callback \
  --logout-uri https://pcssii.robotics.pcssclubs.org/
```

Change the ID, name, and URLs for each additional club. For a local PostgreSQL test, use the local row from the table instead. The command prints `clientSecret` **once**. Save it in that club site's server-side secret store; do not put it in Git, a `VITE_` variable, browser code, or the portal's environment. If the secret is lost, rotate it with `npm run client:rotate -- --client-id robotics-prod` and update the club deployment.

If that client ID is already registered, do not run provisioning again under the same ID. Confirm its registered URLs and use its existing saved secret, or rotate the secret through the broker's CLI. The ID in the table is a suggested name, not a broker-required literal.

The broker's memory store has development fixtures for `robotics` at localhost:3000 and `robotics-3010` at localhost:3010. They are fixed local test clients, not a way to provision new clients; their secrets must never be deployed. Use PostgreSQL and separately provisioned clients for a repeatable two-site setup or any shared environment. Do not assume a particular ignored `.env.local` exists or contains the correct credentials on another computer.

For a **two-site local test**, run the broker with a local PostgreSQL database, then register both clients:

```sh
npm run client:provision -- \
  --client-id robotics-local --display-name "Robotics local" \
  --redirect-uri http://localhost:3010/api/auth/callback \
  --logout-uri http://localhost:3010/

npm run client:provision -- \
  --client-id portal-local --display-name "Portal local" \
  --redirect-uri http://localhost:3000/api/auth/callback \
  --logout-uri http://localhost:3000/
```

Save each printed secret with its matching site. Run Robotics on its default port 3010, the portal on its default port 3000, and the broker on port 4000. Set each app's local client ID, secret, and `OIDC_APP_ORIGIN` to match its registered callback. The current Robotics code already supports broker mode; set its `OIDC_IDENTITY_SOURCE=broker` and `OIDC_REQUIRED_EMAIL_DOMAIN` as described in its own authentication guide.

## 3. Adapt the club application's sign-in code

A club with no authentication code needs server-side routes equivalent to `/api/auth/start`, `/api/auth/callback`, `/api/auth/session`, and `/api/auth/logout`. The browser must never exchange codes using a client secret. The app server must:

1. Read broker discovery from `${OIDC_ISSUER}/.well-known/openid-configuration`. Use the broker's `/authorize`, `/oauth/token`, and JWKS endpoints. For localhost HTTP only, configure the OIDC library to allow insecure discovery and token requests. Require HTTPS everywhere else.
2. On sign-in, generate a fresh PKCE S256 verifier/challenge, state, and nonce; save the verifier, state, nonce, expiry, and same-site return path in an HttpOnly flow cookie or server store. Send `response_type=code`, `scope=openid profile email`, the exact registered `redirect_uri`, and the club's client ID to the broker.
3. On callback, require matching state and an unexpired flow. Exchange the one-time code **server-side** with the verifier, club client ID, and club client secret using `client_secret_post`. Validate the ID token signature against the broker's JWKS and check issuer, audience (the club client ID), expiry, and nonce. Do not treat a decoded but unverified JWT as a login.
4. Create the club's own encrypted, HttpOnly, host-only session cookie from the validated identity. Check that cookie and the requested permission on every protected server endpoint. Public club pages may stay public.
5. For account switching, send `prompt=login` to the broker. Its `/authorize` rejects `prompt=select_account`.
6. For **Sign out of this club**, clear only the club's session and flow cookies. Leave the broker session active so the user can move between the portal and other clubs. If you offer a separate **Sign out of shared school login** action, send the browser to the broker's registered GET `/logout` URL; a server-side fetch cannot clear the broker's browser cookie. Broker logout does not automatically clear other clubs' local cookies.

The broker issues `sub`, `name` when available, and `email` plus `email_verified` when the email scope is requested. It **does not issue Google's `hd` claim**. To restrict a club to school members, check `email_verified === true` and that the email ends with `@pioneercss.org` (or the approved school domain), and consider also setting `AUTH_ALLOWED_EMAIL_DOMAINS` on the broker. Treat the broker's `sub` as a **new identifier**; old Google subject IDs will not match. The current Robotics application grants editor access through an explicit verified-email allowlist. Another club application could implement a broker-subject allowlist, but it must enforce that server-side. Never set an open edit policy merely to make member login work.

## 4. Set the club site's environment variables

For the Robotics production example, add these **server-side** values to its deployment environment after its code has been adapted:

```dotenv
OIDC_IDENTITY_SOURCE=broker
OIDC_ISSUER=https://auth.pcssclubs.org
OIDC_CLIENT_ID=<client ID shown when the approved owner claims credentials>
OIDC_CLIENT_SECRET=<secret shown once when the approved owner claims credentials>
OIDC_APP_ORIGIN=https://pcssii.robotics.pcssclubs.org
OIDC_SESSION_SECRET=<new 32-byte base64url secret for this site>
OIDC_ALLOWED_EMAILS=<approved Robotics editor email addresses>
OIDC_REQUIRED_EMAIL_DOMAIN=pioneercss.org
```

The current Robotics code implements `OIDC_REQUIRED_EMAIL_DOMAIN` and the verified-email check. Another club app must implement an equivalent server-side check before relying on that setting. If a club app currently requires Google's `hd` claim, adapt that check for broker mode: broker tokens do not contain `hd`. The exact variable name can differ for another club app; the server-side check matters.

Generate a separate `OIDC_SESSION_SECRET` for every site and environment:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Never copy the broker's `AUTH_SESSION_SECRET` into a club. The club does not need `UPSTREAM_OIDC_CLIENT_ID` or `UPSTREAM_OIDC_CLIENT_SECRET`.

## 5. Adapt an existing club application

If a club application currently signs in directly to an upstream issuer, **changing environment variables alone will not connect it to the broker**. Adapt its server-side authentication, browser session handling, deployment configuration, documentation, and tests:

| Area | Required change |
| --- | --- |
| Server configuration | Add a broker mode. Allow `http://localhost:4000` only for local development. Keep HTTPS for production. Use `client_secret_post`. |
| OIDC discovery | For localhost broker HTTP, pass `execute: [oidc.allowInsecureRequests]` to `oidc.discovery(...)`. Keep normal HTTPS discovery in production. |
| Sign-in start | Use `prompt=login` for “Use another account.” Keep state, nonce, PKCE, and exact callback handling. |
| Identity and session | In broker mode, require a verified email at the configured school domain instead of `hd`. Preserve a distinct editor allowlist. Check member and editor permissions on server routes. |
| Sign-in transition | Keep the page inert while checking the club session and completing a silent broker check. Show one centered, labeled loading indicator over a dimmed page; release the public page on success or a bounded failure. Server routes must still enforce access. |
| Logout | Make ordinary club sign-out local. Reserve broker GET `/logout` for a clearly separate shared sign-out action. |
| Environment example, documentation, tests | Document broker settings and test broker tokens without `hd`, editor versus member, denied email, account switch, local sign-out, and any separate shared sign-out. |

For the core school-membership condition, use the **validated** ID-token claims already returned by `openid-client`. A broker-mode check can be expressed as:

```ts
const schoolEmail = Boolean(
  identity.emailVerified &&
  identity.email?.toLowerCase().endsWith(`@${config.requiredEmailDomain}`)
);
```

For a new club app, add `requiredEmailDomain` to its configuration and read it from `OIDC_REQUIRED_EMAIL_DOMAIN`. Check it during the callback **and** when reading a stored session, so a stale cookie cannot bypass a changed policy. This check establishes school membership; editor permission still requires a separate server-side allowlist. Robotics currently uses verified email addresses for that list. The broker's own `AUTH_ALLOWED_EMAIL_DOMAINS` is a second boundary, not a substitute for a club's authorization checks.

When building the account-switch authorization URL, send `prompt: 'login'` in broker mode. For local HTTP discovery with `openid-client` v6, the relevant call is:

```ts
const client = await oidc.discovery(
  new URL(config.issuer), config.clientId, config.clientSecret,
  oidc.ClientSecretPost(config.clientSecret),
  config.issuer.startsWith('http://localhost:')
    ? { execute: [oidc.allowInsecureRequests] }
    : undefined
);
```

Only allow `http://localhost` or `http://127.0.0.1` in the configuration validator. An ordinary club logout POST should clear the club's cookies and return `{ "ok": true }`; the browser should refresh its local session state. Suppress automatic SSO immediately after that explicit local sign-out so the user does not sign right back in. A new portal link or explicit sign-in can start another broker check. Keep the club's same-origin POST check so another site cannot trigger local logout.

Retain Authorization Code, PKCE, state, and nonce checks in any existing club application. Require the intended school-membership and editor permissions on both browser sessions and protected club API routes. The portal and each club have separate session cookies and editor lists.

For a two-site local test using default ports, run Robotics on 3010 and this portal on 3000. Register **both** exact local callbacks against distinct PostgreSQL broker clients. Run the broker on 4000.

## 6. Verify each club before switching production traffic

1. Check broker `/health/ready`, discovery issuer, and JWKS on the target environment. A health response alone does not verify an upstream browser login.
2. On the club site, call `/api/auth/session` before login; expect `configured: true`, `authenticated: false`. Sign in from a private browser window and verify the browser returns to that club's callback, then to the intended page.
3. Verify a school member can see only the member content intended for that club. Verify an allowed editor can open and publish through Puck. Verify an ordinary member cannot publish even by calling the server endpoint directly. Verify an outside-domain or unverified account is denied when school membership is required.
4. Open the Robotics website from the portal while signed in. The portal link requests a fresh broker check; when the browser still has a broker session, Robotics should sign in as the same school account without a second click or credential prompt. It must still create its **own** session and apply its own permissions. Repeat with an existing Robotics session for a different account to confirm the link resyncs the identity when the broker session is active. **Sign out of Robotics** now ends only its local session; return from the portal to confirm automatic sign-in works again. Sign out on Pioneer Clubs to end the shared broker session. Signing into one club must not grant editing in another.
5. Check account switching, wrong or expired state, an incorrect registered callback, a reused authorization code, and local sign-out. The broker session should remain active after local club sign-out. If you add a separate shared sign-out action, verify it clears the broker session; another club's existing local cookie may remain until that club signs out or its session expires.
6. While the site checks its session or redirects to the broker, confirm that a centered status indicator is visible and the underlying page cannot be clicked or reached with Tab or site keyboard shortcuts. Confirm the gate clears after success, a signed-out result, or a bounded failure.
7. Run the club repository's lint, tests, and build, then deploy with its production broker client ID and secret. Keep the old direct-provider settings available for rollback; switching issuers invalidates old app sessions and requires users to sign in again.

## Common failures

| Symptom | Likely cause |
| --- | --- |
| `invalid_client_or_redirect_uri` from broker | Wrong club client ID or callback; compare scheme, host, port, path, and trailing slash with registration. |
| `invalid_client` at token exchange | Wrong client secret, client ID/secret pair, or token auth method. The broker supports `client_secret_post`. |
| Broker rejects account switch | Club still sends `prompt=select_account`; use `prompt=login`. |
| Club denies every school member | Club still requires Google's `hd` claim. Check the broker's verified email domain instead. |
| Club can log in but cannot edit | In Robotics, check that the verified email is in `OIDC_ALLOWED_EMAILS`. Other club apps must check whichever server-side editor allowlist they implement. |
| Local logout immediately signs the user back in | Suppress the club's automatic broker check after an explicit local sign-out. A later portal link or explicit sign-in can bypass that suppression. |
| Shared logout returns an error | The club root is missing from the broker client's registered logout URIs, or it differs by scheme/host/trailing slash. |
| Local broker rejects HTTP issuer | Club's OIDC library still enforces HTTPS for localhost; enable its documented local-only insecure-request option. |

See [portal broker setup](central-login-setup.md). A directory link to an independent site does not configure that site's login.

## Directory links to independent sites

The directory card and club page use the same opt-in configuration in `src/data/externalClubSites.ts`. Add a record keyed by public campus and club slugs, such as `pcss2/robotics`, with an approved production URL and, when applicable, a staging URL. Clubs without a record have no website action. Database UUIDs and legacy IDs do not affect the lookup.

On `staging.pcssclubs.org` and its subdomains, the portal chooses the staging URL; elsewhere it chooses the production URL. Both link locations use the same destination and add `?sso=1` for the club site's sign-in handoff. The action stays disabled while the portal checks availability or when the destination cannot be reached. `/api/club-site-status?siteKey=pcss2%2Frobotics` fetches only configured URLs, follows no redirects, and requires a successful HTML response within three seconds; a result may be cached for one minute.

For PCSS II Robotics, configure DNS and HTTPS for both `pcssii.robotics.pcssclubs.org` and `pcssii.robotics.staging.pcssclubs.org` on the club site's hosting project. Check the status endpoint on each portal hostname; `status: available` means the corresponding link can activate. A working link does not establish club login by itself; the club still needs the dedicated broker client and site-side flow described above.
