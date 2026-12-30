# School governance

Project created by [Aarti S Ravikumar](https://ai-aarti.com/).

**[Return to the main Pioneer Clubs website](https://pcssclubs.org/)** for the portal directory. This page explains the project's review controls and the decisions the school still needs to make before treating its records as official.

## Who can do what?

| Person | Current portal capability |
| --- | --- |
| Visitor | Browse published school and club information. |
| Verified school member | Use My space and saved clubs in the current browser. |
| Approved editor | Prepare school, club, and page drafts. |
| Allowlisted registry administrator | Publish and use protected archive, restore, and import actions. |

Server routes check these permissions on protected writes. School membership alone does not grant editing. A separately hosted club website has its **own** editor permissions; a portal editor does not automatically control it.

## A straightforward review cycle

1. **Confirm facts.** The club and school verify name, advisor, student lead, meeting details, images, and website ownership.
2. **Prepare a draft.** An approved editor updates the registry record or the club page. Saving a draft does not change the public version.
3. **Review and publish.** A school-designated, allowlisted administrator checks the change and publishes when the environment's publication gate is enabled. The software checks the allowlist; it does not require a second person to approve the draft.
4. **Review continuity.** When a mentor or student lead leaves, verify a successor and whether the club is still active. If it is no longer valid, archive the directory record rather than leaving stale information public.
5. **Review the independent site.** Remove departed editors on that site. If the site's approved owner leaves, use administrator-reviewed recovery to transfer its login client; this handoff is currently manual.

The portal supports drafts, publication, and archive/restore. Automatic club-specific portal roles, annual renewal, and automatic suspension after a leader leaves are **not yet implemented**. Those need a school policy and further implementation before they can be promised as automatic safeguards.

The [release checklist](https://github.com/aartisr/pcss-clubs/blob/main/docs/environments-and-release.md) covers content approval, sign-in tests, database recovery, accessibility, and public indexing.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
