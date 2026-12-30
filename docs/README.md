# Documentation

Start with [architecture](architecture.md) for the product and component map, then [current status and release](environments-and-release.md) for what is still required before launch.

These guides describe repository behavior and intended operating procedures, not proof that the school has approved the content or that a particular deployment, account, DNS record, database, or email provider is working. The portal code was checked against this repository on 2026-12-30. Cross-repository login and Robotics instructions were compared with `pcssclubs-auth` main commit `2e62b97` and `pcss-robotics` main commit `98c8cc3`; those projects may change independently. Before using a command or publishing a claim, verify its current version and test it in the target environment. External provider limits and dashboard steps can also change; follow the linked provider documentation and inspect the current account settings.

The [main website](https://pcssclubs.org/) hosts the club directory. The [GitHub Pages guide](https://aartisr.github.io/pcss-clubs/) and [project wiki](https://github.com/aartisr/pcss-clubs/wiki) introduce the repository and link back to it. Their source lives in `pages/` and `wiki/`; `.github/workflows/pages.yml` publishes the Pages guide from `main`.

To update the wiki after editing `wiki/*.md`, run `bash scripts/publish-wiki.sh` with GitHub push access. It copies the tracked pages to the separate wiki repository and leaves unrelated wiki pages alone. GitHub Pages updates automatically when `pages/` changes reach `main`.

| Task | Guide |
| --- | --- |
| PostgreSQL, Neon, migrations, registry API, and publication | [Registry backend](registry-backend-implementation.md) |
| Portal sign-in, permissions, and broker configuration | [Central login setup](central-login-setup.md) |
| Independent club login and directory links | [Club site integration](connect-club-sites-to-central-login.md) |
| Club website request email | [Email provider setup](email-provider-setup.md) |
| Staging, production, and recovery checks | [Environments and release](environments-and-release.md) |
| School administration proposal | [Email draft](email.md) |

The architecture guide includes the current data model, Puck page routes, interaction feedback, and performance boundaries. Operational guides describe implemented routes and settings; the superseded database proposal and dated audit pages have been retired.
