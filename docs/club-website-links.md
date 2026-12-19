# Club website links

The PCSS II Robotics directory card always shows a website action beside **View club**. Its club profile shows the same action after **More Campus Clubs**. Both actions are disabled while the portal checks the website or cannot reach it. They become links to `https://pcssii.robotics.pcssclubs.org` automatically when the site responds; no portal code change is needed at launch. The link includes a temporary `sso=1` parameter so Robotics checks for an active broker session and uses that school account when available. Robotics removes that parameter from the address bar before returning to the page. If the broker session is absent, Robotics keeps any existing local session.

## Launch PCSS II Robotics

1. Deploy the Robotics website at `https://pcssii.robotics.pcssclubs.org` and configure DNS and HTTPS for that exact hostname.
2. Confirm the homepage loads as an HTML page with a successful HTTP response. The portal checks that exact URL from its server, does not follow redirects, and waits up to three seconds.
3. Open `/api/club-site-status?clubId=club-pcss2-robotics` on the portal. `{"available":true,"status":"available"}` means the portal can reach the site. Refresh `/campus/pcss2` and `/sites/pcss2/robotics`; both actions should now link to it.

If the check returns `unavailable`, confirm DNS, HTTPS, the homepage response, and the portal server's outbound network access. The status response can be cached for one minute. Reload after the site recovers. The action remains visible but disabled during an outage.

Only sites with fixed URLs in `src/data/externalClubSites.ts` can be checked. Visitors cannot make the portal fetch an arbitrary destination. External links open in a new tab.

The PCSS II Robotics advisor, student lead, meeting schedule, room, member count, and enrollment status are sample values. Replace them with verified details before public release.
