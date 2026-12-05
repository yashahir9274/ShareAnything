#!/usr/bin/env bash
# Blue-green deploy for the production stack (compose.prod.yml). Runs ON THE SERVER, from the deploy folder.
#
#   bash deploy/production/blue-green.sh <image-tag>   build this checkout, start the idle slot, switch to it
#   bash deploy/production/blue-green.sh rollback      switch back to the previous slot (its image is kept)
#   bash deploy/production/blue-green.sh status        show which slot is live
#
# The old slot only stops after the new one passes its health check and the router points at it,
# so a broken build never takes the site down: the script stops and the old slot stays live.
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f compose.prod.yml)
STATE=.bluegreen
mkdir -p "$STATE"
touch .env && chmod 600 .env

ACTIVE=$(cat "$STATE/active" 2>/dev/null || echo none)
other() { [ "$1" = blue ] && echo green || echo blue; }
env_get() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }
env_set() { { grep -vE "^$1=" .env || true; echo "$1=$2"; } > .env.tmp && mv .env.tmp .env && chmod 600 .env; }

ARG="${1:?usage: blue-green.sh <image-tag> | rollback | status}"

if [ "$ARG" = status ]; then
  echo "live slot: $ACTIVE"
  echo "blue:  $(env_get BLUE_TAG)"
  echo "green: $(env_get GREEN_TAG)"
  "${COMPOSE[@]}" ps
  exit 0
fi

if [ -z "$(env_get TUNNEL_TOKEN)" ]; then
  echo "TUNNEL_TOKEN is not set in $(pwd)/.env: run on the server: sudo bash deploy/production/set-tunnel-token.sh" >&2
  exit 1
fi

if [ "$ARG" = rollback ]; then
  [ "$ACTIVE" != none ] || { echo "Nothing deployed yet." >&2; exit 1; }
  NEXT=$(other "$ACTIVE")
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  [ -n "$(env_get "$TAG_VAR")" ] || { echo "No previous image for $NEXT." >&2; exit 1; }
  echo "Rolling back: $ACTIVE → $NEXT ($(env_get "$TAG_VAR"))"
else
  TAG="$ARG"
  NEXT=$([ "$ACTIVE" = blue ] && echo green || echo blue)
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  echo "Live: $ACTIVE. Deploying $TAG to $NEXT."
  docker build -t "shareanything-prod:$TAG"     --build-arg PUBLIC_URL=https://shareanything.top     --build-arg SITE_INDEXABLE=1     .
  env_set "$TAG_VAR" "$TAG"
fi

# 1. Start the idle slot and wait until it is healthy.
"${COMPOSE[@]}" up -d --no-deps --force-recreate "app-$NEXT"
CID=$("${COMPOSE[@]}" ps -q "app-$NEXT")
STATUS=starting
for _ in $(seq 1 60); do
  STATUS=$(docker inspect -f '{{.State.Health.Status}}' "$CID" 2>/dev/null || echo missing)
  [ "$STATUS" = healthy ] || [ "$STATUS" = unhealthy ] && break
  sleep 3
done
if [ "$STATUS" != healthy ]; then
  echo "app-$NEXT is $STATUS; $ACTIVE stays live." >&2
  docker logs --tail 80 "$CID" >&2 || true
  "${COMPOSE[@]}" stop "app-$NEXT" || true
  exit 1
fi

# 2. Point the router at it (graceful reload: open connections finish on the old slot).
printf 'upstream live { server app-%s:3000; }\n' "$NEXT" > "$STATE/upstream.conf"
if [ -z "$("${COMPOSE[@]}" ps -q --status running router)" ]; then
  "${COMPOSE[@]}" up -d router
  sleep 2
else
  "${COMPOSE[@]}" exec -T router nginx -t
  "${COMPOSE[@]}" exec -T router nginx -s reload
fi
"${COMPOSE[@]}" up -d cloudflared
echo "$NEXT" > "$STATE/active"

PORT=$(env_get ROUTER_PORT); PORT=${PORT:-3030}
for _ in $(seq 1 10); do
  curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null && break
  sleep 2
done
curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null || { echo "Router check failed after switch; run: bash $0 rollback" >&2; exit 1; }
echo "Live slot is now $NEXT."

# 3. Retire the old slot. Stopping it saves its pending notes to the shared volume (SIGTERM handler);
#    its visitors' live-sync sockets reconnect to the new slot by themselves.
if [ "$ACTIVE" != none ] && [ "$ACTIVE" != "$NEXT" ]; then
  sleep 5
  "${COMPOSE[@]}" stop -t 30 "app-$ACTIVE"
fi

# Keep only the images the two slots use (so rollback always works); drop older ones.
KEEP="$(env_get BLUE_TAG) $(env_get GREEN_TAG)"
docker images shareanything-prod --format '{{.Tag}}' | while read -r T; do
  case " $KEEP " in *" $T "*) ;; *) docker rmi "shareanything-prod:$T" >/dev/null 2>&1 || true ;; esac
done

"${COMPOSE[@]}" ps
