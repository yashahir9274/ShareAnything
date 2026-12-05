# Cloudflare edge cache for the public pages

Status: **prepared, not switched on.** It goes live only after the purge token below exists, because cached HTML
from an old build would point at JavaScript files the new build no longer has.

## What gets cached

Only the public pages, by exact path, with **no query string**, for GET and HEAD:

```
/  /how-it-works  /online-notepad  /online-clipboard  /share-text-between-phone-and-pc
/send-files-without-signup  /share-documents-online  /password-protected-notepad  /pastebin-alternative
/notepad-pw-alternative  /wetransfer-alternative  /faq  /privacy  /terms
```

Never cached (they don't match the rule): every note (`/<any-name>`), `/new`, `/?app=1`, `/?new`, `/start`,
`/f/*` file pages, `/api/*`, `/socket.io/*`, `/sw.js`, the admin path, and anything with a query string.
Notes are not cached even when they share a name's shape, because the rule lists exact paths only and the page
names are reserved (`RESERVED_NOTE_IDS` in `src/lib/note-types.ts`), so no note can live at them.

When a page is added to `PUBLIC_PAGES` (`src/lib/site.ts`), add its path to the rule too.

## Owner steps (in this order)

1. In the Cloudflare dashboard: My Profile → API Tokens → Create Token → Custom token.
   Permission: **Zone → Cache Purge → Purge**. Zone resources: **Include → Specific zone → shareanything.top**.
   Nothing else.
2. In GitHub: repository → Settings → Secrets and variables → Actions → New repository secret,
   name `CLOUDFLARE_PURGE_TOKEN`, value the token.
3. Push a production deploy and check the "Purge public pages from Cloudflare cache" step says
   `Purged N public URLs` (until step 2 it says it's skipping).
4. In GitHub: Settings → Secrets and variables → Actions → **Variables** tab → New repository variable,
   name `CLOUDFLARE_CACHE_ENABLED`, value `true`. From now on a missing or rejected token **fails** the deploy and the
   rollback instead of skipping, so the cache can't silently go stale. (Values other than `true`/`false` also fail,
   so a typo can't switch the check off.)
5. Only then create the cache rule: Caching → Cache Rules → Create rule → Edit expression, paste the expression
   below, then **Eligible for cache**, Edge TTL **Use cache-control header if present, cache request with Cloudflare's
   default TTL for the response status if not**, Browser TTL **Respect origin**. Deploy.
6. Check: `curl -sI https://shareanything.top/faq | grep -i cf-cache-status` shows `MISS`, then `HIT` on a second
   request. A note such as `https://shareanything.top/some-note` must show `DYNAMIC`.

To turn it off: disable the rule first, then set `CLOUDFLARE_CACHE_ENABLED` to `false` (or delete it). In that order,
there's never a moment when pages are cached but a failed purge is allowed.

## Rollback must purge the cache

While the rule is on, **every rollback must be followed by a purge**: the cached pages belong to the build you just
took down and point at its JavaScript files, which the previous slot doesn't have.

- **Preferred:** GitHub → Actions → Deploy ShareAnything → Run workflow → branch `production`, operation
  `rollback-production` (or `gh workflow run deploy.yml --ref production -f operation=rollback-production`).
  It runs the usual `blue-green.sh rollback` on the server, then the purge. The purge also runs if the rollback step
  failed, because `blue-green.sh` can fail after the router has already switched slots; purging when nothing changed
  is harmless. If the purge fails, the run fails with "Production WAS rolled back, but the Cloudflare cache purge
  failed" and the steps to purge by hand.
- **Manual rollback over SSH** (`bash deploy/production/blue-green.sh rollback`): it does **not** purge the cache
  (it only prints a reminder). While caching is on, a purge straight after is **required**, from any machine with the
  token, `CLOUDFLARE_PURGE_TOKEN=… CLOUDFLARE_ZONE_ID=… bash deploy/production/cloudflare-purge.sh`,
  or in the dashboard: Caching → Configuration → Purge Everything.

While the rule is off, the rollback's purge step just says there's nothing to purge.

## When a purge fails

A failed purge never undoes the deploy or the rollback: the slot switch has already happened and stays. The run
turns red, the purge step shows a `Cloudflare cache purge failed` error, and the last step ("Explain what happened",
`deploy/production/production-report.sh`) says which build is live and what to do.

The cache is then **stale**: Cloudflare can keep serving the public pages it cached from the other build. That HTML
loads JavaScript files (`/_next/static/...`) the live slot doesn't have, so those pages may fail to load scripts.
The pages send `s-maxage=31536000`, so they stay stale **until a purge succeeds** (or Cloudflare evicts them); they
don't expire on their own in any useful time. Notes, `/new`, `/f/*` and the API are never cached, so they're
unaffected. Fix it straight away with Caching → Configuration → Purge Everything, by running
`cloudflare-purge.sh` with the token, or by rerunning the workflow once the cause (usually the token) is fixed.

The purge script retries network errors, HTTP 429 and 5xx (3 attempts per request, 10 s to connect, 30 s per
attempt, at most 120 s of waiting per run, and a 10-minute limit on the step), then fails; it doesn't retry a
rejected token (401/403) or a malformed reply.

## Token scope

The token needs exactly one permission, **Zone → Cache Purge → Purge**, on the one zone `shareanything.top`.
Don't reuse a broader token (DNS, zone settings, Workers or account access): it would sit in GitHub Actions and be
usable by every workflow run on this repository.

## Rule expression

```
(http.host eq "shareanything.top"
 and http.request.method in {"GET" "HEAD"}
 and http.request.uri.query eq ""
 and http.request.uri.path in {"/" "/how-it-works" "/online-notepad" "/online-clipboard" "/share-text-between-phone-and-pc" "/send-files-without-signup" "/share-documents-online" "/password-protected-notepad" "/pastebin-alternative" "/notepad-pw-alternative" "/wetransfer-alternative" "/faq" "/privacy" "/terms"})
```

The pages already send `Cache-Control: s-maxage=31536000` (Next.js static pages), so Cloudflare keeps them until the
purge after the next deploy. `_next/static/*` files are content-hashed and are cached by Cloudflare's defaults already.
