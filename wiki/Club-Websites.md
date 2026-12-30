# Independent club websites

Project created by [Aarti S Ravikumar](https://ai-aarti.com/).

**[Browse clubs on the main website](https://pcssclubs.org/)**. An independent club website gets a directory link when its URL is configured and the availability check succeeds. School approval of that URL is an operating step, not a check performed by the link code.

## First decide whether a separate site is needed

A club page at `/sites/<campus>/<club>` inside the portal already uses the portal's login and publishing flow. A separate broker client is needed only when the club runs its **own** website and deployment.

## Connect a separate site in five steps

1. **Approve the club hostname.** Confirm the club, advisor, owner, DNS, and HTTPS site address with the school.
2. **Request a login client.** The proposed owner submits the exact HTTPS callback and logout URLs. They must match the approved host.
3. **Complete independent review.** A different verified school account checks the request in the login service's Lab. The requester cannot approve their own request.
4. **Claim and store the credential.** After approval, the owner receives a unique client ID and a secret shown once. Put it in the club site's **server-side** environment. Use a separate client and session secret for staging and production.
5. **Test the actual website.** Verify school member, editor, denied-account, sign-out, and protected write behavior on the deployed host. The Lab can verify registration, but its simulation does not prove the club application works.

The club site validates the broker response and applies its **own** member and editor rules. A shared school account never grants edit access by itself. A lost client secret can be rotated; an unapproved client can be disabled by an administrator.

## Keep the directory link accurate

The portal uses one configuration keyed by campus and club slugs for both the directory card and club page. It selects the staging URL on `staging.pcssclubs.org` and the production URL elsewhere. A club without its own configured website has no website action. The action stays unavailable if the site does not return a successful HTML page. A directory link alone does not connect the club's sign-in.

Read the [club site integration guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/connect-club-sites-to-central-login.md) for the request, review, deployment, and test sequence. PCSS II Robotics is the current example of a separately hosted club site.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
