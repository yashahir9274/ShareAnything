# ShareAnything: production readiness report

Date: 6 December 2026 (final focused review, the closing checks in 2.3, 2.5 and 2.6, and the pre-staging fixes in 2.7 added the same day). Branch `staging`, local only. **Nothing was pushed,
merged or deployed. Cloudflare settings were not changed, edge caching stays off, and no ads, plans or payments were
added.**

Status labels: **PASS** (tested and fine) · **WARNING** (works, with a caveat) · **FAIL** (tested and broken) ·
**NOT TESTED** (with the reason). Evidence is in `evidence/`, and the test scripts are in `evidence/scripts/`, stored
as `.txt` (see its README).

How each result was obtained:
- **Verified**: run for real, against the real code. This covers a local production build and server with an
  isolated data folder, real Chrome, and real HTTP.
- **Simulated**: real scripts run with fakes standing in for docker, nginx, ssh, curl/Cloudflare or GitHub Actions.
- **Outstanding real-server check**: can only be confirmed on the server or in GitHub (section 15).

## 1. Branch and working tree

- `staging` is 2 commits ahead of `origin/staging` (= `origin/production` = 8d088af): 49377e1 (SEO implementation)
  and 045695a (deploy safety). Neither is pushed.
- Everything below is uncommitted (section 12). Untracked `sitebuddy/`, `shareanything.top-audit/` and the bulky
  `docs/seo-audit/evidence/*` files stay out of git, as agreed.

## 2. Final focused review (this round)

### 2.1 File streaming safety: FIXED, Verified

**Bug found, and reproduced on the committed code.** `server/file-http.ts` served files with
`createReadStream(...).pipe(res)` and no error handler on the stream. If a file became unreadable after its size was
read, the unhandled `error` event **crashed the whole server process**, so every visitor's live session dropped. A read
error half way through a download did the same.

**Fix:**
- The file is opened first, and its size comes from the open handle, which must be a regular file. If anything is
  wrong, the visitor gets a clean 404 before any headers go out.
- Bodies are sent through `stream.pipeline`. A read error or a visitor leaving now closes only that connection and
  the file, never the process.
- 304, 416 and HEAD answers close the file without reading it.
- Once a file is open, deleting it doesn't break a download in progress.

| Test (`evidence/file-streaming-tests.txt`) | Committed code | Fixed code |
| --- | --- | --- |
| normal download, range (206), HEAD, 304 | PASS | PASS |
| file metadata present, blob missing → 404 | PASS | PASS |
| blob unreadable after metadata check (a directory: stat succeeds, read fails) | **FAIL: server crashed** (EISDIR) | PASS: 404, server up |
| read error half way through a body (simulated EIO) | **FAIL: server crashed** | PASS: that connection closed, server up |
| visitor aborts a 40 MB download, then downloads again | PASS | PASS |
| file deleted while a 20 MB download is running | PASS | PASS: download completes intact, then 404 |
| **Total** | 8/11 | **11/11** |

**Re-run in the closing checks against the exact working-tree file.** `server/file-http.ts`, sha256
`867fedcbca49b4258497f4666bc9bfcfde9154252f6691aa51f0b8cd18e68b8a`, hashed before and after the run (identical):
11/11. The committed version (`git show HEAD:server/file-http.ts`) still gives 8/11. The body is sent by
`sendFileStream()`, which is `stream.pipeline(handle.createReadStream(...), res, callback)`; there is no `.pipe()`
left in this file. `server/emoji-http.ts` still uses `.pipe()` for its bundled emoji images, with an `error` handler
that closes the response, so it can't crash the server; it was left alone.

### 2.2 Upload Origin validation: HARDENED, Verified

**What the server sees:**
- **Production:** Cloudflare → tunnel → nginx router, which sets `Host $host` and `X-Forwarded-Proto: https`.
  `PUBLIC_URL=https://shareanything.top` and `TRUST_PROXY=1` are both set.
- **Staging:** Cloudflare → CloudPanel nginx, with `PUBLIC_URL=https://shareanything.yashkumarram.com` and
  `TRUST_PROXY=1`.

**The old check** compared only the Origin's host with the Host header. It ignored the scheme (an `http://` origin
passed), didn't normalise case or ports, and didn't use the forwarded protocol or `Sec-Fetch-Site`.

**The new rule** is in `server/upload-origin.ts`. An upload is accepted if its Origin matches one of:
- `PUBLIC_URL`'s origin, or
- the address the request came to: Host plus the visitor's scheme (`X-Forwarded-Proto` only with `TRUST_PROXY=1`;
  otherwise the connection's own).

Scheme, host and port must all match. A browser's `Sec-Fetch-Site`, when present, must be `same-origin` or `none`.
Refused Origins: `null`, malformed, non-http(s), a path, credentials, or duplicates. A refused body is drained, so the
connection can be reused.

**Intentionally supported:** requests **without** an Origin header (curl, scripts, the test suites) are still
accepted. Browsers always send Origin on cross-origin uploads, and non-browser clients could send any Origin anyway,
so refusing them would add no protection. This is documented in the module.

Results:
- Unit matrix: **37/37** (`evidence/upload-origin-unit.txt`). Covers valid, missing, invalid, malformed, `null`,
  look-alike domains, http downgrade, wrong port, staging↔production, Sec-Fetch-Site values, forwarded-proto
  handling, local, LAN and IPv6 dev, and an internal Host behind CloudPanel.
- Integration against the real endpoint with production settings: **11/11** (`evidence/upload-origin-integration.txt`),
  including a real duplicated Origin header and keep-alive after a refusal.
- Browser: the real upload UI still works (E2E below), and a cross-site upload to the sandbox server gets 403.

Known, accepted: a request whose Host and Origin are both the attacker's domain (DNS rebinding) is accepted, as before.
It carries no victim credentials (notes use header tokens, not cookies), so it can only upload as the attacker.

### 2.3 Coral button and sidebar hint contrast: APPLIED (approved), Verified

Applied with the two existing tokens only. **No colour value was added or changed, and every coral background is
exactly as before** (`--accent` light `#ff5c35`, dark `#ff6b47`).

1. Text on coral fills: `text-white` → `text-on-accent` (`--on-accent: #1a0f0b`) on all 25 coral buttons, badges and
   the "own message" chat bubble, in 15 files. Two things inside the own bubble follow it: the mention chip, and the
   "edited" label (`text-white/75` → `text-on-accent/85`; 75% would have been 4.24:1).
2. Sidebar hints and the file-filter counts: `text-ink/40` / `text-ink/30` → `text-ink-muted` (3 places).
3. Found by the re-run and fixed the same way: the install dialog's "Copy the link instead" link was coral text on
   white (3.07:1). It now uses the existing `--accent-text` token (`text-accent` → `text-accent-text`).

Values measured from the built app's live tokens and computed styles (`evidence/contrast-and-axe-after-fix.txt`):

| State | Before | After, light | After, dark |
| --- | --- | --- | --- |
| Coral button, normal | 3.07:1 / 2.82:1 FAIL | **6.12:1 PASS** | **6.67:1 PASS** |
| Coral button, hover (`brightness-105` on the whole button) | 2.99:1 / 2.74:1 FAIL | 6.22:1 PASS | 6.83:1 PASS |
| Coral button, disabled (opacity 0.4–0.6) | — | 1.65–2.45:1 | 2.09–3.16:1 |
| Own bubble "edited" label | white/75: about 2.3:1 FAIL | 5.04:1 PASS | 5.40:1 PASS |
| Own bubble mention chip | — | 7.45:1 PASS | 8.08:1 PASS |
| Button shape vs surface (1.4.11, 3:1) | 3.07:1 / 5.49:1 PASS | unchanged | unchanged |
| Sidebar hint / file count on the surface | 2.60:1 / 3.31:1 FAIL (counts 1.97 / 2.46) | 5.85:1 PASS | 6.32:1 PASS |
| Sidebar hint on the row hover background | — | 5.19:1 PASS | 7.62:1 PASS |
| Install dialog link | 3.07:1 FAIL | 5.71:1 PASS | 5.49:1 PASS (unchanged in dark) |

Disabled buttons are below 4.5:1 by design. WCAG 1.4.3 exempts inactive controls, and their look is unchanged apart
from the text colour.

Rendered check: every visible coral element and hint on the Document, Chat (with an own message) and Files tabs was
measured from computed colours. Lowest ratio 5.19:1 in light, 6.32:1 in dark.

**axe (WCAG 2.2 AA) on app screens after the fix, light and dark:** Document 0, Files 0, file page 0, start 0, Chat 1.
- The one Chat finding is `label-content-name-mismatch` on the "Your name" button. It was there before this round
  (section 9): axe counts the avatar initials as visible text. Not a contrast issue. WARNING (low).
- Avatar initials on `#e8461f` (3.94:1): fixed in 2.7.

### 2.4 Deployment workflow recheck: CONFIRMED + one fix, Simulated

The actual `.github/workflows/deploy.yml` was read line by line against this report.

**Confirmed:**
- **Purge after a successful deploy:** the purge step runs.
- **Purge after a failed or cancelled deploy:** it also runs, because blue-green.sh can fail after switching (rule:
  `always() && steps.deploy.outcome in success|failure|cancelled`).
- **Purge after a rollback:** runs in the same cases. Not after an SSH setup failure, since nothing reached the server.
- **Unknown or uncertain switch:** blue-green.sh exits 1 with `LIVE SLOT: UNKNOWN`, so the purge and the report both
  run.
- **IndexNow:** only after a successful deploy.
- **Production concurrency:** a production deploy is never cancelled by a newer push.
- **Exit status:** the deploy step keeps blue-green's exit status. A successful purge never turns a failed deploy
  green, because the job result stays failure.

**Fixed: the original error wasn't preserved in the report.** "Explain what happened" only knew the step outcome
(`failure`), and blue-green.sh's own error and `LIVE SLOT` line were buried in the deploy step's log. Now:
- The deploy step (and `rollback-remote.sh`) also writes its output to `$RUNNER_TEMP/switch.log` through `tee`;
  `pipefail` keeps the exit code.
- `production-report.sh` quotes the `LIVE SLOT` line as an error annotation and prints the last 15 lines, indented so
  no log line can act as a GitHub workflow command.

Workflow simulation: **26/26** (`evidence/workflow-simulation.txt`). Seven new cases run the **real deploy step** with
fake ssh/rsync:
- exit codes 1 and 3 survive the `tee`;
- the report quotes `LIVE SLOT: green (confirmed by the router)`, `UNKNOWN` and `blue (unchanged)`;
- `::warning::` and `::add-mask::` lines in the log are quoted, not run;
- a deploy that succeeded but whose purge failed still shows the `LIVE SLOT` line;
- a failed rollback's own error is quoted.

Also rerun: purge matrix **104/104**, cache-rule consistency **23/23**, workflow job selection (wf-truth) as expected.

### 2.5 Trust boundary for `X-Forwarded-Proto`: CONFIRMED from the repository and from outside; one server-side check outstanding

What the app trusts: only with `TRUST_PROXY=1`, and only in `server/upload-origin.ts`, the first value of
`X-Forwarded-Proto` (accepted only if it is exactly `http` or `https`) picks the scheme put in front of the request's
`Host` for the upload Origin check. `PUBLIC_URL`'s origin is always allowed as well.

**Worst case if the header were spoofed:** the allowed set gains `http://<same Host>` instead of `https://<same Host>`.
It can never add another site, and a web page can't make a victim's browser send this header at all, so spoofing it
doesn't open cross-site uploads.

| Check | Production (shareanything.top) | Staging (shareanything.yashkumarram.com) |
| --- | --- | --- |
| Proxy overwrites `X-Forwarded-Proto` | **Yes.** `deploy/production/nginx.conf` sets `proxy_set_header X-Forwarded-Proto https;` (a constant; whatever the client sent is dropped). Verified in the repo | **Expected yes, not yet confirmed on the server.** CloudPanel's reverse-proxy template sets `X-Forwarded-Proto $scheme`, which also replaces the client's value, but the live vhost isn't in this repo and I have no SSH key here. Command below |
| App reachable without the proxy | **No.** `compose.prod.yml` publishes no port for `app-blue` / `app-green`; only the router and cloudflared share their Docker network. The router's only host port is `127.0.0.1:3030`. Probed from outside: ports 3000, 3020, 3030 and 8080 on the server refuse connections | **No.** `docker-compose.yml` binds the app to `127.0.0.1:3020` only. Same outside probe: closed |
| Path a visitor can take | Cloudflare → tunnel → router → app. No open inbound port | Cloudflare → CloudPanel nginx → app. The server's IP also answers on 443 directly (probe: 200 with the staging Host), skipping Cloudflare **but still going through nginx**, so the overwrite still applies |
| `TRUST_PROXY=1` set only behind a trusted proxy | Yes, in `compose.prod.yml` only | Yes, in `docker-compose.yml` only |
| Anywhere else | Not set in the `Dockerfile`, `package.json` or any default; local and self-hosted runs ignore forwarded headers. The integration test runs with production settings | |

**Related finding (the visitor IP used for rate limits): fixed in 2.7.**

**To close the one open item** (read-only, on the server):

```bash
sudo grep -n "X-Forwarded\|proxy_pass" /etc/nginx/sites-enabled/shareanything.yashkumarram.com.conf
sudo ss -ltnp | grep -E ":(3020|3030)\b"        # both must show 127.0.0.1 only
```

Expected: `proxy_set_header X-Forwarded-Proto $scheme;` and both ports on `127.0.0.1`. Also in Cloudflare Zero Trust →
Networks → Tunnels: the only public hostname of the production tunnel points at `http://router:80`, not at an app slot.

### 2.6 Closing checks: build, typecheck, lint, regression suites

All run after the last source change of this round, against one final build (`evidence/build-typecheck-lint.txt`,
`evidence/e2e-final-round.txt`).

| Check | Result |
| --- | --- |
| `next build` (production) | success |
| `tsc --noEmit` | 0 errors |
| `eslint`, all tracked source plus the new file | 0 errors, 1 pre-existing warning (`emptyHint`, `chat-panel.tsx`) |
| File streaming | 11/11 |
| Upload Origin unit / integration | 37/37 / 11/11 |
| E2E core / extended / follow-up, real Chrome on the final build | 19/19 / 36/37 / 6/6 (the 1 is the service-worker case, by design) |
| Contrast (live tokens, light and dark, normal / hover / disabled) and rendered elements | all PASS (disabled exempt) |
| axe on app screens, light and dark | 0 on 4 screens; 1 pre-existing on Chat (2.3) |
| Workflow simulation / purge matrix / cache consistency / blue-green harness | 26/26 / 104/104 / 23/23 / 45/45 (simulated) |

### 2.7 Pre-staging fixes: visitor IP for rate limits, and the avatar colour. FIXED, Verified

**1. Rate-limit IPs now come only from what our own proxy wrote.**

The problem: four places (admin login, GIF search, push subscriptions, the note-unlock limit in `socket.ts`) each
read the *first* value of `X-Forwarded-For`. Staging's CloudPanel nginx appends to that header, so the first value is
whatever the client sent; and `push-http.ts` read `Cf-Connecting-IP` with no trust check at all. A client could change
the value on every request and never hit a limit.

The fix: one helper, `server/client-ip.ts`, used by all four.
- `TRUST_PROXY` not `1` (local development, self-hosting without a proxy): the socket's own address. Forwarded
  headers are ignored. Unchanged, except that `push-http.ts` now follows this rule too.
- `TRUST_PROXY=1`: the **last** address in `X-Forwarded-For`, which is the one our own proxy wrote. Only if that
  address belongs to Cloudflare's published ranges is `Cf-Connecting-IP` believed. A client that skips Cloudflare and
  connects to the server's IP can send any header it likes; its connection isn't from Cloudflare, so its real
  address is used.
- Production is unchanged: the router replaces `X-Forwarded-For` with one value (Cloudflare's `Cf-Connecting-IP`), so
  first and last are the same address.
- Staging through Cloudflare now limits per real visitor, not per first-header value.

| Test | Result |
| --- | --- |
| Unit matrix, 35 cases: local, production, staging, six spoofing attempts, malformed headers, Cloudflare ranges (`evidence/client-ip-unit.txt`; shows the old code's answer beside each attack) | 35/35 |
| Real server with `TRUST_PROXY=1`, real admin login limit, wrong passwords only (`evidence/client-ip-integration.txt`) | 5/5 |
| …rotating a fake first `X-Forwarded-For` on every try | 8 tries, then 429 (before: never limited) |
| …adding a fake `Cf-Connecting-IP` | still 429 |
| …another visitor, and another visitor behind the same Cloudflare address | not locked out |
| Upload through the same server with forwarded headers | 201 |

Cloudflare's ranges are copied into the file (checked against cloudflare.com/ips on 6 December 2026). If Cloudflare
adds a range before the list is updated, visitors arriving through it share one limit per Cloudflare address.
Nothing becomes spoofable.

**2. Avatar colour `#e8461f` → `#c2410c`.**

- White initials: 3.94:1 → **5.18:1 PASS**. All eight avatar colours are now 5.02–7.90:1.
- Visual difference: a deeper burnt orange in place of a bright orange-red; same family, and now easier to tell apart
  from the coral buttons. Side by side in `contrast-preview/avatar-colour-before-after.png`, light and dark.
- People who were assigned the old colour: their saved identity is switched to the new one on their next visit
  (`src/lib/identity.ts`; same id and name; tested in Chrome). The server already maps an unknown colour to the first
  one in the list, which is the new orange.
- Not changed: messages already stored keep the colour they were sent with.
- Still a WARNING, and older than this work: in chat, other people's **names** are written in their colour. On the
  dark surface all eight colours are below 4.5:1 as text (1.96–3.08:1; the new orange is 2.99:1, the old one was
  3.92:1). Avatars are fine. Fixing it means lighter name colours in dark mode, which is a design choice.

**3. Re-run on the final build** (`evidence/build-typecheck-lint.txt`, `evidence/e2e-final-round.txt`):
`next build` success · `tsc` 0 errors · `eslint` 0 errors, 1 old warning · E2E 19/19, 36/37 (1 by design), 6/6 ·
file streaming 11/11 · upload Origin 37/37 and 11/11 · axe on app screens unchanged (0 on four screens, the one
known Chat finding) · contrast all PASS. The deploy scripts and workflow weren't touched in 2.7, so their
simulations (26/26, 104/104, 23/23, 45/45 in 2.6) were not run again.

## 3. Deployment safety (P0, from the earlier round)

| Item | Status | How |
| --- | --- | --- |
| Recovery journal `.bluegreen/pending` (atomic), settled on the next run: new slot live → keep the new tag; old slot live → restore the old tag; unknown → change nothing until `recover <slot>` | PASS | Simulated (45/45) |
| `kill -9`, SSH drop (HUP), TERM and server restart at each phase | PASS | Simulated |
| Active-slot, journal and image-tag validation | PASS | Simulated |
| SIGINT trap | WARNING | code review only: bash ignores SIGINT in background jobs, so the harness can't send it |
| Behaviour with real Docker, nginx and cloudflared | NOT TESTED | outstanding real-server check (first deploy, watched over SSH) |

`blue-green.sh` is unchanged since its 45/45 run.

## 4. Pages tested (P1)

All 14 public pages at 360, 768 and 1280 px on a local production build with production settings: **42/42 PASS**
(Verified):
- HTTP 200, one H1, the correct canonical, `index, follow`, OG and Twitter tags.
- No console errors, failed requests or broken images; every image has alt text.
- No overflow; fonts load.
- Internal links all resolve; 0 axe WCAG 2.2 AA violations.

Notes, file pages, `/start` and admin are noindex; a missing file page returns 404.
WARNING (low): invalid note addresses (e.g. `/security.txt`) return a noindex shell with 200 instead of 404. Nothing
can be written there.

## 5. Feature tests (P1)

All run in Chrome against the sandbox with throwaway data. Final run, after all the changes in this review:

- **E2E core: 19/19.** Notes (create, edit, live sync both ways), chat, image and PDF upload, code snippet, download,
  file page noindex, QR, phone layout, password lock and unlock, upload to a locked note refused, notifications
  button.
- **E2E extended: 36/37.**
  - Passed: reload persistence; shared link; note page noindex and not cacheable; chat sent at the same moment; chat
    reconnect; 3 MB file byte-identical; file just under 100 MB intact; over 100 MB refused with 413; wrong
    password; 1-minute auto-relock; locked note's server HTML has none of its text; QR matches the link module by
    module; rich text, code block and YouTube embed; manifest; `sw.js` served `no-store`; admin login and refusals.
  - The one "failure" is by design: the service worker registers only when notifications are turned on. That is
    confirmed in the follow-up checks.
- **Follow-up checks: 6/6.** File bytes are `private` with `X-Robots-Tag`; 304 revalidation; the Files tab refuses an
  over-100 MB file without sending it; turning notifications on registers the service worker.
- **NOT TESTED:** real push notification delivery, which needs a push service and a permission prompt.

## 6. Performance (P2, lab)

Lighthouse 13, median of 3 runs, local production build (`evidence/lighthouse-local-14-pages.json`):
- **Mobile:** 99–100, LCP 0.91–1.29 s, TBT 53–138 ms.
- **Desktop:** 100, LCP 0.25–0.44 s.
- CLS 0 on every page; accessibility, best practices and SEO 100 everywhere.
- Weight 279–339 KB.

**Production today (old build 8d088af, read-only):** mobile 96–99, LCP 0.99–1.78 s, TTFB 135–246 ms; desktop 100;
CLS 0.

Final rerun on 4 pages after the changes: mobile 100 / desktop 100, same LCP. The file-streaming and Origin changes
are server-side and don't touch page rendering.

## 7. Before and after

- **Accessibility:** production 95–96 → this build 100 on public pages.
- **Lab speed:** no measurable change (nothing large was left to fix).
- **Server:** two crash paths removed (2.1).
- **Uploads:** stricter cross-site refusal (2.2).
- **Failure reports:** now quote blue-green's own words (2.4).

## 8. Core Web Vitals (field)

**NOT TESTED.** PageSpeed Insights' keyless API was over its daily quota, and there is no CrUX key. Lab TBT is not
reported as INP. Check field LCP, INP and CLS (p75) in Cloudflare Web Analytics, which is already on the site.

## 9. Accessibility (P3)

- **Public pages:** 0 axe violations. PASS.
- **App screens:** missing or mismatched accessible names were fixed with no visual change. PASS.
- **Coral button and faint hint contrast:** fixed in 2.3 with the existing tokens. PASS in light and dark.
- **Avatar initials:** the one failing colour was replaced (2.7). PASS.
- **Other people's names in chat, dark mode:** coloured text below 4.5:1. WARNING, pre-existing (2.7).
- **"Your name" button:** its accessible name doesn't include the decorative avatar initials. WARNING (low).

## 10. SEO (P4)

**PASS:**
- Unique titles of 53–67 characters and descriptions of 105–163 characters.
- Canonical, OG and Twitter tags; valid JSON-LD.
- The sitemap matches the 14 pages; robots is an allow-list.
- Private content is noindex and never publicly cacheable (raw files now also send `X-Robots-Tag`).

**WARNING:**
- HowTo and FAQ rich results are limited by Google.
- A note URL linked from elsewhere can appear as a bare URL, because it's blocked in robots.txt. No content is
  exposed.

## 11. Competitor research (P5) and monetization (P6)

LocalSend was added (verified); notepad.pw still returns 403 to automated fetches. No search volumes are claimed.
Monetization is research only (`../MONETIZATION_RESEARCH.md`): ads would only ever go on the public pages, and the
free workflow is unchanged.

## 12. Files changed (uncommitted, on top of 045695a)

| File | Change |
| --- | --- |
| `server/file-http.ts` | safe file streaming (2.1); file bytes `private` plus `X-Robots-Tag`; new Origin check wired in |
| `server/upload-origin.ts` (new) | upload Origin rules (2.2) |
| `.github/workflows/deploy.yml` | deploy and rollback output kept in `$RUNNER_TEMP/switch.log` for the report (2.4) |
| `deploy/production/production-report.sh` | quotes the `LIVE SLOT` line and last lines, safely |
| `deploy/production/rollback-remote.sh` | `tee` to `SWITCH_LOG`; corrected header comment |
| `deploy/production/blue-green.sh` | recovery journal, `recover`, validation, traps (P0) |
| `deploy/README.md` | journal and `recover` documented |
| `src/components/rich-text-editor.tsx`, `src/components/logo.tsx`, `src/components/chat/notification-menu.tsx` | accessible names (no visual change) |
| `src/app/start/start-screen.tsx`, `src/components/{dialogs,install-app,note-shell,notepad,protect-dialog}.tsx`, `src/components/chat/{channels,chat-panel,mentions,notification-menu,voice}.tsx`, `src/components/media/{file-preview,media-manager,share-dialog,shared-file-view}.tsx` | contrast fix (2.3): `text-white` → `text-on-accent` on coral, `text-ink/40`·`/30` → `text-ink-muted`, one `text-accent` → `text-accent-text`. Class names only |
| `server/client-ip.ts` (new), `server/admin.ts`, `server/gif-http.ts`, `server/push-http.ts`, `server/socket.ts` | trusted visitor IP for rate limits (2.7) |
| `src/lib/chat.ts`, `src/lib/identity.ts` | avatar colour `#e8461f` → `#c2410c`, and the saved-identity switch (2.7) |
| `docs/seo-audit/COMPETITOR_ANALYSIS.md` | 6 Dec update |
| `docs/MONETIZATION_RESEARCH.md` (new), `docs/readiness/` (new) | research, this report, evidence, contrast previews |

## 13. Tests executed

| Suite | Result | Kind |
| --- | --- | --- |
| File streaming (fixed / committed code) | 11/11 / 8/11 | Verified |
| Upload Origin unit / integration | 37/37 / 11/11 | Verified |
| Visitor IP unit / integration (2.7) | 35/35 / 5/5 | Verified |
| E2E core / extended / follow-up (final run) | 19/19 / 36/37 (1 by design) / 6/6 | Verified |
| Public page sweep, 14 pages × 3 widths | 42/42 | Verified |
| App-screen axe and contrast after the fix, light and dark | see 2.3 | Verified |
| Lighthouse local / production / final | 84 / 18 / 24 runs | Verified (lab) |
| Workflow simulation | 26/26 | Simulated |
| Cloudflare purge matrix | 104/104 | Simulated (mocked API) |
| Cache-rule consistency | 23/23 | Static check |
| Blue-green harness | 45/45 (re-run in the closing checks) | Simulated |

Every suite in this table except the page sweep and Lighthouse was run again in the closing checks (2.6).

## 14. Build, typecheck, lint

- `next build` with production settings: success, rebuilt after the contrast fix; the E2E and axe runs used that
  build.
- `tsc --noEmit`: 0 errors.
- `eslint` over tracked files: 0 errors, 1 pre-existing warning (`emptyHint` in `chat-panel.tsx`). The untracked
  `sitebuddy/` has lint errors locally; CI never sees it.
- `bash -n` on all deploy scripts: OK. The workflow YAML parses.

## 15. Outstanding real-server checks

Only the server or GitHub can confirm these:
1. A real blue-green switch with Docker, nginx and cloudflared, including the nginx probe on `127.0.0.1:8099`.
2. That `$RUNNER_TEMP/switch.log` and `tee` behave on GitHub's runner as simulated.
3. That staging's CloudPanel proxy keeps uploads working with the new Origin check. It should: `PUBLIC_URL` matches
   whatever Host CloudPanel sends. Upload one file on staging to confirm.
4. The staging vhost's `X-Forwarded-*` lines and the tunnel's public hostname target (commands in 2.5).
5. Field Core Web Vitals.
6. Push notification delivery on a real phone.

## 16. Handover

### Staging deployment checklist (after you approve committing and pushing)

**Before pushing**
1. [ ] You're on `staging` and the list of changed files is the one in section 12 (`git status`).
2. [ ] Commit only these files. Don't use `git add -A`: `sitebuddy/`, `shareanything.top-audit/` and
   `docs/seo-audit/evidence/*` stay out of git.

```powershell
git switch staging
git add .github/workflows/deploy.yml deploy/README.md deploy/production/blue-green.sh deploy/production/production-report.sh deploy/production/rollback-remote.sh docs/seo-audit/COMPETITOR_ANALYSIS.md server/admin.ts server/file-http.ts server/gif-http.ts server/push-http.ts server/socket.ts src/app/start/start-screen.tsx src/components/chat/channels.tsx src/components/chat/chat-panel.tsx src/components/chat/mentions.tsx src/components/chat/notification-menu.tsx src/components/chat/voice.tsx src/components/dialogs.tsx src/components/install-app.tsx src/components/logo.tsx src/components/media/file-preview.tsx src/components/media/media-manager.tsx src/components/media/share-dialog.tsx src/components/media/shared-file-view.tsx src/components/note-shell.tsx src/components/notepad.tsx src/components/protect-dialog.tsx src/components/rich-text-editor.tsx src/lib/chat.ts src/lib/identity.ts server/client-ip.ts server/upload-origin.ts docs/MONETIZATION_RESEARCH.md docs/readiness
git status
git commit -m "Readiness: safe file streaming, upload origin rules, trusted visitor IP for rate limits, AA contrast on coral buttons and hints, failure reports quote blue-green, recovery journal, audit report"
git push origin staging
gh run watch
```

The push sends three commits (49377e1, 045695a and the new one) and deploys staging: one container rebuild, a few
minutes. The production job doesn't run on a staging push.

**While it deploys, over SSH**

```bash
ssh ubuntu@137.23.57.199
cd /home/shareany/htdocs/shareanything.yashkumarram.com
docker compose ps                         # container Up (healthy)
docker compose logs --tail=100 -f         # watch for "File download failed" or crashes
curl -s https://shareanything.yashkumarram.com/healthz   # ok
# The open item from 2.5: the proxy must write the forwarded headers, and the app must listen on localhost only.
sudo grep -n "X-Forwarded\|proxy_pass" /etc/nginx/sites-enabled/shareanything.yashkumarram.com.conf
sudo ss -ltnp | grep -E ":(3020|3030)"
```

**After the Actions run is green, in a browser on staging**
3. [ ] Upload a file, download it, open its `/f/<id>` page and the QR code (confirms the Origin check behind
   CloudPanel).
4. [ ] Lock a note, then unlock it (the unlock limit now uses the new visitor-IP rule).
5. [ ] Chat between two browsers: send a message, a GIF search, a mention. Look at the coral buttons, your own bubble
   (dark text on coral) and the avatars, in light and dark, **on a phone as well**.
6. [ ] Open the admin panel and sign in.
7. [ ] `curl -sI https://shareanything.yashkumarram.com/api/files/<id>/raw` shows
   `Cache-Control: private, max-age=3600` and `X-Robots-Tag: noindex, nofollow, noarchive`.
8. [ ] Rate limit check from your own machine, wrong passwords only (replace `<admin-path>`). The ninth answer must be
   429 even though the first header value changes every time:
   ```bash
   for i in 1 2 3 4 5 6 7 8 9; do curl -s -o /dev/null -w "%{http_code} " -X POST -H "content-type: application/json" -H "X-Forwarded-For: 10.0.0.$i" -d '{"password":"wrong"}' https://shareanything.yashkumarram.com/<admin-path>/api/login; done
   ```
   This locks admin login from your address for 10 minutes.
9. [ ] Leave staging running for a while and re-check `docker compose logs` for errors before promoting.

### Staging rollback

Staging isn't blue-green, and its server folder is an rsync copy, not a git checkout. Roll back by reverting and
pushing: `git revert <commit>` then `git push origin staging`. CI syncs and rebuilds the previous code (a few
minutes). Staging data lives in its own Docker volume, so a rebuild doesn't touch notes or files.

### Production promotion checklist

1. [ ] Staging checks above all pass, and the staging Actions run is green.
2. [ ] Pick a quiet time (both slots run for ~5 s during the switch).
3. [ ] SSH to the server in a second window (commands below).
4. [ ] Promote, fast-forward only. `deploy/promote.ps1` refuses to run while untracked files exist (`sitebuddy/` etc.),
   so use the equivalent push. It is rejected if production isn't an ancestor of staging:
   ```powershell
   git fetch origin
   git push origin origin/staging:refs/heads/production
   gh run watch
   ```
5. [ ] The Actions run is green and the deploy step's last line is `LIVE SLOT: <new slot>`.
6. [ ] The site works: home page, `/new`, a note, an upload and download, a password lock.
7. [ ] Lighthouse on all 14 production pages (the five new guides go live with this deploy).
8. [ ] IndexNow ran (it only runs when public pages changed).

### Monitor production over SSH

```bash
ssh ubuntu@137.23.57.199
cd /home/shareanytop/htdocs/shareanything.top
bash deploy/production/blue-green.sh status        # state file, router's answer, images; last line LIVE SLOT: …
ls -la .bluegreen/                                 # 'pending' must NOT exist after a finished run
docker compose -f compose.prod.yml ps              # one app slot Up (healthy), router, cloudflared
docker compose -f compose.prod.yml logs --tail=100 -f router app-blue app-green
curl -s https://shareanything.top/healthz          # ok
curl -sI https://shareanything.top/ | grep -i cf-cache-status   # DYNAMIC (edge cache stays off)
```

### Production rollback

- From GitHub (also purges the cache): Actions → Deploy ShareAnything → Run workflow → `production`,
  `rollback-production`, or `gh workflow run deploy.yml --ref production -f operation=rollback-production`.
- Over SSH: `bash deploy/production/blue-green.sh rollback`, then `status`. Edge caching is off, so there's no purge
  needed today.
- If a run says `LIVE SLOT: UNKNOWN` or was cut off: run `bash deploy/production/blue-green.sh status`, check which slot
  actually serves (`docker compose -f compose.prod.yml ps`, the site itself), then
  `bash deploy/production/blue-green.sh recover <blue|green>`. Deploys and rollbacks refuse until it's settled.

## 17. Remaining risks

- The blue-green and workflow behaviour is proven with fakes, not a real server (section 15).
- During a switch both slots share one data volume for ~5 s; edits in that window can be lost.
- Staging's proxy headers are confirmed from CloudPanel's template and outside probes, not from the live vhost (2.5).
- Other people's names in chat are coloured text below 4.5:1 in dark mode (2.7). Pre-existing.
- The Cloudflare address list in `server/client-ip.ts` is a copy; refresh it if Cloudflare publishes new ranges.
- The contrast fix changes how the coral buttons and your own chat bubble look (dark text instead of white). It was
  checked in Chrome at 1280 px; look at it once on a phone on staging.
- `CLOUDFLARE_PURGE_TOKEN` is not set. That's fine while caching is off, and required before it is ever turned on.
- No field performance data yet.

## 18. Actions that need your approval

1. **Commit** this round's changes on `staging` (the list in section 12).
2. **Push `staging`**, which deploys to shareanything.yashkumarram.com.
3. **Promote to production**, which pushes `production` and runs the blue-green deploy on shareanything.top.
4. Later, separately: setting `CLOUDFLARE_PURGE_TOKEN` and ever turning edge caching on; anything from the
   monetization research.
