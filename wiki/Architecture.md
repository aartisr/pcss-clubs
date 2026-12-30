# Architecture

Project created by [Aarti S Ravikumar](https://ai-aarti.com/).

**[Visit the main Pioneer Clubs website](https://pcssclubs.org/)** to browse clubs. The wiki describes how the project is organized.

```text
School identity provider
        │
        ▼
Shared login service ───► Pioneer Clubs portal ───► PostgreSQL registry
        │                    │                         (drafts and published records)
        │                    └──► Public directory and club pages
        └───────────────► Approved independent club websites
```

- **Portal:** public discovery, school and club records, Puck page drafts, and publication controls.
- **Shared login service:** verifies school identity and issues each approved application its own client credentials.
- **Independent club sites:** maintain their own content, sessions, and editor lists. Signing in does not automatically grant editing rights.
- **Storage:** local PostgreSQL or Neon in database mode. Browser mode and saved-club lists use local browser storage.

## What happens when someone signs in?

1. A site sends the browser to the shared login service with its own registered client ID and callback.
2. The login service uses the school identity provider when needed and returns a one-time code to that exact site.
3. The site exchanges the code on its server, validates the signed identity, and creates its **own** session.
4. The site checks its own permissions when someone requests a protected action. The portal and each club website can make different editor decisions for the same school account.

The portal and club websites do not share application cookies or client secrets. A club site with an active shared login may complete a fresh sign-in without asking for credentials again, but it still creates its own session.

## How a club update becomes public

```text
Approved editor saves a draft
            ↓
Allowlisted registry administrator decides whether to publish
            ↓
Published registry/page version reaches the public site
```

In database mode, the registry and Puck layouts keep draft and public versions separate. Publication is gated by administrator permission and environment settings. Generated public pages are rebuilt after publication, so a completed database write may precede the refreshed static page. A failed rebuild needs an administrator retry.

Only published registry records and page layouts appear publicly in database mode. Server endpoints require an allowlisted administrator for publication, but the portal does not enforce a separate second reviewer. School review is an operating process to establish before launch. The detailed [architecture guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/architecture.md) and [release guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/environments-and-release.md) describe current limits and remaining verification.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
