#!/usr/bin/env bash
# Purges the public pages (the URLs in the live sitemap) from Cloudflare's cache after a production deploy,
# so visitors never get cached HTML that points at JavaScript from the previous build.
#
# Needs CLOUDFLARE_ZONE_ID and CLOUDFLARE_PURGE_TOKEN (an API token with only "Zone > Cache Purge > Purge" on
# shareanything.top). Without the token it does nothing, which is safe while the edge cache rule is off.
# Notes, /new, /f/*, /api/* and anything else are never cached (deploy/cloudflare/cache-rules.md), so they're never purged.
set -euo pipefail

SITE="${PUBLIC_URL:-https://shareanything.top}"
if [ -z "${CLOUDFLARE_PURGE_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ZONE_ID:-}" ]; then
  echo "No CLOUDFLARE_PURGE_TOKEN / CLOUDFLARE_ZONE_ID: skipping the cache purge."
  exit 0
fi

# Public pages from the sitemap, plus the files that list them.
mapfile -t URLS < <(curl -fsS "$SITE/sitemap.xml" | grep -o '<loc>[^<]*</loc>' | sed 's/<\/\?loc>//g')
URLS+=("$SITE/sitemap.xml" "$SITE/robots.txt" "$SITE/llms.txt")
[ "${#URLS[@]}" -gt 3 ] || { echo "Sitemap had no URLs; not purging." >&2; exit 1; }

# The API takes up to 30 URLs per call.
for ((i = 0; i < ${#URLS[@]}; i += 30)); do
  BATCH=("${URLS[@]:i:30}")
  BODY=$(printf '%s\n' "${BATCH[@]}" | python3 -c 'import json,sys; print(json.dumps({"files": [l.strip() for l in sys.stdin if l.strip()]}))')
  RESPONSE=$(curl -fsS -X POST "https://api.cloudflare.com/client/v4/zones/${CLOUDFLARE_ZONE_ID}/purge_cache" \
    -H "Authorization: Bearer ${CLOUDFLARE_PURGE_TOKEN}" -H "Content-Type: application/json" --data "$BODY")
  echo "$RESPONSE" | grep -q '"success":true' || { echo "Purge failed: $RESPONSE" >&2; exit 1; }
done
echo "Purged ${#URLS[@]} public URLs from Cloudflare's cache."
