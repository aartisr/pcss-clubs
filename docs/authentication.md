# Sign-in and permissions

The portal supports a shared OIDC broker (`OIDC_IDENTITY_SOURCE=broker`) and a direct provider (`direct`) for compatibility. Use [central login setup](central-login-setup.md) for the current broker procedure. Each environment needs its own confidential client, exact `/api/auth/callback` URI, `OIDC_APP_ORIGIN`, and session secret. Keep credentials in server environment variables, never `VITE_` variables.

The known `auth.pcssclubs.org` issuer always uses broker request parameters, even if an older deployment omits or mis-scopes `OIDC_IDENTITY_SOURCE`. Set the variable to `broker` in Vercel anyway and redeploy after changes. Direct-provider mode remains available for other issuers.

| Person | Access |
| --- | --- |
| Visitor | Public directory, pages, and Support without sign-in |
| Verified school member | My space, browser-local saved clubs and schedule preview, and club website requests when email is configured |
| Approved editor | Member access plus protected Puck and registry editing |
| Registry administrator | Editor access plus publish, archive/restore, and import operations when explicitly allowlisted |

`/api/auth/session` reports server-derived role and capabilities. The server checks school membership separately from `OIDC_ALLOWED_SUBJECTS` and `OIDC_ALLOWED_EMAILS`. `OIDC_REGISTRY_ADMIN_SUBJECTS` is a further allowlist for database administration. `OIDC_EDIT_POLICY=authenticated` grants editor access to every accepted account and should be used only when that is the intended policy.

The flow uses Authorization Code with PKCE, state, nonce, validated identity claims, and an encrypted HttpOnly session cookie. Protected writes require server permission; hiding a client button does not grant or revoke access. Sign-out clears the portal session. Switching accounts asks the broker or provider to show account choice; the portal cannot control provider-hosted prompts.

## Deployed checks

1. Confirm the exact host and callback in the broker and portal. A `www` to apex redirect must agree with `OIDC_APP_ORIGIN`; avoid competing redirects.
2. Confirm `/api/auth/session` returns JSON with `configured: true`. A `configured: false` response means required OIDC settings are missing. An origin mismatch means the request host differs from `OIDC_APP_ORIGIN`.
3. Test a member, editor, denied account, sign-out, account switch, expired flow, and a direct editor URL on the deployed host. Check a draft save and an unauthorized write request.
4. After changing Vercel environment values, redeploy. A dashboard edit does not update an already running deployment. For `invalid_client` at token exchange, compare the client ID and current secret from the same broker client and its token authentication method; do not weaken state or nonce checks.

Real browser and accessibility checks remain release gates. See [release checklist](environments-and-release.md) and [current status](implementation-status.md).
