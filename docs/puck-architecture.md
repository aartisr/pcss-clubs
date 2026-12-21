# Puck pages

Home, campus, credits, and club pages use the same Puck page model. `src/puck/pageModel.ts` defines page references, default layouts, and required blocks; `src/puck/puck.config.tsx` defines editable fields. Public routes use `PublicPageRenderer` so they do not load the editor runtime. `/editor/*` requires server-confirmed editor access.

| Page | Public route | Editor route |
| --- | --- | --- |
| Home | `/` | `/editor/home` |
| Campus | `/campus/:campusSlug` | `/editor/campus/:campusSlug` |
| Credits | `/credits` | `/editor/credits` |
| Club | `/sites/:campusSlug/:clubSlug` | `/editor/:campusSlug/:clubSlug` |

The directory block edits presentation, card order, and hidden IDs; club facts stay in the registry. Search and filters use the resulting visible list. The ordering field searches the registry and renders 40 rows initially. A club's customized page is edited separately from its registry record.

In browser mode, layouts save locally for compatibility. In database mode, `PageLayoutClient` sends versioned drafts to `/api/registry-layout`; public visitors read published layouts. Puck's **Publish** saves a shared draft. An administrator's **Publish public page** action updates the public version when the publication gate is enabled. Reset clears the draft without replacing the last published version. See [backend setup](registry-backend-implementation.md).

To add a page type, extend `PageReference`, paths, defaults, and validation in `pageModel.ts`; register its blocks in `puck.config.tsx`; add public and editor routes, generated HTML, and renderer parity tests. Run `npm run build`, then exercise editor drag and drop on a staging browser.
