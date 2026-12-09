#!/usr/bin/env bash
# Blue-green deploy for the production stack (compose.prod.yml). Runs ON THE SERVER, from the deploy folder.
#
#   bash deploy/production/blue-green.sh <image-tag>     build this checkout, start the idle slot, switch to it
#   bash deploy/production/blue-green.sh rollback        switch back to the previous slot (its image is kept)
#   bash deploy/production/blue-green.sh status          show which slot is live (state file and the router's own answer)
#   bash deploy/production/blue-green.sh recover         finish an interrupted or unconfirmed switch (see below)
#   bash deploy/production/blue-green.sh recover <slot>  same, when you have checked yourself that <slot> is live
#
# The old slot only stops after the new one passes its health check and the router points at it,
# so a broken build never takes the site down: the script stops and the old slot stays live.
#
# State, in the order it changes:
#   .bluegreen/pending          recovery journal, written (atomically) before anything else changes: the operation,
#                               the old and new slot, the candidate image tag and the tag it replaces. Deleted when the
#                               run finishes cleanly. If a run is cut off (SSH drop, reboot) or the switch can't be
#                               confirmed, it stays, and the next run settles it first: router serves the new slot →
#                               keep the new tag; router serves the old slot → put the old tag back; can't tell →
#                               change nothing (both images are kept) until `recover <slot>`.
#   .env BLUE_TAG / GREEN_TAG   the image each slot runs. compose reads them, so the idle slot's tag is written just
#                               before that slot starts; if anything fails before the switch, the old tag is put back.
#   .bluegreen/upstream.conf    which slot nginx should serve. Replaced atomically, and restored if nginx rejects it.
#   .bluegreen/active           which slot is live. Written only after nginx itself confirms it serves that slot.
# The last line of every run says which slot is live: "LIVE SLOT: <slot>" or "LIVE SLOT: UNKNOWN".
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f compose.prod.yml)
STATE=.bluegreen
UPSTREAM="$STATE/upstream.conf"
JOURNAL="$STATE/pending"
# upstream.conf also holds a tiny server on this port, bound to 127.0.0.1 inside the router container (never reachable
# through the tunnel), that answers with the slot nginx has actually loaded.
PROBE_PORT=8099
mkdir -p "$STATE"
touch .env && chmod 600 .env

ACTIVE=$(cat "$STATE/active" 2>/dev/null || echo none)
case "$ACTIVE" in
  blue | green | none) ;;
  *) echo "$STATE/active holds '$ACTIVE', not blue, green or none. Nothing was changed; check: bash $0 status" >&2; exit 1 ;;
esac
other() { [ "$1" = blue ] && echo green || echo blue; }
env_get() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }
env_set() { { grep -vE "^$1=" .env || true; echo "$1=$2"; } > .env.tmp && mv .env.tmp .env && chmod 600 .env; }
env_unset() { { grep -vE "^$1=" .env || true; } > .env.tmp && mv .env.tmp .env && chmod 600 .env; }
set_active() { echo "$1" > "$STATE/active.tmp" && mv -f "$STATE/active.tmp" "$STATE/active"; }

write_upstream() { # SLOT FILE
  cat > "$2" <<EOF
upstream live { server app-$1:3000; }
# Written by deploy/production/blue-green.sh. Answers "$1" only inside the router container, so the script can ask
# nginx which slot it really serves.
server { listen 127.0.0.1:$PROBE_PORT; access_log off; location / { default_type text/plain; return 200 "$1\n"; } }
EOF
}
upstream_on_disk() { sed -n 's/^upstream live { server app-\([a-z]*\):3000; }$/\1/p' "$UPSTREAM" 2>/dev/null | head -n1; }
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

# --- Recovery journal -------------------------------------------------------------------------------------------
journal_save() { # PHASE   (uses OP ACTIVE NEXT TAG_VAR TAG PREV_TAG)
  cat > "$JOURNAL.tmp" <<EOF
op=$OP
from=$ACTIVE
slot=$NEXT
tag_var=$TAG_VAR
candidate=$TAG
previous=$PREV_TAG
phase=$1
time=$(date -u +%Y-%m-%dT%H:%M:%SZ)
EOF
  mv -f "$JOURNAL.tmp" "$JOURNAL"
}
jget() { sed -n "s/^$1=//p" "$JOURNAL" | tail -n1; }
# Settles a journal left by an earlier run. Returns 0 when settled, 1 when the live slot can't be determined.
# FORCED: a slot the operator has confirmed is live (recover <slot>), used instead of asking the router.
recover_journal() {
  local forced=${1:-} op from slot tag_var cand prev serving disk outcome
  op=$(jget op); from=$(jget from); slot=$(jget slot); tag_var=$(jget tag_var); cand=$(jget candidate); prev=$(jget previous)
  if ! [[ "$op" =~ ^(deploy|rollback)$ && "$from" =~ ^(blue|green|none)$ && "$slot" =~ ^(blue|green)$ && "$tag_var" =~ ^(BLUE|GREEN)_TAG$ ]]; then
    echo "The recovery journal $JOURNAL is damaged:" >&2; sed 's/^/  /' "$JOURNAL" >&2
    echo "Nothing was changed. Check which slot the router serves, then fix or remove the journal by hand." >&2
    return 1
  fi
  echo "Found an unfinished $op from $(jget time): $from → $slot ($tag_var: ${prev:-none} → $cand, stopped at '$(jget phase)')."
  serving=${forced:-$(router_slot)}
  disk=$(upstream_on_disk)
  if [ -n "$serving" ] && [ "$serving" = "$slot" ]; then outcome=candidate
  elif [ -n "$serving" ] && [ "$serving" = "$from" ]; then outcome=previous
  elif [ -z "$serving" ] && [ "$disk" != "$slot" ]; then outcome=previous # nginx only loads upstream.conf, which never named the new slot
  else outcome=unknown; fi

  case "$outcome" in
    candidate)
      [ "$op" = deploy ] && env_set "$tag_var" "$cand"
      set_active "$slot"
      [ "$disk" = "$slot" ] || write_upstream "$slot" "$UPSTREAM"
      rm -f "$JOURNAL" "$STATE/upstream.conf.prev"
      echo "Settled: the router serves $slot, so it is live and $tag_var stays $cand." \
        "$([ "$from" != none ] && echo "app-$from may still be running; the next deploy replaces it.")"
      ;;
    previous)
      if [ "$op" = deploy ]; then
        if [ -n "$prev" ]; then env_set "$tag_var" "$prev"; else env_unset "$tag_var"; fi
      fi
      "${COMPOSE[@]}" stop "app-$slot" >/dev/null 2>&1 || true
      if [ "$disk" = "$slot" ]; then
        if [ "$from" != none ]; then write_upstream "$from" "$UPSTREAM"; else rm -f "$UPSTREAM"; fi
      fi
      [ "$from" = none ] || set_active "$from"
      rm -f "$JOURNAL" "$STATE/upstream.conf.prev"
      echo "Settled: ${from/none/no slot} stays live; app-$slot was stopped$([ "$op" = deploy ] && echo " and $tag_var is back to ${prev:-none}")."
      ;;
    unknown)
      echo "Can't settle it: upstream.conf names $slot, but the router answered '${serving:-nothing}'." >&2
      echo "Nothing was changed, and both images are kept ($tag_var=$(env_get "$tag_var"), previous ${prev:-none})." >&2
      echo "Check the router (${COMPOSE[*]} logs --tail 50 router; curl -fsS http://127.0.0.1:\${ROUTER_PORT:-3030}/healthz)," >&2
      echo "then run: bash $0 recover   (or, once you know which slot is live: bash $0 recover blue|green)" >&2
      return 1
      ;;
  esac
}

ARG="${1:?usage: blue-green.sh <image-tag> | rollback | status | recover [blue|green]}"

if [ "$ARG" = status ]; then
  SERVING=$(router_slot)
  echo "live slot: $ACTIVE"
  echo "router serves: ${SERVING:-unknown (router down, or not yet switched with this version of the script)}"
  if [ -f "$JOURNAL" ]; then echo "WARNING: an unfinished switch is waiting to be settled (bash $0 recover):"; sed 's/^/  /' "$JOURNAL"; fi
  if [ -n "$SERVING" ] && [ "$SERVING" != "$ACTIVE" ]; then
    echo "WARNING: the router serves $SERVING but the state file says $ACTIVE. Visitors get $SERVING."
  fi
  echo "blue:  $(env_get BLUE_TAG)"
  echo "green: $(env_get GREEN_TAG)"
  "${COMPOSE[@]}" ps
  exit 0
fi

if [ "$ARG" = recover ]; then
  FORCED=${2:-}
  [ -z "$FORCED" ] || [[ "$FORCED" =~ ^(blue|green)$ ]] || { echo "usage: blue-green.sh recover [blue|green]" >&2; exit 1; }
  if [ ! -f "$JOURNAL" ]; then echo "Nothing to recover."; echo "LIVE SLOT: $ACTIVE"; exit 0; fi
  if [ -n "$FORCED" ] && [ "$FORCED" != "$(jget slot)" ] && [ "$FORCED" != "$(jget from)" ]; then
    echo "$FORCED is neither slot of the unfinished switch ($(jget from) → $(jget slot)); nothing was changed." >&2; exit 1
  fi
  if recover_journal "$FORCED"; then echo "LIVE SLOT: $(cat "$STATE/active" 2>/dev/null || echo none)"; exit 0; fi
  echo "LIVE SLOT: UNKNOWN" >&2
  exit 1
fi

if [ -z "$(env_get TUNNEL_TOKEN)" ]; then
  echo "TUNNEL_TOKEN is not set in $(pwd)/.env: run on the server: sudo bash deploy/production/set-tunnel-token.sh" >&2
  exit 1
fi
if [ "$ARG" != rollback ] && ! [[ "$ARG" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$ ]]; then
  echo "'$ARG' isn't a valid image tag." >&2
  exit 1
fi

# Settle anything an earlier run left unfinished, then never act on a state file that disagrees with the router.
if [ -f "$JOURNAL" ]; then
  if ! recover_journal; then echo "LIVE SLOT: UNKNOWN" >&2; exit 1; fi
  ACTIVE=$(cat "$STATE/active" 2>/dev/null || echo none)
fi
SERVING=$(router_slot)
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
  rm -f "$JOURNAL"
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
    prep) restore_tag; rm -f "$JOURNAL" ;;
    started)
      "${COMPOSE[@]}" stop "app-$NEXT" >/dev/null 2>&1 || true
      restore_tag
      rm -f "$JOURNAL"
      echo "LIVE SLOT: $ACTIVE (unchanged)" >&2
      ;;
    switched) echo "LIVE SLOT: $NEXT (confirmed by the router); a later step failed, see above." >&2 ;;
    switching) echo "LIVE SLOT: UNKNOWN (stopped while switching; the next run, or: bash $0 recover, settles it)" >&2 ;;
  esac
}
trap on_exit EXIT
# Ctrl-C, a dropped SSH session or a stop signal still runs the cleanup above (a hard kill or a reboot leaves the
# journal, which the next run settles).
trap 'exit 130' INT
trap 'exit 129' HUP
trap 'exit 143' TERM

if [ "$ARG" = rollback ]; then
  OP=rollback
  [ "$ACTIVE" != none ] || { echo "Nothing deployed yet." >&2; exit 1; }
  NEXT=$(other "$ACTIVE")
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  TAG=$(env_get "$TAG_VAR")
  PREV_TAG=$TAG
  [ -n "$TAG" ] || { echo "No previous image for $NEXT." >&2; exit 1; }
  docker image inspect "shareanything-prod:$TAG" >/dev/null 2>&1 || { echo "The previous image shareanything-prod:$TAG is gone; can't roll back." >&2; exit 1; }
  echo "Rolling back: $ACTIVE → $NEXT ($TAG)"
  journal_save started
else
  OP=deploy
  TAG="$ARG"
  NEXT=$([ "$ACTIVE" = blue ] && echo green || echo blue)
  TAG_VAR="$(echo "$NEXT" | tr a-z A-Z)_TAG"
  PREV_TAG=$(env_get "$TAG_VAR")
  echo "Live: $ACTIVE. Deploying $TAG to $NEXT."
  docker build -t "shareanything-prod:$TAG"     --build-arg PUBLIC_URL=https://shareanything.top     --build-arg SITE_INDEXABLE=1     .
  journal_save started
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
journal_save switching
PHASE=switching
if ! { write_upstream "$NEXT" "$UPSTREAM.new" && mv -f "$UPSTREAM.new" "$UPSTREAM"; }; then
  rm -f "$UPSTREAM.new"
  PHASE=started
  abort_before_switch "Couldn't write $UPSTREAM; the router still serves $ACTIVE."
fi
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
  # nginx can't confirm either slot: don't guess, don't stop anything, don't roll back. The journal stays.
  PHASE=uncertain
  journal_save uncertain
  echo "Couldn't confirm the switch: upstream.conf points at $NEXT, but the router answered '${SERVING:-nothing}'." >&2
  echo "Nothing was stopped or rolled back; app-$NEXT is running with $TAG_VAR=$TAG, and the previous tag" >&2
  echo "(${PREV_TAG:-none}) is kept in $JOURNAL. Deploys and rollbacks settle this first; or run: bash $0 recover" >&2
  echo "LIVE SLOT: UNKNOWN (app-$NEXT is running; app-$ACTIVE was not stopped)" >&2
  exit 1
fi
PHASE=switched
set_active "$NEXT"
rm -f "$JOURNAL" "$STATE/upstream.conf.prev"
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
