#!/usr/bin/env bash
# Tells IndexNow search engines (Bing, Yandex, Seznam, Naver and others) that the public pages changed,
# so they recrawl them within hours instead of days. Google doesn't use IndexNow.
#
#   bash deploy/production/indexnow.sh            submit every page in the live sitemap
#   bash deploy/production/indexnow.sh URL...     submit only these addresses
#
# The key is the file public/<key>.txt. It's public by design: engines fetch it from the site to check
# that a submission really comes from the site's owner. CI runs this after a production deploy when
# the public pages changed (.github/workflows/deploy.yml). Runs anywhere with curl and internet access.
set -euo pipefail

cd "$(dirname "$0")/../.."
SITE="https://shareanything.top"
HOST="shareanything.top"

KEY_FILE=$(ls public/*.txt 2>/dev/null | grep -E '/[0-9a-f]{32}\.txt$' | head -n1 || true)
[ -n "$KEY_FILE" ] || { echo "No IndexNow key file (public/<32 hex>.txt)." >&2; exit 1; }
KEY=$(basename "$KEY_FILE" .txt)

# The engines reject submissions until the key file is live.
LIVE_KEY=$(curl -fsS "$SITE/$KEY.txt" || true)
[ "$LIVE_KEY" = "$KEY" ] || { echo "$SITE/$KEY.txt isn't serving the key yet; deploy first." >&2; exit 1; }

if [ "$#" -gt 0 ]; then
  URLS=("$@")
else
  mapfile -t URLS < <(curl -fsS "$SITE/sitemap.xml" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g')
fi
[ "${#URLS[@]}" -gt 0 ] || { echo "No addresses to submit." >&2; exit 1; }

LIST=$(printf '"%s",' "${URLS[@]}"); LIST="[${LIST%,}]"
BODY=$(printf '{"host":"%s","key":"%s","keyLocation":"%s/%s.txt","urlList":%s}' "$HOST" "$KEY" "$SITE" "$KEY" "$LIST")

# 200 = accepted, 202 = accepted while the key is being checked. Anything else is an error.
CODE=$(curl -sS -o /tmp/indexnow-response -w '%{http_code}' -X POST "https://api.indexnow.org/indexnow" \
  -H 'Content-Type: application/json; charset=utf-8' --data "$BODY")
case "$CODE" in
  200|202) echo "IndexNow accepted ${#URLS[@]} addresses (HTTP $CODE)." ;;
  *) echo "IndexNow answered HTTP $CODE:" >&2; cat /tmp/indexnow-response >&2 || true; exit 1 ;;
esac
