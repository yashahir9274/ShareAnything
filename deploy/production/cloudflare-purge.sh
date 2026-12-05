#!/usr/bin/env bash
# Purges the public pages (the URLs in the live sitemap) from Cloudflare's cache, so visitors never get cached HTML
# that points at JavaScript from another build. CI runs it after every production deploy and every CI rollback
# (.github/workflows/deploy.yml: the production job and the rollback-production operation).
#
#   CLOUDFLARE_PURGE_TOKEN    API token with only "Zone > Cache Purge > Purge" on shareanything.top
#   CLOUDFLARE_ZONE_ID        the zone's id (32 hex characters)
#   CLOUDFLARE_CACHE_ENABLED  "true" once the edge cache rule is on (GitHub repository variable). Then a missing
#                             token or zone id is an error. Unset or "false": nothing is cached, so a missing token
#                             is skipped. Any other value is an error, so a typo can't switch the check off.
#   PUBLIC_URL                optional; if set it must be exactly https://shareanything.top. No other host is purged.
#   PURGE_RETRY_DELAY         optional, seconds before the first retry (default 3, at most 30; the tests use 0).
#
# The sitemap must be a <urlset> in the sitemaps.org namespace whose every child is a <url> with exactly one <loc>,
# and every URL must be https://shareanything.top/... (no other host, scheme, port, credentials, query string or
# fragment, so the list matches the cache rule, which caches only URLs without a query string).
# Anything else stops the script before anything is purged. Cloudflare's reply must be JSON whose top-level
# "success" is the boolean true.
#
# Each request gets 10 s to connect and 30 s in all, and up to 3 attempts: network errors, HTTP 429 and any 5xx are
# retried after a doubling delay, or after Cloudflare's Retry-After (seconds or an HTTP date), capped at 30 s. All
# waiting in one run is capped at 120 s, so a run makes at most 3 attempts of at most 30 s per request plus 120 s of
# waiting; CI also limits the step to 10 minutes. Other failures (400, 401, 403, a malformed reply) are not retried.
# Exit status: 0 purged or skipped, 1 failed.
# Notes, /new, /f/*, /api/* and anything else are never cached (deploy/cloudflare/cache-rules.md), so they're never purged.
set -euo pipefail

ORIGIN="https://shareanything.top"
API="https://api.cloudflare.com/client/v4"
BATCH_SIZE=30 # Cloudflare's limit for purge-by-URL
MAX_ATTEMPTS=3
RETRY_BUDGET=120
CURL_OPTS=(--silent --show-error --proto =https --max-redirs 0 --connect-timeout 10 --max-time 30)

fail() {
  printf '%s\n' "$@" >&2
  if [ "${GITHUB_ACTIONS:-}" = true ]; then echo "::error title=Cloudflare cache purge failed::$1"; fi
  exit 1
}

case "$(printf '%s' "${CLOUDFLARE_CACHE_ENABLED:-}" | tr '[:upper:]' '[:lower:]')" in
  true | 1 | yes) CACHE_ENABLED=1 ;;
  "" | false | 0 | no) CACHE_ENABLED=0 ;;
  *) fail "CLOUDFLARE_CACHE_ENABLED='${CLOUDFLARE_CACHE_ENABLED}' isn't true or false; refusing to guess." ;;
esac

SITE="${PUBLIC_URL:-$ORIGIN}"
SITE="${SITE%/}"
[ "$SITE" = "$ORIGIN" ] || fail "PUBLIC_URL='${PUBLIC_URL}' isn't ${ORIGIN}; this script only purges ${ORIGIN}."

RETRY_DELAY="${PURGE_RETRY_DELAY:-3}"
{ [[ "$RETRY_DELAY" =~ ^[0-9]+$ ]] && [ "$RETRY_DELAY" -le 30 ]; } || fail "PURGE_RETRY_DELAY must be 0-30 seconds."

if [ -z "${CLOUDFLARE_PURGE_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ZONE_ID:-}" ]; then
  if [ "$CACHE_ENABLED" = 1 ]; then
    fail "Edge caching is on (CLOUDFLARE_CACHE_ENABLED) but CLOUDFLARE_PURGE_TOKEN or CLOUDFLARE_ZONE_ID is missing:" \
      "the cache can't be purged, so visitors may get pages from the previous build. Add the secret, or purge in the dashboard."
  fi
  MSG="Edge caching is off and CLOUDFLARE_PURGE_TOKEN or CLOUDFLARE_ZONE_ID isn't set: nothing to purge."
  echo "$MSG"
  if [ "${GITHUB_ACTIONS:-}" = true ]; then echo "::notice title=Cloudflare purge skipped::$MSG"; fi
  exit 0
fi
[[ "$CLOUDFLARE_ZONE_ID" =~ ^[0-9a-f]{32}$ ]] || fail "CLOUDFLARE_ZONE_ID isn't a 32-character hex zone id."
[[ "$CLOUDFLARE_PURGE_TOKEN" =~ ^[A-Za-z0-9_-]+$ ]] || fail "CLOUDFLARE_PURGE_TOKEN has characters an API token can't have."

WORK=$(mktemp -d)
FILES=(auth sitemap.xml batches body response headers verdict)
cleanup() { for f in "${FILES[@]}"; do rm -f -- "$WORK/$f"; done; rmdir -- "$WORK" 2>/dev/null || true; }
trap cleanup EXIT
# The token goes in a private file, not on curl's command line where other processes could read it.
(umask 077 && printf 'Authorization: Bearer %s\n' "$CLOUDFLARE_PURGE_TOKEN" > "$WORK/auth")

WAITED=0
# request OUTFILE CURL_ARGS...  Sets HTTP (status, or 000) and RC (curl's exit code) from the last attempt.
# Retries network errors, 429 and 5xx up to MAX_ATTEMPTS times, waiting at most RETRY_BUDGET seconds per run.
request() {
  local out=$1 attempt=1 delay=$RETRY_DELAY wait why ra
  shift
  while :; do
    RC=0
    HTTP=$(curl "${CURL_OPTS[@]}" -D "$WORK/headers" -o "$out" -w '%{http_code}' "$@") || RC=$?
    HTTP=${HTTP:-000}
    case "$RC" in
      0) [[ "$HTTP" =~ ^(429|5[0-9][0-9])$ ]] || return 0; why="HTTP $HTTP" ;;
      5 | 6 | 7 | 16 | 18 | 28 | 35 | 52 | 55 | 56) why="curl exit $RC" ;;
      *) return 0 ;;
    esac
    [ "$attempt" -lt "$MAX_ATTEMPTS" ] || return 0
    wait=$delay
    if [ "$RC" = 0 ] && [ -f "$WORK/headers" ]; then
      ra=$(retry_after "$WORK/headers")
      if [ -n "$ra" ]; then wait=$ra; fi
    fi
    if [ $((WAITED + wait)) -gt "$RETRY_BUDGET" ]; then
      echo "Attempt $attempt failed ($why); the ${RETRY_BUDGET}s retry budget is used up." >&2
      return 0
    fi
    echo "Attempt $attempt of $MAX_ATTEMPTS failed ($why); retrying in ${wait}s." >&2
    sleep "$wait"
    WAITED=$((WAITED + wait))
    attempt=$((attempt + 1))
    delay=$((delay * 2))
  done
}
# retry_after HEADERFILE  Prints the last Retry-After header as whole seconds, capped at 30: either "120" or an HTTP
# date such as "Wed, 21 Oct 2026 07:28:00 GMT" (a date in the past gives 0). Prints nothing if absent or unreadable.
retry_after() {
  python3 -I -c '
import sys, math, time, email.utils
from datetime import timezone
value = None
for line in open(sys.argv[1], encoding="latin-1"):
    name, _, rest = line.partition(":")
    if name.strip().lower() == "retry-after":
        value = rest.strip()
if value:
    if value.isdigit():
        print(min(int(value), 30))
    else:
        try:
            when = email.utils.parsedate_to_datetime(value)
        except (TypeError, ValueError, IndexError):
            sys.exit(0)
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        print(min(max(0, math.ceil(when.timestamp() - time.time())), 30))
' "$1" 2>/dev/null | tr -d '\r' || true
}
network_why() {
  case "$1" in
    6) echo "couldn't resolve the host" ;;
    7) echo "couldn't connect" ;;
    28) echo "timed out" ;;
    35 | 60) echo "TLS error" ;;
    47) echo "unexpected redirect" ;;
    63) echo "reply too large" ;;
    *) echo "network error" ;;
  esac
}

# 1. Fetch the live sitemap (no redirects, at most 5 MB).
request "$WORK/sitemap.xml" --max-filesize 5000000 "$ORIGIN/sitemap.xml"
[ "$RC" = 0 ] || fail "Couldn't fetch $ORIGIN/sitemap.xml: $(network_why "$RC") (curl exit $RC); nothing was purged."
[ "$HTTP" = 200 ] || fail "$ORIGIN/sitemap.xml returned HTTP $HTTP; nothing was purged."

# 2. Check the sitemap's structure and every URL. Writes one line per batch: "<url count><TAB><JSON body>".
RC=0
python3 -I - "$ORIGIN" "$WORK/sitemap.xml" "$BATCH_SIZE" "$WORK/batches" <<'PY' || RC=$?
import json, re, sys, xml.etree.ElementTree as ET
from urllib.parse import urlsplit

origin, path, size, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
host = urlsplit(origin).hostname
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
OPTIONAL = {NS + "lastmod", NS + "changefreq", NS + "priority"}

raw = open(path, "rb").read()
if re.search(rb"<!(DOCTYPE|ENTITY)", raw, re.I):
    sys.exit("The sitemap has a DOCTYPE or ENTITY declaration; refusing to parse it.")
try:
    root = ET.fromstring(raw)
except ET.ParseError as e:
    sys.exit(f"The sitemap isn't well-formed XML: {e}")
if root.tag != NS + "urlset":
    sys.exit(f"The sitemap's root is <{root.tag}>, not <urlset> in the sitemaps.org 0.9 namespace "
             "(sitemap indexes aren't supported).")

ALLOWED = re.compile(r"[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]+")  # RFC 3986 characters only, already %-encoded

def url_problem(url):
    if len(url) > 2048 or not ALLOWED.fullmatch(url):
        return "malformed (characters outside RFC 3986, or too long)"
    try:
        p = urlsplit(url)
        port = p.port
    except ValueError as e:
        return f"malformed ({e})"
    if p.scheme != "https":
        return f"scheme '{p.scheme}' isn't https"
    if p.username is not None or p.password is not None or "@" in p.netloc:
        return "contains credentials"
    if port is not None or p.netloc.endswith(":"):
        return "has a port"
    if p.hostname != host or p.netloc != host:
        return f"host '{p.netloc}' isn't {host}"
    if p.fragment or "#" in url:
        return "has a fragment"
    if p.query or "?" in url:
        return "has a query string (the cache rule caches only URLs without one)"
    if not p.path.startswith("/"):
        return "path doesn't start with /"
    if re.search(r"%(?![0-9A-Fa-f]{2})", url):
        return "has a broken %-escape"
    return None

urls, bad = [], []
for i, entry in enumerate(root, 1):
    where = f"entry {i}"
    if entry.tag != NS + "url":
        bad.append(f"  {where}: <{entry.tag}> isn't a <url> in the sitemap namespace")
        continue
    locs = [c for c in entry if c.tag == NS + "loc"]
    # Extensions in other namespaces (image:, xhtml:link, video:) are allowed and ignored.
    unexpected = [c.tag for c in entry
                  if c.tag != NS + "loc" and (c.tag.startswith(NS) or not c.tag.startswith("{")) and c.tag not in OPTIONAL]
    if len(locs) != 1:
        bad.append(f"  {where}: has {len(locs)} <loc> elements, not 1")
    elif unexpected:
        bad.append(f"  {where}: unexpected elements {unexpected}")
    elif len(locs[0]):
        bad.append(f"  {where}: <loc> contains elements")
    else:
        url = (locs[0].text or "").strip()
        why = url_problem(url)
        if why:
            bad.append(f"  {where} {url!r}: {why}")
        elif url not in urls:
            urls.append(url)
if bad:
    print("Sitemap problems:\n" + "\n".join(bad[:20]) + (f"\n  ...and {len(bad) - 20} more" if len(bad) > 20 else ""),
          file=sys.stderr)
    sys.exit(1)
if not urls:
    sys.exit("The sitemap has no URLs.")
if len(urls) > 50000:
    sys.exit(f"The sitemap has {len(urls)} URLs, more than a sitemap may hold.")
for extra in ("/sitemap.xml", "/robots.txt", "/llms.txt"):
    if origin + extra not in urls:
        urls.append(origin + extra)
with open(out, "w", newline="\n") as f:
    for i in range(0, len(urls), size):
        batch = urls[i:i + size]
        f.write(f"{len(batch)}\t{json.dumps({'files': batch})}\n")
PY
[ "$RC" = 0 ] || fail "The sitemap failed validation, so nothing was purged (details above)."

TOTAL=0
while IFS=$'\t' read -r N _; do TOTAL=$((TOTAL + N)); done < "$WORK/batches"

# 3. Purge each batch. A network error, a non-200 status, a reply that isn't JSON, or anything but a top-level
#    "success": true fails the script (after retries, for network errors, 429 and 5xx).
DONE=0
while IFS=$'\t' read -r N BODY; do
  printf '%s' "$BODY" > "$WORK/body"
  : > "$WORK/response"
  request "$WORK/response" -X POST -H @"$WORK/auth" -H "Content-Type: application/json" \
    --data-binary @"$WORK/body" "$API/zones/${CLOUDFLARE_ZONE_ID}/purge_cache" < /dev/null
  if [ "$RC" != 0 ]; then
    fail "Purge failed after $DONE of $TOTAL URLs: $(network_why "$RC") talking to Cloudflare (curl exit $RC)." \
      "The edge cache may still hold pages from another build."
  fi
  VRC=0
  python3 -I - "$WORK/response" > "$WORK/verdict" <<'PY' || VRC=$?
import json, sys
raw = open(sys.argv[1], "rb").read()
try:
    data = json.loads(raw.decode("utf-8"))
except (UnicodeDecodeError, ValueError):
    print("the reply isn't JSON: " + " ".join(raw[:300].decode("utf-8", "replace").split()))
    sys.exit(3)
if not isinstance(data, dict) or "success" not in data:
    print('the reply has no top-level "success" field')
    sys.exit(3)
errors = data.get("errors") if isinstance(data.get("errors"), list) else []
msgs = "; ".join(f"{e.get('code', '?')}: {e.get('message', '')}" if isinstance(e, dict) else str(e) for e in errors)
if data["success"] is True:
    print("ok")
    sys.exit(0)
print("success is " + json.dumps(data["success"]) + (f" ({msgs})" if msgs else ""))
sys.exit(2)
PY
  VERDICT=$(tr -d '\r' < "$WORK/verdict")
  if [ "$HTTP" != 200 ] || [ "$VRC" != 0 ]; then
    MSG="Purge failed after $DONE of $TOTAL URLs (HTTP $HTTP): $VERDICT"
    case "$HTTP" in
      401 | 403) fail "$MSG" "The token is invalid or lacks Zone > Cache Purge > Purge on this zone." ;;
      429) fail "$MSG" "Cloudflare rate-limited the purge even after retries; purge in the dashboard or rerun later." ;;
      5??) fail "$MSG" "Cloudflare's API had an error even after retries; purge in the dashboard or rerun later." ;;
      *) fail "$MSG" ;;
    esac
  fi
  DONE=$((DONE + N))
done < "$WORK/batches"
[ "$DONE" -gt 0 ] && [ "$DONE" = "$TOTAL" ] || fail "Internal error: purged $DONE URLs but expected $TOTAL."
echo "Purged $TOTAL public URLs from Cloudflare's cache."
