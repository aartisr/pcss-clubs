# Action feedback audit

Updated 2026-12-22. Scope: every interactive route and shared action in `src/pages` and `src/components`.

## Standard

1. A request changes its own control immediately: a specific verb such as **Saving changes…**, a small activity indicator, and a disabled duplicate action. Keep form values visible.
2. The outcome appears beside the action. A success names what happened and where it was saved; a failure says what failed and leaves the input available for correction or retry.
3. A persistent live region announces pending and successful outcomes politely. Errors use an alert. Do not move focus for routine results. Keep progress text meaningful without inventing a percentage.
4. For a long form, place feedback at the submit button or in a sticky footer. A message at the top alone is invisible to someone working at the bottom.
5. Instant local toggles use the changed control state as confirmation. Loading reads use a nearby status or skeleton; navigation links rely on the destination state.

This follows [Nielsen Norman Group’s visibility of system status guidance](https://www.nngroup.com/articles/visibility-system-status/), its [progress indicator research](https://www.nngroup.com/articles/progress-indicators/), [WCAG 4.1.3 status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages), [Atlassian’s guidance on inline messages](https://atlassian.design/foundations/content/designing-messages/), and the [GOV.UK error summary guidance](https://design-system.service.gov.uk/components/error-summary/). These sources favor clear, local, persistent feedback over a generic transient toast for an action that the user is still working on.

## Route and action inventory

| Surface | Executed action | Feedback |
| --- | --- | --- |
| Home and campus directory | Search and filter clubs | Results update immediately; paged reads show “Finding clubs…” and an error when they fail. |
| Home and campus directory | Save a club for later | The button switches to “Saved”; browser storage failure appears near the directory. |
| Club page | Save a club for later | The button switches to “Saved for later”; browser storage failure appears beside it. External website availability shows checking or unavailable state. |
| My space, My clubs, My schedule | Remove a saved club | The club disappears from the saved list and schedule immediately; browser storage failure is shown. No network wait is involved. |
| `/editor` | Open a page or directory manager | Route loading is shown until the editor loads. |
| Home, credits, campus, and club visual editors | Save draft, publish, reset, import | The toolbar shows **Save draft** and **Publish to site** together. Publishing is disabled with an explanation unless the environment permits it and the editor is an administrator. Publishing confirms the page name. The status strip reports unsaved edits and access. A fixed result stays visible after a request; duplicate actions are disabled while it runs. More actions contains only layout utilities. |
| Directory manager | Save a school or club | “Saving changes…” appears on the button and a pending/success/error message stays immediately below the form action. |
| Directory manager | Publish, archive, restore, reset local data | The active control and nearby status name the operation. Archive uses a named confirmation and restore path. The drawer stays open during the request. |
| Add club, add school | Submit | The fixed footer shows a pending indicator and validation or server errors. The drawer closes after confirmed creation. |
| More tools | Clone, move, import, migrate layouts | The fixed footer shows pending and outcome; duplicate actions and drawer dismissal are blocked while the request runs. |
| Support Center | Send club website request | The button and adjacent live status show sending; the result includes a reference or an actionable error. |
| Account menu and access screens | Sign in or out | Sign in controls show checking; sign out shows progress and an inline failure if needed. Successful sign out changes the account UI. |
| Public content, legal, credits, support answers | Navigation and disclosure | Immediate navigation/expanded state; no mutation indicator needed. |

`ActionFeedback` is the shared visual and accessible result component. `busyAction` or `pendingAction` stays local to the action owner so one task cannot label a different button as busy.

## Editor publication language

**Save draft** persists the editable version and leaves the public page as it was. **Publish to site** saves the current edits and then sends that version to the public site. The publish button stays visible but disabled when the environment gate or administrator permission is missing; its reason appears in the status strip and draft-save result. The credits hint describes only where its fields are found, without implying that a hidden menu contains publication controls.

This follows the separate **Save Draft** and **Publish** states in [WordPress](https://wordpress.org/documentation/article/post-status/), [Contentful's draft and published entry states](https://www.contentful.com/help/content-and-entries/), and [Sanity's draft and published document model](https://www.sanity.io/docs/content-lake/drafts-and-versions). WordPress changes the action to **Submit for Review** when an editor lacks publication permission; this app has no review submission workflow, so it identifies the administrator boundary without offering an action that does not exist.
