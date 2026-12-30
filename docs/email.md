# Email to school administration: Pioneer Clubs

**Subject:** A school-governed home for student clubs, with one secure sign-in

Dear School Administration,

Student clubs are most valuable when students can discover them, join them, and keep them active as leaders graduate or advisors change. Today, those tasks can become scattered across separate websites, informal lists, and individual accounts. I am proposing **Pioneer Clubs** as a school-governed directory and publishing system, paired with a shared sign-in service that can also serve clubs with their own websites.

The proposed process gives the school a clear point of control without requiring the school to write every club update. Administration would decide which clubs appear in the official directory and which information becomes public. Approved editors prepare club records and pages as drafts; an allowlisted registry administrator can publish them. The software does not require a second reviewer, so the school would need to assign and enforce that review responsibility. Students and mentors can maintain a club's independent website, while that website applies its own editor permissions. A school account identifies a person; it does not automatically authorize that person to edit or publish a club.

## The design in one view

```mermaid
flowchart LR
  A[Students and families] --> B[Pioneer Clubs directory]
  B --> C[School-approved club pages]
  B --> D[Approved independent club sites]
  E[School administration] -->|reviews and publishes| B
  F[Student and mentor editors] -->|prepare club content| C
  F -->|maintain their own site| D
  G[Shared school sign-in] -->|verifies identity| B
  G -->|verifies identity| D
```

This creates one trustworthy place to find clubs, including those that do not need a separate website. Clubs that do have a website can receive a directory link to it. The link appears only for a configured club site and is checked for availability. The directory and the independent site remain separate deployments, so a club can develop its own content and tools without becoming the school's identity provider.

## One identity system, distinct permissions

The shared login service (`pcssclubs-auth`) connects to the school's identity provider and gives the portal and each approved club site its **own client registration**. Students use their school accounts across sites. A returning student with an active shared login may reach another club without entering credentials again. Each site creates its own session and decides what that person may do there.

```mermaid
flowchart TB
  IDP[School identity provider] --> AUTH[Shared login service<br/>auth.pcssclubs.org]
  AUTH -->|portal client| PORTAL[Pioneer Clubs portal<br/>directory and registry]
  AUTH -->|club client A| ROBOTICS[PCSS II Robotics site]
  AUTH -->|club client B| FUTURE[Another approved club site]
  PORTAL --> REG[(School and club registry<br/>published records and drafts)]
  ROBOTICS --> RULES_A[Robotics member and editor rules]
  FUTURE --> RULES_B[That club's member and editor rules]
```

This separation is important. The school can approve a person to edit the central registry without granting that person control over Robotics. Robotics can authorize its own student leaders and mentor as editors without giving them authority to publish other clubs in the central directory. Public visitors can browse approved club information without signing in. The portal's server checks editor and administrator permissions on protected actions; the Robotics site separately checks its editor allowlist on its protected actions.

## How an independent club site joins safely

An approved club owner requests credentials for a fixed club hostname and exact sign-in callback. A **different** verified school account reviews the club, advisor, requester, and hostname in the login service's Lab. After approval, the owner claims a generated client ID and a secret shown once. That secret goes only into the club site's server-side deployment settings. It is never placed in public browser code, the directory, or another club's settings. The Lab can check the registration and simulate sign-in before the actual club site is tested.

For a school-operated setup, an authorized administrator can also create the club client and generate its secret directly in the Lab after completing the same approval and hostname checks. The Lab's administrator key is separate from the club's client secret and should remain with the school. In either route, the club receives a unique credential; no club receives the school's upstream identity-provider secret.

```mermaid
flowchart LR
  OWNER[Club owner requests<br/>approved site URLs] --> REVIEW[School reviewer verifies<br/>club, advisor, and hostname]
  REVIEW -->|approve| CLAIM[Owner claims unique<br/>client ID and secret]
  CLAIM --> DEPLOY[Club stores secret<br/>on its server]
  DEPLOY --> TEST[Lab check and real<br/>club sign-in test]
  REVIEW -->|deny| STOP[No client issued]
```

Each club and each environment receives a distinct credential. The broker validates exact callback URLs, uses one-time authorization codes, and issues signed identity tokens; the club site validates those tokens before creating its own session. A lost secret can be rotated. The broker also supports disabling a client through an administrator operation. These controls let the school connect additional club sites through a repeatable review process instead of creating a new school identity integration for each one.

## Governance when a leader or mentor leaves

The directory is an official school record, so an organizer's departure should trigger a review rather than leave an orphaned public club. I propose a simple annual and event-driven process: verify the current mentor and student leader, name a successor, review the club's content and website ownership, and decide whether to keep it published. If no approved successor or mentor remains, administration can archive the directory record while preserving its history for possible restoration. For an independent site, the site team should also remove the departed person's editor access, transfer ownership through an administrator-reviewed recovery process, and disable its login client if the site is no longer approved.

The current portal supports draft, publish, archive, and restore actions with server-checked administrator permissions. The auth service supports client disablement. **Automated club-specific portal roles, automatic successor transfer, and automatic suspension when a mentor leaves are not yet implemented**; they should be school policy requirements for a broader rollout. The current club-owner credential workflow binds a claimed client to one owner account, so owner transfer presently requires manual, administrator-reviewed recovery. I would not present that handoff as automatic.

## What the school gains

- **A dependable directory:** students and families can find approved clubs in one place, whether a club uses a portal page or an independent site.
- **School oversight with student ownership:** school administrators control official publication; student and mentor teams can prepare content and manage an approved independent site.
- **A smaller identity burden:** one shared login service integrates with the school identity provider, while each website receives a separate, revocable client credential and keeps its own permissions.
- **Continuity:** drafts, publication controls, archiving, and documented owner recovery make transitions manageable when leaders or mentors change.
- **A repeatable path for growth:** a new club website follows the same request, review, credential, and test sequence as Robotics rather than inventing a new sign-in system.

I am asking for authorization to run a **limited school-reviewed pilot**: confirm the official club and advisor information, designate registry publishers and credential reviewers, approve the first independent club website and its hostname, and test member, editor, denied-user, publication, and handoff scenarios in staging. Before public launch, we should also verify deployed sign-in, backup recovery, accessibility, content approval, and the school's policy for annual club renewal. That gives administration evidence of both usability and control before expanding to more clubs.

I would welcome a meeting to walk through the diagrams and agree on the approval and continuity policy.

Sincerely,  
[Name]

---

*Preparation note: Mermaid diagrams render in Markdown viewers that support Mermaid. Export them as images or a PDF before pasting this email into a mail client. The diagrams describe the intended governance model; deployment and school approval must be verified before making operational claims externally.*
