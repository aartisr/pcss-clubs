# Independent club website links

The directory card and club page use the same opt-in website configuration in `src/data/externalClubSites.ts`. Add a record keyed by the public campus and club slugs, such as `pcss2/robotics`, with an approved production URL and, if applicable, a staging URL. Clubs without a record have no website action. Database UUIDs and legacy IDs do not affect the lookup.

The portal chooses the staging URL on `staging.pcssclubs.org` and its subdomains; it chooses the production URL elsewhere. The link includes `?sso=1` for the club site's existing sign-in handoff. Both the directory card and club page use the same destination.

A configured website action is disabled while the portal checks the destination or if it cannot reach it. The portal's `/api/club-site-status?siteKey=pcss2%2Frobotics` endpoint fetches only configured URLs, without following redirects, and requires a successful HTML response within three seconds. Its response can be cached for one minute. The club website must have working DNS, HTTPS, and a successful homepage response before the action becomes a link.

For PCSS II Robotics, configure both `pcssii.robotics.pcssclubs.org` and `pcssii.robotics.staging.pcssclubs.org` on the club website's hosting project and set their DNS records. Check the endpoint on each portal hostname; `status: available` means that environment's link will activate. The independent website's sign-in setup is described in [connect-club-sites-to-central-login.md](connect-club-sites-to-central-login.md).
