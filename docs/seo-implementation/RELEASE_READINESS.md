# Release readiness: commit 49377e1 on staging

Reviewed 5 December 2026. No files were changed during the review except this one, which is not committed. Nothing was pushed, merged or deployed, and no Cloudflare setting was changed.

| | |
|---|---|
| Commit | `49377e1405891f77bb3334e44d77148af402777c`, author Yash Ahir, no co-author trailer |
| Branch state | local `staging` = 49377e1; `origin/staging` = `origin/production` = `8d088af` (fetched during review) |
| Scope | 69 files, +2,898 / −23 |
| Working tree | tracked files identical to HEAD (`git diff --quiet HEAD`); untracked: `sitebuddy/`, `shareanything.top-audit/`, bulky audit evidence (none in the commit) |

## Verdict

**Ready for owner approval. No blocking issues.** All 13 checks pass. Three items need a decision or must happen before a later step (turning on edge caching), and are listed under "Conditions and recommendations".

## Results

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Review all 69 changed files | **PASS** | Read the full diff. 31 code/config files and 38 docs/evidence/image files. Code changes are limited to: public pages (`src/app/*` page files), site components (`src/components/site/*`), `src/lib/{site,faq,note-types}.ts`, `globals.css` (additions only, 0 removed lines), `server/public-paths.ts` + 4 lines in `server/index.ts`, `public/.well-known/security.txt`, CI (`deploy.yml`: one new step, one regex) and `deploy/` docs/script. No app component outside `src/components/site/` was touched. |
| 2 | No secrets, credentials or env files committed | **PASS** | Filename scan: no `.env*`, key, pem, token or credential files (only `password-protected-notepad` page and two screenshots match "password"). Added-line scan for key/token/private-key/AWS/GitHub/Slack patterns: only prose. `deploy/site-user.password.local`, `.env`, `.env.local` are not tracked and are ignored (`.gitignore:49 *.local`, `.gitignore:39 .env*`). No server IPs, SSH key paths, personal emails or account IDs in added lines. Two identifiers appear by design: the Cloudflare zone ID in `deploy.yml` (an identifier, not a credential) and the IndexNow key (public by design). |
| 3 | Five new landing pages correctly registered | **PASS** | For each of `online-clipboard`, `password-protected-notepad`, `pastebin-alternative`, `share-documents-online`, `wetransfer-alternative`: entry in `PUBLIC_PAGES`, reserved note name, page file, `pageMetadata` path matches, listed in sitemap, `Allow: /<page>$` in robots, footer link, llms.txt link, IndexNow change filter. Build: all five prerendered static (`○`). Each returns 200, one H1, own canonical, `index, follow`, unique title and description. Before reserving, the server's notes folders on staging and production were checked: no note used these names. |
| 4 | Sitemap and robots.txt | **PASS** | `sitemap.xml`: valid XML, 14 URLs, all `lastmod 2026-12-05`, every URL 200. `robots.txt`: 17 user-agent lines, 14 exact page allows (`$`), asset allows, one `Disallow: /`, `Sitemap:` and `Host:` correct. No `Allow` for `/f/` or `/api/` (the only `/f…` allows are `/faq$` and `/favicon.ico`). Staging still disallows everything (`SITE_INDEXABLE` off; code path unchanged). |
| 5 | User-generated notes remain noindex | **PASS** | Local build of HEAD: note `/rr-check-note` → `<meta name="robots" content="noindex, nofollow">`; `/new` → `X-Robots-Tag: noindex`; existing `/f/<id>` and missing `/f/<id>` (now 404) → `noindex`; `/start` and `/?app=1` → `noindex, nofollow`. Regression check 11 (file share page is noindex) passed. Notes are not in the sitemap and are blocked by robots. |
| 6 | Private content cannot be cached | **PASS** | This commit adds no caching. Live production today: `/new`, `/faq`, `/start`, `/?app=1`, `/api/files/…/raw` all `cf-cache-status: DYNAMIC`, `/sw.js` `BYPASS`. Zone: no cache rules (entrypoint 404), 0 page rules. Local headers: notes and `/f/*` send `private, no-cache, no-store`; `/new`, `/api/files/<id>`, socket.io send `no-store`. Note names can't contain a dot (`/^[A-Za-z0-9_-]{1,64}$/`), so no note URL can look like a cacheable static file. The prepared rule (not deployed) only matches 14 exact public paths with an empty query string. See pre-existing note P1 below. |
| 7 | Review `deploy/cloudflare/cache-rules.md` | **PASS** | Rule expression and the listed paths both equal `PUBLIC_PAGES` exactly (14/14, none missing or extra, checked by script). Host, GET/HEAD and empty-query guards present. Owner steps put the token and a verified purge before the rule. Rule is off (status stated at the top). Gaps to fix before turning it on: C1 and C2 below. |
| 8 | Purge workflow can't silently report success when a required purge fails | **PASS** (with condition C1 before caching is turned on) | Ran `deploy/production/cloudflare-purge.sh` in every failure mode: sitemap unreachable → exit 1 ("Sitemap had no URLs; not purging"); `python3` missing → exit 49; real Cloudflare API with an invalid token → HTTP 401, exit 22; stub API returning HTTP 200 with `"success":false` → "Purge failed", exit 1; stub returning `"success":true` → exit 0 with the exact URL list (body checked). The CI step has no `continue-on-error`, so any failure fails the production job. The only exit-0-without-purging path is the intentional skip when `CLOUDFLARE_PURGE_TOKEN` is absent, which is correct today because no purge is required (no cache rule). |
| 9 | Deployment scripts and promotion instructions | **PASS** | Production job unchanged apart from the purge step (after the blue-green switch, before IndexNow). `blue-green.sh` unchanged; it supports `rollback` and keeps the previous image. `deploy/promote.ps1` is fast-forward only. Fetched: `origin/production` (8d088af) is an ancestor of 49377e1, so both the staging push and the promotion are fast-forwards with exactly one new commit; no force push is needed. CI checkout contains only tracked files, so untracked local folders can't be deployed. |
| 10 | 19 regression tests and build checks | **PASS** | On a fresh production build of HEAD (`SITE_INDEXABLE=1`, `PUBLIC_URL=https://shareanything.top`): `tsc --noEmit` pass; `npm run build` exit 0, 28 routes; regression `run.mjs`: **19 passed, 0 failed** (new note, editing, live sync both ways, chat, upload, snippet, file ids, download 200 PDF 63,700 B, share page 200 + noindex, QR, phone view, re-lock 1 h, locked visitor sees no content/files/chat, unlock, locked upload 403, notifications button). Lint as CI runs it on tracked files: 0 errors, 1 old warning (`chat-panel.tsx:135`). Note: `npm run lint` in this working folder shows 7 errors, all in the untracked `sitebuddy/` folder, which CI never sees. The project has no unit-test script. |
| 11 | Unintended visual changes | **PASS** (two intended visible changes need sign-off, C3) | Pixel diff of the first screen, production (before) vs HEAD (after), 9 existing pages × desktop 1440 and mobile 390: header changes only in a 78 × 12 px box (the "Start a note" label: white → #1a0f0b, measured); home also changes in the "Free online notepad" eyebrow (deeper coral #b93a16). Larger diffs on send-files, phone-to-PC and online-notepad are the new screenshots entering the first screen. Page heights grow only from added content and five more footer links (terms +42 px). `globals.css` removes nothing; the new `.site-prose h3`/figure styles can't affect existing pages (none had an `h3`) or the app (the editor doesn't use `.site-prose`). Layout, fonts, spacing, animation, and the note app are unchanged. |
| 12 | Analytics disclosure vs production behaviour | **PASS** (wording improvements recommended, C4) | Headless Chrome on production: beacon `static.cloudflareinsights.com/beacon.min.js` present; POSTs to `/cdn-cgi/rum`; payload keys `startTime, pageloadId, eventType, nt, location, versions, bi, memory, firstPaint, firstContentfulPaint, timingsV2, siteToken, st`; `location` was `https://shareanything.top/faq` for a visit to `/faq?review=…`, so the query string is not sent. `document.cookie` empty, localStorage and sessionStorage empty, and the browser cookie jar (including HttpOnly) empty after two pages. Matches the policy: page address without the query, timing, browser/device, no cookies or storage. Also observed: the beacon runs on app pages too (a `/f/<id>` visit reported its full path). |
| 13 | Git diff for unrelated changes | **PASS** | Every file maps to the SEO directive or its docs. `docs/seo-audit/` is the earlier audit (reports and small text evidence only; the 3.5 MB of raw Lighthouse JSON, HTML dumps and competitor HTML were left out). No dependency, lockfile, Docker, compose, data-format or app-logic changes. |

## Blocking issues

None.

## Conditions and recommendations (not blocking this release)

| ID | Item | When | Action |
|---|---|---|---|
| C1 | Once the cache rule is on, a missing or revoked `CLOUDFLARE_PURGE_TOKEN` would make the purge step skip with exit 0, and stale HTML could reference deleted JS chunks. | Before creating the cache rule | **Implemented (uncommitted, after 49377e1).** Repository variable `CLOUDFLARE_CACHE_ENABLED`: `true` makes a missing token or zone id fail; unset/`false` keeps the skip; any other value fails. Invalid tokens fail in both modes (HTTP 401 tested against the real API). Owner sets the variable when the rule goes on. |
| C2 | `blue-green.sh rollback` doesn't purge Cloudflare. With caching on, a rollback would leave the newer build's HTML cached. | Before creating the cache rule | **Implemented (uncommitted, after 49377e1).** New manual operation `rollback-production` in `deploy.yml` runs the unchanged `blue-green.sh rollback` over SSH, then the purge, then explains any failure. Docs require a purge after a manual SSH rollback. |
| C3 | Two intended visible changes: "Start a note" button label is now dark on coral (was white), and the home eyebrow and step numbers use a deeper coral. Both are the contrast fix the directive asked for. | Before promoting | Owner sign-off. Before/after images: `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\lh\vis\side-by-side.jpg` and `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\lh\vis\zoom.png` |
| C4 | The privacy policy is accurate but could be more specific: (a) analytics records the address of every page, including note and file-share addresses, which work like links to them; (b) the beacon also sends a `memory` field (browser/device data) that the policy doesn't name. No new party gains access: Cloudflare already carries the traffic and the owner already holds the data. | Optional, any time | Add one sentence to the Analytics section; optionally exclude note and `/f/` paths from Web Analytics in Cloudflare (a dashboard setting, owner decision). |

Pre-existing, not introduced by this commit:

- **P1:** editor image/video uploads (`/api/uploads/<32 hex>.<ext>`) are served `public, max-age=31536000, immutable` with a file extension, so Cloudflare caches them at the edge (zone cache level "aggressive"). The URLs are random, the same access model as file share links, but a deleted upload can stay in the edge cache. Downloads at `/api/files/<id>/raw` are `public, max-age=3600` (browser cache; Cloudflare reports DYNAMIC). Worth a separate decision; unrelated to this release.
- **P2:** lint warning `emptyHint` unused in `src/components/chat/chat-panel.tsx`.
- **P3:** HSTS (6 months), minimum TLS 1.2 and Early Hints were already switched on in Cloudflare earlier today, independent of this commit; production was re-checked healthy after the change.

## Deployment commands (run only after owner approval)

From the repository root, on `staging`, with a clean working tree:

```powershell
git push origin staging
```

Wait for the GitHub Actions "Deploy staging" job to go green, then check staging (https://shareanything.yashkumarram.com): the five new pages, a new note with live editing, chat, upload and password, `/FAQ` → `/faq`, and that staging is still `noindex`.

Promote (fast-forward only):

```powershell
git fetch origin
```

```powershell
git push origin origin/staging:refs/heads/production
```

(Equivalent: `powershell -File deploy/promote.ps1`.) Then watch "Deploy production (blue-green)" in GitHub Actions; expect "Purge public pages from Cloudflare cache" to print that it skipped, and "Notify IndexNow" to submit.

Post-deploy checks (production):

```powershell
curl.exe -s https://shareanything.top/sitemap.xml | Select-String -Pattern "<loc>" -AllMatches | ForEach-Object { $_.Matches.Count }
```

```powershell
curl.exe -sI https://shareanything.top/password-protected-notepad
```

Expect 14 URLs, and 200 for each new page. Then follow `DEPLOYMENT_CHECKLIST.md` → "After the production deploy".

## Rollback

**Fastest (production, seconds):** on the production server, in the site folder used by CI (`/home/shareanytop/htdocs/shareanything.top`), run:

```
bash deploy/production/blue-green.sh rollback
```

This switches back to the previous slot's image (8d088af) without a rebuild. The `production` branch still points at 49377e1, so follow up with the code rollback below, or the next deploy brings it back.

**Code rollback (no force push):**

```powershell
git checkout staging
```

```powershell
git revert --no-edit 49377e1
```

```powershell
git push origin staging
```

```powershell
git push origin origin/staging:refs/heads/production
```

Effects of a revert: the five new pages go away and their names become ordinary note addresses again (robots and noindex follow automatically because they're generated from `PUBLIC_PAGES`); no data migration is involved, since this commit changes no storage format. IndexNow submissions can't be withdrawn; search engines drop the URLs once they stop returning the pages.

**Cloudflare settings changed earlier (not part of this commit):** dashboard → SSL/TLS → Edge Certificates (HSTS, Minimum TLS) and Speed → Optimization (Early Hints). Browsers that already saw HSTS keep using HTTPS for up to 6 months; the site is HTTPS-only anyway.

## Evidence files

- Page checks (HEAD build): `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\checks\rr-pages.txt`
- Build log: `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\checks\build-rr.txt`
- Regression run on HEAD: `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\shots\rr-head\results.json`
- Before/after screenshots: `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\lh\vis\`
- Beacon capture scripts: `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\lh\rum.mjs` and `C:\Users\yash.ram\AppData\Local\Temp\claude\s\864781968444\scratchpad\lh\rum2.mjs`
- Committed evidence from the implementation: `docs/seo-implementation/evidence/`
