# Test results

Run 5 December 2026 on a local production build (`npm run build` with `SITE_INDEXABLE=1`,
`PUBLIC_URL=https://shareanything.top`, served by the real Node server on port 3998), unless marked "production".
Nothing below was skipped silently; anything not tested is listed at the end.

## Build and static checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass, no errors |
| `npx eslint src server` | Pass: 0 errors, 1 warning (`emptyHint` unused in `src/components/chat/chat-panel.tsx`, existed before) |
| `npm run build` | Pass: 28 routes; all 14 public pages prerendered as static |

## Technical SEO (script over every sitemap URL)

| Check | Result |
|---|---|
| Sitemap is valid XML | Pass, 14 URLs |
| Every sitemap URL returns 200 | Pass (14/14) |
| Exactly one H1 per page | Pass (14/14) |
| Canonical equals the page URL | Pass (home is written without the trailing slash, the same URL) |
| `robots` meta is `index, follow` on public pages | Pass (14/14) |
| Titles unique, ≤ 70 characters with the "\| ShareAnything" suffix | Pass |
| Descriptions unique, 110–170 characters | Pass except `/terms` (105, unchanged existing page) |
| og:title carries the brand | Pass |
| JSON-LD parses | Pass (every block on every page) |
| Internal link targets return 200 | Pass (14 distinct targets) |
| No vague anchor text ("click here", "read more") | Pass |
| `robots.txt` allows each public page exactly (`$`) and blocks everything else | Pass, 14 page rules |
| A note (`/weekend-trip-test`) | 200 with `noindex, nofollow` — Pass |
| `/Pastebin-Alternative?x=1` | 301 to `/pastebin-alternative?x=1` — Pass |
| `/f/<id that doesn't exist>` | 404 — Pass |
| Existing file page `/f/<id>` | 200 with `noindex` — Pass (regression script) |
| `/.well-known/security.txt` | 200 — Pass |
| `/llms.txt` lists all pages | Pass, 14 |
| New page names are reserved | Pass (case-insensitive), and no existing note on staging or production used them (checked on the server) |

## Functional regression (automated browser, real app)

`run.mjs`, puppeteer-core with Chrome, two separate browser contexts for two people. **19 passed, 0 failed.**

| # | Check | Result |
|---|---|---|
| 1 | `GET /new` redirects to a fresh note | Pass |
| 2 | Typing works (headings and list shortcuts) | Pass |
| 3 | Second browser receives the note live | Pass |
| 4 | Edits from the second browser appear in the first | Pass |
| 5 | Chat between the two people | Pass (screenshot captured; implied by the chat panel step) |
| 6 | File upload (image + PDF) appears in Files | Pass |
| 7 | Code snippet is created (New snippet → Save & share) | Pass |
| 8 | Uploaded files are stored with ids | Pass |
| 9 | File download returns the file | Pass: 200, application/pdf, 63,700 bytes |
| 10 | Existing file share page returns 200 | Pass |
| 11 | File share page is `noindex` | Pass |
| 12 | QR code shows in the share dialog | Pass |
| 13 | Note opens on a phone-size screen (390 × 844) | Pass |
| 14 | Re-lock period can be chosen (1 hour) | Pass |
| 15 | Protected note hides its content from a new visitor | Pass |
| 16 | Protected note hides its file list and chat | Pass |
| 17 | Correct password unlocks the note | Pass |
| 18 | Upload to a protected note without unlocking is refused | Pass: 403 |
| 19 | Notifications button is present | Pass |

Mobile navigation: the public pages were checked at 375 × 812 in the browser (header, Start a note, content,
screenshots, footer links). The note app's mobile tabs are covered by check 13.

## Production checks (live site, after the Cloudflare changes)

| Check | Result |
|---|---|
| HSTS header on https://shareanything.top/ | `max-age=15552000` — Pass |
| TLS 1.1 handshake | Refused — Pass |
| TLS 1.2 | 200 — Pass |
| `www` → apex, `http` → `https` | 301 — Pass |
| `/new`, `/healthz`, Socket.io polling | 307, ok, handshake — Pass |
| Cloudflare beacon loads; no cookies, localStorage or sessionStorage visible to the page | Pass |

## Accessibility and performance

See ACCESSIBILITY_REPORT.md and PERFORMANCE_BEFORE_AFTER.md.

## Not tested

- Physical iPhone, Android phone and Mac (device sections on `/share-text-between-phone-and-pc`); emulation only.
- Push notifications delivered to a phone (only the button's presence is tested).
- Screen readers.
- The new pages on production (not deployed yet) and on staging.
- The CI purge step with a real token (the token doesn't exist; the skip path was run locally).
