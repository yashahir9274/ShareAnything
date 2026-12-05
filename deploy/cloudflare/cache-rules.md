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
4. Only then create the cache rule: Caching → Cache Rules → Create rule → Edit expression, paste the expression
   below, then **Eligible for cache**, Edge TTL **Use cache-control header if present, cache request with Cloudflare's
   default TTL for the response status if not**, Browser TTL **Respect origin**. Deploy.
5. Check: `curl -sI https://shareanything.top/faq | grep -i cf-cache-status` shows `MISS`, then `HIT` on a second
   request. A note such as `https://shareanything.top/some-note` must show `DYNAMIC`.

To turn it off: disable the rule. Nothing else depends on it.

## Rule expression

```
(http.host eq "shareanything.top"
 and http.request.method in {"GET" "HEAD"}
 and http.request.uri.query eq ""
 and http.request.uri.path in {"/" "/how-it-works" "/online-notepad" "/online-clipboard" "/share-text-between-phone-and-pc" "/send-files-without-signup" "/share-documents-online" "/password-protected-notepad" "/pastebin-alternative" "/notepad-pw-alternative" "/wetransfer-alternative" "/faq" "/privacy" "/terms"})
```

The pages already send `Cache-Control: s-maxage=31536000` (Next.js static pages), so Cloudflare keeps them until the
purge after the next deploy. `_next/static/*` files are content-hashed and are cached by Cloudflare's defaults already.
