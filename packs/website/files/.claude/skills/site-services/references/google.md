# Google: Search Console and Analytics

The two every site has. The owner signs in once with the Google account that should own them, the client's, never yours. Then agents work through Google's APIs with that sign-in, limited to these scopes: `webmasters`, `siteverification`, `analytics.edit`.

If setting up API access takes longer than the setup itself, do it in the browser with the owner: 15 minutes, two guides.

## Search Console

1. **Verify the whole domain** with a DNS record, not a file: the Site Verification API gives the token (method `DNS_TXT`, type `INET_DOMAIN`), you add the TXT record, then ask it to verify. <!-- verified: https://developers.google.com/site-verification/v1/getting_started, 2026-12-22 -->
2. The property is `sc-domain:<domain>`. Add the client's other people as users.
3. **Submit the sitemap:** `PUT https://www.googleapis.com/webmasters/v3/sites/sc-domain%3A<domain>/sitemaps/<the sitemap's address, encoded>`. <!-- verified: https://developers.google.com/webmaster-tools/v1/sitemaps/submit, 2026-12-22 -->
4. Read it back: the sitemap has no errors and the number of pages is right.
5. Inspect the home page and one page per type.
6. The same for Bing Webmaster Tools, which can import from Search Console. Copilot and DuckDuckGo answer from Bing's index.
7. **A week later,** look again: which pages are in, which aren't and why. Put it in the handoff.

## Analytics 4

1. One property per site, with a web stream for **production only**. The Admin API creates both (`properties.create`, `properties.dataStreams.create`) and marks the conversions (`properties.keyEvents.create`). <!-- verified: https://developers.google.com/analytics/devguides/config/admin/v1, 2026-12-22 -->
2. Time zone, currency, data kept for 14 months. Google Signals off unless ads need it.
3. Leave out the team's own visits.
4. The measurement id goes into Tag Manager (`tracking.md`), never straight into the page as well.
5. Link it to Search Console.
6. **Prove it:** open the live site, accept cookies, send one form marked as a test, see it in the Realtime report (Google's read-only Analytics MCP server can read it), then delete the test message. Decline cookies in a new window and see that nothing identifying arrives.

## What to look at

Three or four numbers the owner named in discovery: how many acted, from where, on which page they gave up. A one-page summary in the admin beats a dashboard nobody opens.
