# Independent club websites

**[Browse clubs on the main website](https://pcssclubs.org/)**. An independent club website gets a directory link only when its approved URL is configured and available.

The portal uses one configuration keyed by campus and club slugs for both the directory card and club page. It selects the staging URL on `staging.pcssclubs.org` and the production URL elsewhere. A club without its own configured website has no website action. A link alone does not connect the club's sign-in.

For shared sign-in, each approved club site and environment needs its own broker client ID, generated client secret, exact callback URL, and server-side session secret. A school reviewer verifies the club and hostname before credentials are issued. The club site then validates the broker response and applies its **own** member and editor rules. Store the client secret only in server-side deployment settings.

Read the [club site integration guide](https://github.com/aartisr/pcss-clubs/blob/main/docs/connect-club-sites-to-central-login.md) for the request, review, deployment, and test sequence. PCSS II Robotics is the current example of a separately hosted club site.

**[Return to pcssclubs.org](https://pcssclubs.org/)** · [Wiki home](Home)
