# Performance before and after

Raw numbers: `evidence/lighthouse-after.txt` (after) and `../seo-audit/evidence/lighthouse-summary.txt` (audit baseline).

## How to read these numbers

- **Before** = the live production site (Cloudflare in front, real network), run in the audit and again today.
- **After** = this build on a local production server (no Cloudflare, no network distance).
- So the "after" timings are faster partly because they're local. Compare **scores for accessibility, best practices
  and SEO**, **CLS** and **page weight** directly; treat LCP/TBT differences as indicative only. Lighthouse
  performance scores also vary by a few points between runs on the same page (home mobile measured 94, 99 and 100 locally).
- A true after-measurement needs Lighthouse on production after deploy (listed in REMAINING_ISSUES.md).

## Existing pages

| Page | Form | Before (live): perf / a11y / BP / SEO, LCP | After (local): perf / a11y / BP / SEO, LCP |
|---|---|---|---|
| `/` | mobile | 93–98 / 96 / 100 / 100, 1.7–1.9 s | 94–100 / 100 / 100 / 100, 0.9–1.5 s |
| `/` | desktop | 99 / 96 / 100 / 100, 0.6 s | 100 / 100 / 100 / 100, 0.25 s |
| `/faq` | mobile | 97 / 95 / 100 / 100, 1.4–2.0 s | 99 / 100 / 100 / 100, 0.9 s |
| `/share-text-between-phone-and-pc` | mobile | 97–100 / 96 / 100 / 100, 1.2–1.4 s | 100 / 100 / 100 / 100, 0.9 s |
| `/online-notepad` | mobile | 98 / 95 / 100 / 100, 1.6 s | 99 / 100 / 100 / 100, 0.9 s |
| `/send-files-without-signup` | mobile | 95 / 96 / 100 / 100, 2.1 s | 100 / 100 / 100 / 100, 1.3 s |

Accessibility 95–96 → 100 comes from the contrast fixes (ACCESSIBILITY_REPORT.md). CLS is 0.000 on every page after
(one live desktop run showed 0.008 before).

## New pages (local, final build)

| Page | Mobile perf / a11y, LCP | Desktop perf / a11y, LCP |
|---|---|---|
| `/online-clipboard` | 100 / 100, 0.91 s | 100 / 100, 0.25 s |
| `/password-protected-notepad` | 100 / 100, 1.91 s | 100 / 100, 0.31 s |
| `/pastebin-alternative` | 98 / 100, 1.92 s | 100 / 100, 0.31 s |
| `/share-documents-online` | 99 / 100, 2.08 s | 100 / 100, 0.36 s |
| `/wetransfer-alternative` | 100 / 100, 0.91 s | 100 / 100, 0.26 s |

Best practices and SEO are 100 on all of them. On a phone, the first screenshot on some pages is the largest element
in the first screen, which is why their mobile LCP is 1.9–2.1 s (still under Google's 2.5 s "good" threshold). Those
screenshots load eagerly; making them lazy put the LCP at the same 2.06 s.

## Page weight

| | Before (live) | After (local) |
|---|---|---|
| Home, total transfer | 286–292 KiB | 280–296 KiB |
| A page with screenshots | — | 305–339 KiB (screenshots are 21–47 KB WebP each; Next.js serves resized copies) |
| JavaScript on a public page | 9 files, 157 KiB (brotli, via Cloudflare) | 8 files, 181 KiB gzip locally (local server gzips; Cloudflare uses brotli) — same framework chunks |
| CSS | one file, render-blocking | unchanged: one file, 97 KB raw / 17 KB gzip |

## Code review findings (Phase 7)

- **No app code on public pages:** the public page chunks contain no TipTap, ProseMirror, Yjs, Socket.io or highlight.js.
  The remaining JS is the Next.js/React runtime and the small address-bar component.
- **CSS:** one shared stylesheet, render-blocking, 17 KB gzipped. Splitting it from the app's styles would mean
  restructuring; not worth it at these scores. Left as is.
- **Fonts:** four WOFF2 files, preloaded with `Link` headers; Early Hints (now on) lets Cloudflare send those hints
  before the page. Fonts total about 83 KiB.
- **Legacy and unused JavaScript:** Lighthouse (home, mobile, local) estimates 14 KiB of legacy-JavaScript savings,
  28 KiB of unused JavaScript and about 150 ms from render-blocking CSS. These come from the shared framework
  chunks and stylesheet, not from this work. Not changed: removing them means changing the build targets or splitting
  the app's CSS, which is an architecture change for a few points on a page already scoring 99–100. Listed in
  REMAINING_ISSUES.md.
- **Edge caching:** prepared but off (`deploy/cloudflare/cache-rules.md`); it would cut time to first byte for public
  pages once the purge token exists.
