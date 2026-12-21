# Pioneer Clubs at a glance

Pioneer Clubs lets visitors discover schools and clubs, school members save a personal list, and approved editors prepare page and directory updates. The checked-in records are examples awaiting school verification. The site remains in development and is not yet cleared for production publication.

```mermaid
flowchart LR
  Visitor --> Public[Directory and club pages]
  Member[School member] --> Personal[My space and requests]
  Editor[Approved editor] --> Drafts[Registry and Puck drafts]
  Drafts --> Review[School review and administrator publication]
  Review --> Public
```

The database mode stores school and club records and Puck drafts in PostgreSQL locally and is designed for Neon in production. Public readers see published content; editors can work on drafts. Saved clubs remain in the member's browser, and request email is not a durable ticket system. Browser-local registry and page edits remain as a compatibility mode.

Before a public launch, the school needs to approve club facts, media, credits, and content ownership. The delivery team needs to verify production sign-in, Neon migrations and backup recovery, publication and rebuild, accessibility, email delivery, and deployed performance. See [implementation status](implementation-status.md) and [release gates](environments-and-release.md).
