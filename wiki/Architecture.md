# Architecture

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

Only published registry records and page layouts appear publicly in database mode. A registry administrator must approve publication; server endpoints enforce the permissions. The detailed [architecture guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/architecture.md) and [release guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/environments-and-release.md) describe current limits and remaining verification.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
