# Privacy and analytics changes

## Decision

Cloudflare Web Analytics stays **on**. The privacy policy now says so. The beacon wasn't touched.

## What was verified

| Check | Result | How |
|---|---|---|
| Beacon present on production | Yes: `static.cloudflareinsights.com/beacon.min.js`, reporting to `/cdn-cgi/rum` | Browser, live https://shareanything.top/faq, 5 Dec 2026 |
| Beacon on staging | No (Cloudflare adds it on the production zone only) | Audit evidence |
| Cookies readable by page script after load | None (`document.cookie` empty) | Same browser check |
| localStorage / sessionStorage on a public page | Both empty | Same browser check |
| What Cloudflare says it collects | Page URL path (no query string), referrer, country, browser, OS, device type, navigation type, Core Web Vitals and timing; no cookies or local storage for these metrics; no fingerprinting; detailed data kept 7 days, then aggregated | Cloudflare Web Analytics FAQ (linked from the policy) |

Not visible to page script: HttpOnly cookies. Cloudflare may set security cookies (for example to tell people from
bots); the policy says so.

## What the policy says now (`/privacy`)

- **Analytics:** ShareAnything uses Cloudflare Web Analytics to count visits and measure page speed; lists what's
  reported; quotes Cloudflare's no-cookies/no-fingerprinting statement as Cloudflare's statement; we see totals only;
  analytics never include note text, files or chat; 7-day detail then aggregate; link to Cloudflare's FAQ; content
  blockers stop it; no advertising scripts, nothing sold or shared for advertising.
- **Cookies:** ShareAnything itself sets no visitor cookies. Password access is kept in that tab's session storage and
  forgotten when the tab closes or the note re-locks. Cloudflare may set security cookies.
- **Outside services:** the Cloudflare bullet mentions the analytics.

Removed: the old statement that there was no tracking.

## Owner check

Whether a cookie banner is needed depends on where visitors are and on legal advice; nothing here is legal advice.
Cloudflare's statement is that the analytics doesn't use cookies. The policy's "Last updated" date is 5 December 2026.
