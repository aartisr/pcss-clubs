# Implementation status

Updated December 20, 2026. This describes the working tree, not a deployed release.

| Area | Current state | Launch gap |
| --- | --- | --- |
| Directory and pages | Public directory, school and club routes, search, saved clubs, weekly preview, Support, and Puck layouts work. Database mode uses bounded public reads. | The two schools and eight clubs are examples; school facts and media need approval. |
| Shared editing | PostgreSQL registry and page-layout stores support drafts, version checks, archive/restore, and administrator publication. Local PostgreSQL works. | Neon, migrations, permissions, publication flags, and rebuild hook need staging and production verification. |
| Sign-in | Server-checked school sessions and separate editor permission exist. | Complete real member/editor/denied-account round trips on each deployed host. |
| Member data | Saved clubs and schedule preview are browser local. Club website requests can be sent through configured email. | Cross-device favorites, verified meetings, and durable request tracking are not implemented. |
| Quality | Build, app tests, function tests, generated-page checks, bundle budget, and local PostgreSQL integration tests pass. | Browser accessibility, deployed latency, backup restore, and end-to-end publication need staging checks. |

**Release decision:** ready for staging validation; not yet approved for production. Keep public indexing and registry publication disabled until content, access, operations, and deployment checks pass. Follow [release gates](environments-and-release.md), [database setup](registry-backend-implementation.md), and the [performance review](modularity-and-performance-review.md).
