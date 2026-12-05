# Performance report

Audit date: 5 December 2026 · Audit only, nothing was changed.

## Data sources and limits

| Source | Status |
|---|---|
| **Lighthouse 13.7.0 (lab)** | **Measured.** Run locally on this Windows machine with Chrome headless, against the live site. Mobile uses Lighthouse's default simulated slow-4G throttling and a mid-range phone CPU; desktop uses the desktop preset. Raw JSON: `evidence/lh-*.json`; summary: `evidence/lighthouse-summary.txt`. |
| Google PageSpeed Insights API | Not available: the free, keyless daily quota was exhausted. |
| Chrome UX Report (field data, real users) | Not available: the API refused keyless access, and a site launched today has no CrUX data yet anyway. |
| **INP** | **Not measured.** INP needs real-user interaction data. Lighthouse's Total Blocking Time is shown as a lab proxy, which is an **estimate**, not INP. |

## Results (measured, lab)

| Page | Device | Perf | SEO | A11y | Best pr. | FCP | LCP | TBT | CLS | Speed Index | Root doc |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | Mobile | 98 | 100 | 96 | 100 | 1.7 s | 1.7 s | 60 ms | 0 | 3.3 s | 510 ms |
| `/` | Desktop | 99 | 100 | 96 | 100 | 0.7 s | 0.7 s | 0 ms | 0 | 0.9 s | 360 ms |
| `/faq` | Mobile | 97 | 100 | 95 | 100 | 2.0 s | 2.0 s | 20 ms | 0 | 2.9 s | 340 ms |
| `/faq` | Desktop | 100 | 100 | 95 | 100 | 0.5 s | 0.5 s | 0 ms | 0 | 0.8 s | 350 ms |
| `/share-text-between-phone-and-pc` | Mobile | 100 | 100 | 96 | 100 | 1.2 s | 1.2 s | 60 ms | 0 | 2.1 s | 200 ms |
| `/share-text-between-phone-and-pc` | Desktop | 100 | 100 | 96 | 100 | 0.5 s | 0.5 s | 0 ms | 0 | 0.9 s | 370 ms |

Against Google's "good" thresholds (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms):
- **LCP:** good on every page in lab.
- **CLS:** 0 everywhere.
- **INP:** unknown. TBT of 0–60 ms suggests interactions should be fast; that's an estimate.

A separate browser load of `/` (built-in browser, no throttling) measured LCP 1.5 s on the H1, CLS 0, and a 757 ms TTFB.

## Page weight (measured, `/` mobile)

| Resource | Count | Transfer | Notes |
|---|---|---|---|
| Total | — | 285 KiB | |
| JavaScript | 9 files | 157 KiB (508 KiB uncompressed) | Largest chunks 71 KiB and 44 KiB (React/Next runtime and the page's client components) |
| Fonts | 4 files | 83 KiB | Fraunces (display) + Plus Jakarta Sans |
| Images | 0 `<img>` on public pages | — | OG image 71 KiB PNG, only fetched by link-preview bots |
| Third-party script | 1 | ~10 KiB | `static.cloudflareinsights.com/beacon.min.js` (Cloudflare Web Analytics, injected at the edge; see GEO_AEO_AIO_AUDIT.md issue G1) |

## Issues

### P1. Server response time (TTFB) is the slowest part of page load: Medium

- **Current condition:** HTML is generated or served by the origin through the tunnel on every request.
- **Evidence (verified):** root document 200–510 ms (Lighthouse), 757 ms (browser), `cf-cache-status: DYNAMIC`.
- **Recommended solution:** edge-cache the 9 public pages (TECHNICAL_SEO.md, T1).
- **Expected benefit:** lower TTFB and therefore lower FCP and LCP on mobile, the main remaining lab cost. (Assumption: magnitude depends on visitor location.)
- **Complexity:** Low–Medium.

### P2. Render-blocking CSS: Low

- **Evidence (verified):** Lighthouse "render-blocking requests": estimated savings of 230–240 ms on mobile (home, FAQ), 140 ms on the phone-to-PC page.
- **Recommended solution:** let Next.js inline the critical CSS for these static pages, or preload the main stylesheet, and turn on Cloudflare Early Hints.
- **Expected benefit:** about 0.1–0.2 s earlier first paint on mobile (Lighthouse's estimate).
- **Complexity:** Medium.

### P3. Unused and legacy JavaScript: Low

- **Evidence (verified):** "Reduce unused JavaScript": about 23–29 KiB; "Legacy JavaScript" (polyfills for old browsers): about 24 KiB, on every tested page.
- **Recommended solution:** check what the public pages import on the client (the address bar and recent-notes strip are the only interactive parts) and keep editor code out of their bundles. Set a modern browserslist target so Next stops shipping old polyfills.
- **Expected benefit:** about 50 KiB less JavaScript per page. A small TBT/INP gain on low-end phones. (Estimate.)
- **Complexity:** Medium.

### P4. Call-to-action colour contrast fails WCAG AA: Medium (accessibility)

- **Evidence (verified):** Lighthouse `color-contrast` fails on the "Start a note" button (`<a href="/new">`): white text on `#ff6b47`, contrast **2.82:1**. WCAG AA needs 4.5:1 for small text. It fails on every tested page.
- **Recommended solution:** darken the accent behind white text (or use dark text on the coral) for buttons only, keeping the brand colour elsewhere.
- **Expected benefit:** the button becomes readable for low-vision users, Lighthouse accessibility rises to about 100, and it's a better UX signal.
- **Complexity:** Low (one colour token), but it's a visual design decision.

### P5. Cache lifetime warning: Low

- **Evidence (verified):** Lighthouse "Use efficient cache lifetimes": about 4 KiB savings (Cloudflare beacon / manifest assets). The `/_next/static` files are already immutable.
- **Recommended solution:** none needed beyond P1. Listed for completeness.

## What works (verified)

- CLS 0 on every page, so fonts and layout don't shift.
- LCP element is text (the H1), so no image download blocks it.
- No images to optimise on public pages; the OG image is a 1200×630 PNG at 71 KiB.
- Brotli compression and HTTP/3 are on. Static assets are content-hashed.
