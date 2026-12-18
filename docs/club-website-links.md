# Publishing a club website link

The directory card stays short: **View club** opens the portal profile. Once the separate club website is published and healthy, a smaller **Visit club website** link appears beside it. The PCSS II Robotics profile keeps a third hero action after **More Campus Clubs**.

The Robotics website is currently configured as **unpublished**. Its profile shows a disabled **Club website coming soon** action and a short explanation. The directory card has no website link yet.

## Launch PCSS II Robotics

1. Deploy the separate PCSS II Robotics website at `https://pcssii.robotics.pcssclubs.org`. Configure DNS and TLS for that exact hostname.
2. Visit `https://pcssii.robotics.pcssclubs.org/api/health`. It must return a successful JSON response with `"status": "ok"` and `"app": "PCSS II Robotics (FTC #23548)"`. Confirm that the website itself loads at the hostname too.
3. In this portal repo, open `src/data/externalClubSites.ts` and change `published: false` to `published: true` for `club-pcss2-robotics`. Deploy the portal change. This is the explicit publication step; simply bringing up a DNS record does not publish an unreviewed link.
4. Open `/api/club-site-status?clubId=club-pcss2-robotics` on the portal. `{"available":true,"status":"available"}` means the portal can reach the Robotics site. Refresh `/campus/pcss2` and `/sites/pcss2/robotics`; both should link to the external site.

When the site is published but the health check fails, the directory hides its website link and the profile shows **Club website temporarily unavailable**. The profile explains that the portal could not reach the site. Network, DNS, TLS, non-success, timeout, and wrong-app responses all count as unavailable. The page checks on load; the status response may be cached for one minute. Reload after the site recovers.

To intentionally withdraw the link, set `published: false` and deploy the portal. This returns the profile to **coming soon** and removes the directory link. The portal accepts status checks only for destinations listed in `src/data/externalClubSites.ts`; visitors cannot supply arbitrary URLs to its server-side checker.

External website links open in a new tab and include an accessible “opens in new tab” notice. The portal profile's other actions remain on the portal.

The PCSS II Robotics advisor, student lead, meeting schedule, room, member count, and enrollment status are sample values. Replace them with verified details before public release.
