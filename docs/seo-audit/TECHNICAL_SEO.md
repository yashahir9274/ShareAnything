# Technical SEO

Audit date: 5 December 2026 · Site: https://shareanything.top/ · Audit only, nothing was changed.

Raw evidence is in [`evidence/`](evidence/): `onpage.txt` (every public page), `status.txt` (status codes and redirects), `robots.txt`, `sitemap.xml`, `llms.txt`, and the fetched HTML and headers (`p_*.html`, `p_*.h`).

**How to read this:** **Verified** means I observed it directly (command output in `evidence/`). **Assumption** means it's inferred or general knowledge, not measured.

## Summary

The technical foundation is in good shape. All 9 public pages return 200 and are indexable, self-canonical and in the sitemap. robots.txt keeps every user note out of search while opening the public pages to search and AI crawlers. The HTML is rendered on the server, so crawlers see the full text without running JavaScript. I found no Critical technical issue. The remaining issues are about edge caching, security headers, error handling for unknown file URLs, and internal linking.

## What works (verified)

| Check | Result |
|---|---|
| HTTP status | All 9 public pages: `200 OK` |
| Indexability | All 9: `<meta name="robots" content="index, follow">` plus `max-snippet:-1`, `max-image-preview:large` for Google |
| Canonical | Self-referencing absolute canonical on every page (`https://shareanything.top/faq`, …). The home page canonical is `https://shareanything.top` (no slash), which is equivalent for the root. |
| Query parameters | `/faq?utm_source=x` → 200 with canonical `/faq`, so tracking URLs won't create duplicates |
| Trailing slash | `/faq/` → `308` → `/faq` |
| HTTP → HTTPS | `http://shareanything.top/` → `301` → `https://shareanything.top/` (one hop) |
| www → apex | `https://www.shareanything.top/how-it-works` → `301` → `https://shareanything.top/how-it-works` (one hop, path kept) |
| robots.txt | Allow-list per public page (`/faq$` etc.) plus assets, `Disallow: /` for everything else, explicit groups for 17 search and AI crawlers, `Sitemap:` line |
| sitemap.xml | Valid XML, exactly the 9 public pages, fixed `lastmod` 2026-12-05 |
| Titles | Unique on all 9, 23–67 characters including the "\| ShareAnything" suffix |
| Descriptions | Unique on all 9, 105–162 characters |
| Headings | Exactly one H1 per page, no skipped levels (H1 → H2 → H3) |
| Open Graph / Twitter | `og:title`, `og:description`, `og:url`, `og:type`, `og:image` (1200×630, with alt) and `twitter:image` on all 9 pages |
| JSON-LD | Parses on every page: WebSite + WebApplication (home), FAQPage (/faq), HowTo (/how-it-works, /share-text-between-phone-and-pc), BreadcrumbList (all subpages) |
| JavaScript rendering | The page text is in the server HTML (300–650 words per page counted from raw HTML without running JS) |
| Mobile | `viewport` meta present, `lang="en"`. Lighthouse mobile SEO score 100 on the 3 pages tested |
| Notes and app screens | Every note, `/start`, unknown paths and file pages are `noindex`. `/new` sends `X-Robots-Tag: noindex` and a 307. The `/new` link is `rel="nofollow"`. |
| Images | No `<img>` on public pages, so no missing alt text (see the content gap in KEYWORD_RESEARCH.md) |
| Compression / protocol | Brotli on, HTTP/3 offered (`alt-svc: h3`) |
| Security headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy` |

## Issues

### T1. HTML isn't cached at Cloudflare's edge: Medium

- **Current condition:** each page request goes from Cloudflare through the tunnel to the origin server.
- **Evidence (verified):** response header `cf-cache-status: DYNAMIC`. The zone has no cache rules (the Cloudflare API's cache-settings ruleset entrypoint returns 404). Lighthouse measured root document time of 200–510 ms (`evidence/lighthouse-summary.txt`), and an earlier browser measurement saw a 757 ms TTFB.
- **Recommended solution:** a Cloudflare Cache Rule that caches HTML **only** for the 9 public paths (exact match), with an edge TTL, plus a cache purge for those URLs at the end of each production deploy. Notes, `/new`, `/f/*` and APIs must stay uncached.
- **Expected benefit:** first byte usually drops to tens of milliseconds from the nearest Cloudflare location, giving faster LCP on mobile and less load on the origin. (Assumption: typical CDN behaviour, not measured here.)
- **Complexity:** Low–Medium (one rule plus one CI step).

### T2. HSTS is off; minimum TLS is 1.0: Medium

- **Current condition:** browsers aren't told to always use HTTPS, and old TLS versions are accepted.
- **Evidence (verified):** Cloudflare `security_header.strict_transport_security.enabled = false`, `min_tls_version = "1.0"`. There's no `Strict-Transport-Security` header in responses. Always Use HTTPS is on.
- **Recommended solution:** enable HSTS (start with `max-age` of 6 months, no preload), and set minimum TLS to 1.2.
- **Expected benefit:** protects visitors from downgrade attacks. A small trust and best-practice signal; no direct ranking effect is documented. (Assumption.)
- **Complexity:** Low (two Cloudflare settings).

### T3. Unknown file URLs return 200 instead of 404: Low

- **Current condition:** a missing file page renders a normal page.
- **Evidence (verified):** `/f/does-not-exist` → `200` with `noindex`. Unknown note paths also return 200 with `noindex, nofollow`. For notes that's by design: any free path is a new, empty note.
- **Recommended solution:** return HTTP `404` (keeping `noindex`) when a `/f/<id>` file doesn't exist.
- **Expected benefit:** cleaner crawl signals. Search Console won't flag "soft 404" for file links that were shared and later deleted.
- **Complexity:** Low.

### T4. In-content internal links are sparse: Medium

- **Current condition:** every page links to every public page through the header and footer, but the body text barely cross-links.
- **Evidence (verified, `evidence/onpage.txt` and the in-content check):**
  - `/faq` and `/privacy` link only to `/new` from their content.
  - `/notepad-pw-alternative` doesn't link to `/online-notepad` or `/send-files-without-signup`.
  - `/send-files-without-signup` links only to `/share-text-between-phone-and-pc`.
  - The FAQ answers mention files, passwords and phones but don't link to the pages about them.
- **Recommended solution:** add 2–4 descriptive in-text links per page: FAQ answers → matching use-case page; use-case pages → each other; the comparison page → features.
- **Expected benefit:** helps search engines understand which page answers what, and moves visitors deeper into the site. (Assumption: standard SEO practice.)
- **Complexity:** Low.

### T5. No security.txt: Low

- **Evidence (verified):** `/.well-known/security.txt` → 404.
- **Recommended solution:** add one with `Contact: mailto:contact@shareanything.top` and an `Expires` date.
- **Expected benefit:** lets security researchers reach you. A trust signal, no ranking effect.
- **Complexity:** Low.

### T6. Uppercase variants open notes: Low

- **Evidence (verified):** `/FAQ` → `200`, a note page titled "ShareAnything / FAQ" with `noindex`. `/index.html` also opens a note with `noindex`.
- **Impact:** not a duplicate-content risk: they're noindex and not allowed in robots.txt. A visitor typing `/FAQ` lands in an empty note instead of the FAQ.
- **Recommended solution (optional):** redirect case variants of reserved page names (`/FAQ`, `/Privacy`, …) to the lowercase page.
- **Complexity:** Low.

### T7. Early Hints off: Low

- **Evidence (verified):** Cloudflare `early_hints = off`.
- **Recommended solution:** turn it on (it's free); browsers can then start loading CSS and fonts before the HTML arrives.
- **Expected benefit:** a small FCP gain on slow connections. (Assumption.)
- **Complexity:** Low.

### T8. og:title on subpages has no brand: Low

- **Evidence (verified):** for example `/faq` has `og:title` "Questions and answers about the shared notepad" while the `<title>` ends with "| ShareAnything".
- **Recommended solution:** add the brand to `og:title` on subpages, or rely on `og:site_name` (already set).
- **Complexity:** Low.

## Google and Bing readiness

| Item | Status | Evidence |
|---|---|---|
| Google crawler access | Ready | Googlebot UA gets 200 on all 9 pages; robots.txt allows them |
| Google Search Console | Set up | Domain property `shareanything.top` verified via DNS TXT; sitemap submitted 5 Dec 2026; indexing requested for `/` and `/faq` (done in Search Console earlier this session) |
| Bing crawler access | Ready | bingbot UA gets 200; robots.txt allows Bingbot |
| Bing Webmaster Tools | Set up | Site verified via CNAME; sitemap submitted; 9 URLs submitted; IndexNow accepted the 9 URLs (HTTP 202, then 200 on the next deploy) |
| Sitemap validity | Valid | Parses as XML, 9 `<loc>` entries, all 200 and self-canonical |
| **Actual indexing** | **Not verified** | The site went live 5 Dec 2026. I have no evidence that any page is indexed in Google or Bing yet. Check Search Console → Pages and Bing → Site Explorer after about a week. |

Search Console still needed: once pages are indexed, watch Pages (indexing reasons), Performance (queries), Enhancements (Breadcrumbs, FAQ/HowTo reports if shown) and Links.
