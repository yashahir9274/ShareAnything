#!/usr/bin/env bash
# Blue-green deploy for the production stack (compose.prod.yml). Runs ON THE SERVER, from the deploy folder.
#
#   bash deploy/production/blue-green.sh <image-tag>   build this checkout, start the idle slot, switch to it
#   bash deploy/production/blue-green.sh rollback      switch back to the previous slot (its image is kept)
#   bash deploy/production/blue-green.sh status        show which slot is live
#
# The old slot only stops after the new one passes its health check and the router points at it,
# so a broken build never takes the site down: the script stops and the old slot stays live.
#
# State, in the order it changes:
#   .env BLUE_TAG / GREEN_TAG   the image each slot runs. compose reads them, so the idle slot's tag is written just
#                               before that slot starts; if anything fails before the switch, the old tag is put back,
#                               so a later rollback still finds the last good image.
#   .bluegreen/upstream.conf    which slot nginx should serve. Replaced atomically, and restored if nginx rejects it.
#   .bluegreen/active           which slot is live. Written only after nginx itself confirms it serves that slot.
#   .bluegreen/uncertain        written when nginx's state couldn't be confirmed; deploys and rollbacks then stop
#                               until the router answers again (see "status").
# The last line of every run says which slot is live: "LIVE SLOT: <slot>" or "LIVE SLOT: UNKNOWN".
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f compose.prod.yml)
STATE=.bluegreen
UPSTREAM="$STATE/upstream.conf"
# upstream.conf also holds a tiny server on this port, bound to 127.0.0.1 inside the router container (never reachable
# through the tunnel), that answers with the slot nginx has actually loaded.
PROBE_PORT=8099
mkdir -p "$STATE"
touch .env && chmod 600 .env

ACTIVE=$(cat "$STATE/active" 2>/dev/null || echo none)
other() { [ "$1" = blue ] && echo green || echo blue; }
env_get() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }
env_set() { { grep -vE "^$1=" .env || true; echo "$1=$2"; } > .env.tmp && mv .env.tmp .env && chmod 600 .env; }
env_unset() { { grep -vE "^$1=" .env || true; } > .env.tmp && mv .env.tmp .env && chmod 600 .env; }

write_upstream() { # SLOT FILE
  cat > "$2" <<EOF
upstream live { server app-$1:3000; }
# Written by deploy/production/blue-green.sh. Answers "$1" only inside the router container, so the script can ask
# nginx which slot it really serves.
server { listen 127.0.0.1:$PROBE_PORT; access_log off; location / { default_type text/plain; return 200 "$1\n"; } }
EOF
}
# The slot nginx is serving right now ("blue" or "green"), or nothing if the router is down or can't say
# (for example while it still runs an upstream.conf from before this check existed).
router_slot() {
  local s
  s=$("${COMPOSE[@]}" exec -T router wget -qO- -T 2 "http://127.0.0.1:$PROBE_PORT/" 2>/dev/null | tr -d '[:space:]') || true
  case "$s" in blue | green) echo "$s" ;; *) echo "" ;; esac
}
# Waits up to 15 s for nginx to serve SLOT (a reload is applied asynchronously); prints what it serves at the end.
wait_router_slot() {
  local s=""
  for _ in $(seq 1 15); do
    s=$(router_slot)
    [ "$s" = "$1" ] && break
    sleep 1
  done
  echo "$s"
}

ARG="${1:?usage: blue-green.sh <image-tag> | rollback | status}"

if [ "$ARG" = status ]; then
  SERVING=$(router_slot)
  echo "live slot: $ACTIVE"
  echo "router serves: ${SERVING:-unknown (router down, or not yet switched with this version of the script)}"
  if [ -f "$STATE/uncertain" ]; then echo "WARNING: the last switch to $(cat "$STATE/uncertain") couldn't be confirmed."; fi
  if [ -n "$SERVING" ] && [ "$SERVING" != "$ACTIVE" ]; then
    echo "WARNING: the router serves $SERVING but the state file says $ACTIVE. Visitors get $SERVING."
  fi
  echo "blue:  $(env_get BLUE_TAG)"
  echo "green: $(env_get GREEN_TAG)"
  "${COMPOSE[@]}" ps
  exit 0
fi

if [ -z "$(env_get TUNNEL_TOKEN)" ]; then
  echo "TUNNEL_TOKEN is not set in $(pwd)/.env: run on the server: sudo bash deploy/production/set-tunnel-token.sh" >&2
  exit 1
fi

# Never act on a state file that disagrees with the router.
SERVING=$(router_slot)
if [ -f "$STATE/uncertain" ]; then
  if [ -z "$SERVING" ]; then
    echo "The last switch couldn't be confirmed and the router still doesn't say which slot it serves." >&2
    echo "Nothing was changed. Check the router (bash $0 status, ${COMPOSE[*]} logs router), then retry." >&2
    echo "LIVE SLOT: UNKNOWN" >&2
    exit 1
  fi
  echo "The router now confirms it serves $SERVING; recording that as the live slot."
  echo "$SERVING" > "$STATE/active"
  rm -f "$STATE/uncertain"
  ACTIVE=$SERVING
fi
if [ -n "$SERVING" ] && [ "$SERVING" != "$ACTIVE" ]; then
  echo "The state file says $ACTIVE is live, but the router serves $SERVING. Nothing was changed." >&2
  echo "If the router is right, run: echo $SERVING > $(pwd)/$STATE/active   then retry." >&2
  echo "LIVE SLOT: $SERVING (per the router)" >&2
  exit 1
fi

PHASE=prep   # prep → started → switching → switched (or uncertain)
TAG_CHANGED=0
PREV_TAG=""

restore_tag() {
  [ "$TAG_CHANGED" = 1 ] || return 0
  if [ -n "$PREV_TAG" ]; then env_set "$TAG_VAR" "$PREV_TAG"; else env_unset "$TAG_VAR"; fi
  TAG_CHANGED=0
  echo "Restored $TAG_VAR=${PREV_TAG:-(none)}, so a rollback still uses the last good image." >&2
}
restore_upstream() {
  if [ -f "$STATE/upstream.conf.prev" ]; then mv -f "$STATE/upstream.conf.prev" "$UPSTREAM"; else rm -f "$UPSTREAM"; fi
}
# Anything that fails before visitors reach the new slot: stop it, put the tag back, leave the live slot alone.
abort_before_switch() {
  PHASE=aborted
  echo "$1" >&2
  "${COMPOSE[@]}" stop "app-$NEXT" >/dev/null 2>&1 || true
  restore_tag
  echo "LIVE SLOT: $ACTIVE (unchanged)" >&2
  exit 1
}
# Anything that fails after nginx confirmed the new slot: report it, and never switch back on our own.
fail_after_switch() {
  PHASE=reported
  echo "$1" >&2
  if [ "$ACTIVE" != none ]; then
    echo "app-$ACTIVE (the previous build) is still running. To switch back: bash $0 rollback" >&2
    echo "(then purge the Cloudflare cache if edge caching is on: deploy/cloudflare/cache-rules.md)." >&2
  fi
  echo "LIVE SLOT: $NEXT (confirmed by the router)" >&2
  exit 1
}
on_exit() {
  local rc=$?
  [ "$rc" = 0 ] && return 0
  case "$PHASE" in
    prep) restore_tag ;;
    started) "${COMPOSE[@]}" stop "app-$NEXT" >/dev/null 2>&1 || true; restore_tag; echo "LIVE SLOT: $ACTIVE (unchanged)" >&2 ;;
    switched) echo "LIVE SLOT: $NEXT (confirmed by the router); a later step failed, see above." >&2 ;;
    switching) echo "LIVE SLOT: UNKNOWN (failed while switching; run: bash $0 status)" >&2 ;;
  esac
}
trap on_exit EXIT

if [ "$ARG" = rollback ]; then
  [ "$ACTIVE" != none ] || { echo "Nothing deployed yet." >&2; exit 1; }
  NEXT=$(other "$ACTIVE")
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  TAG=$(env_get "$TAG_VAR")
  [ -n "$TAG" ] || { echo "No previous image for $NEXT." >&2; exit 1; }
  docker image inspect "shareanything-prod:$TAG" >/dev/null 2>&1 || { echo "The previous image shareanything-prod:$TAG is gone; can't roll back." >&2; exit 1; }
  echo "Rolling back: $ACTIVE → $NEXT ($TAG)"
else
  TAG="$ARG"
  NEXT=$([ "$ACTIVE" = blue ] && echo green || echo blue)
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  PREV_TAG=$(env_get "$TAG_VAR")
  echo "Live: $ACTIVE. Deploying $TAG to $NEXT."
  docker build -t "shareanything-prod:$TAG"     --build-arg PUBLIC_URL=https://shareanything.top     --build-arg SITE_INDEXABLE=1     .
  env_set "$TAG_VAR" "$TAG"
  TAG_CHANGED=1
fi

# 1. Start the idle slot and wait until it is healthy.
PHASE=started
"${COMPOSE[@]}" up -d --no-deps --force-recreate "app-$NEXT"
CID=$("${COMPOSE[@]}" ps -q "app-$NEXT")
STATUS=starting
for _ in $(seq 1 60); do
  STATUS=$(docker inspect -f '{{.State.Health.Status}}' "$CID" 2>/dev/null || echo missing)
  [ "$STATUS" = healthy ] || [ "$STATUS" = unhealthy ] && break
  sleep 3
done
if [ "$STATUS" != healthy ]; then
  docker logs --tail 80 "$CID" >&2 || true
  abort_before_switch "app-$NEXT is $STATUS; $ACTIVE stays live."
fi

# 2. Point the router at it (graceful reload: open connections finish on the old slot), then ask nginx which slot it
#    serves. Only a confirmed answer counts as switched.
if [ -f "$UPSTREAM" ]; then cp -p "$UPSTREAM" "$STATE/upstream.conf.prev"; else rm -f "$STATE/upstream.conf.prev"; fi
if ! { write_upstream "$NEXT" "$UPSTREAM.new" && mv -f "$UPSTREAM.new" "$UPSTREAM"; }; then
  rm -f "$UPSTREAM.new"
  abort_before_switch "Couldn't write $UPSTREAM; the router still serves $ACTIVE."
fi
PHASE=switching
if [ -z "$("${COMPOSE[@]}" ps -q --status running router)" ]; then
  "${COMPOSE[@]}" up -d router || echo "Starting the router failed; checking what it serves..." >&2
else
  if ! "${COMPOSE[@]}" exec -T router nginx -t; then
    restore_upstream
    abort_before_switch "nginx rejected the new config, so it wasn't loaded; the router still serves $ACTIVE."
  fi
  "${COMPOSE[@]}" exec -T router nginx -s reload || echo "The nginx reload command failed; checking what it serves..." >&2
fi
SERVING=$(wait_router_slot "$NEXT")
if [ "$SERVING" != "$NEXT" ]; then
  if [ -n "$SERVING" ] && [ "$SERVING" = "$ACTIVE" ]; then
    restore_upstream
    abort_before_switch "nginx didn't load the new config; the router still serves $ACTIVE."
  fi
  # nginx can't confirm either slot: don't guess, don't stop anything, don't roll back.
  PHASE=uncertain
  echo "$NEXT" > "$STATE/uncertain"
  echo "Couldn't confirm the switch: upstream.conf points at $NEXT, but the router answered '${SERVING:-nothing}'." >&2
  echo "Nothing was stopped or rolled back; app-$NEXT is running with $TAG_VAR=$TAG." >&2
  echo "Check: bash $0 status; ${COMPOSE[*]} logs --tail 50 router. Deploys and rollbacks wait until the router answers." >&2
  echo "LIVE SLOT: UNKNOWN (app-$NEXT is running; app-$ACTIVE was not stopped)" >&2
  exit 1
fi
PHASE=switched
echo "$NEXT" > "$STATE/active"
rm -f "$STATE/upstream.conf.prev" "$STATE/uncertain"
echo "The router serves $NEXT (confirmed)."

"${COMPOSE[@]}" up -d cloudflared || fail_after_switch "The router serves $NEXT, but the tunnel (cloudflared) didn't start, so the public site may be unreachable."

PORT=$(env_get ROUTER_PORT); PORT=${PORT:-3030}
for _ in $(seq 1 10); do
  curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null && break
  sleep 2
done
curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null || fail_after_switch "Router check failed after switch: http://127.0.0.1:$PORT/healthz didn't answer through the router."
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
# Message only. A GitHub rollback (deploy.yml, rollback-production) purges the cache itself in its next step.
if [ "$ARG" = rollback ]; then
  echo "If Cloudflare edge caching is on (CLOUDFLARE_CACHE_ENABLED=true) and you ran this over SSH, purge the cache now:"
  echo "  CLOUDFLARE_PURGE_TOKEN=... CLOUDFLARE_ZONE_ID=... bash deploy/production/cloudflare-purge.sh"
  echo "  or Cloudflare dashboard -> Caching -> Configuration -> Purge Everything (deploy/cloudflare/cache-rules.md)."
fi
echo "LIVE SLOT: $NEXT"
