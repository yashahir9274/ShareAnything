#!/usr/bin/env bash
# Last step of a production deploy or CI rollback, run only when something failed (deploy.yml): says which build is
# live, what state Cloudflare's cache is in, and what to do. Always exits 1.
#   OPERATION  deploy | rollback
#   SWITCH     outcome of the step that ran blue-green.sh (success, failure, cancelled or skipped)
#   PURGE      outcome of the cache purge step (success, failure, cancelled or skipped)
#   SWITCH_LOG optional: a copy of that step's output. Its LIVE SLOT line and last lines are quoted here, so the
#              original error also shows in this step's summary.
set -uo pipefail

OPERATION="${OPERATION:-rollback}"
SWITCH="${SWITCH:-skipped}"
PURGE="${PURGE:-skipped}"
[ "$OPERATION" = deploy ] && WHAT="deploy" || WHAT="rollback"

SWITCH_LOG="${SWITCH_LOG:-}"
# blue-green.sh's own words, quoted. Lines are indented so nothing in them can act as a GitHub workflow command.
quote_switch_log() {
  [ -n "$SWITCH_LOG" ] && [ -s "$SWITCH_LOG" ] || return 0
  local live
  live=$(grep -a 'LIVE SLOT:' "$SWITCH_LOG" | tail -n 1 | tr -d '\r' | sed 's/%/%25/g')
  [ -n "$live" ] && echo "::error::blue-green.sh reported: ${live}"
  echo "Last lines of the $WHAT step's output:"
  tail -n 15 "$SWITCH_LOG" | tr -d '\r' | sed 's/^/  | /'
}
live_hint() {
  echo "Which slot is live: the last line of the \"Sync, then switch slots\" (deploy) or \"Switch back to the previous"
  echo "slot\" (rollback) step says LIVE SLOT: <slot>, or UNKNOWN. Over SSH: bash deploy/production/blue-green.sh status"
}
purge_by_hand() {
  echo "Purge by hand now, either:"
  echo "  - Cloudflare dashboard → shareanything.top → Caching → Configuration → Purge Everything, or"
  echo "  - CLOUDFLARE_PURGE_TOKEN=… CLOUDFLARE_ZONE_ID=… bash deploy/production/cloudflare-purge.sh"
  echo "  - or rerun this workflow once the cause above is fixed (the purge is safe to repeat)."
  echo "If the token was rejected, replace the CLOUDFLARE_PURGE_TOKEN secret with one that has only"
  echo "Zone → Cache Purge → Purge on shareanything.top."
}
stale_note() {
  echo "Cache state: while the edge cache rule is on, Cloudflare can keep serving the public pages it cached from the"
  echo "other build, which load JavaScript files the live slot doesn't have, so those pages may break. The pages send"
  echo "s-maxage=31536000, so they stay cached until a purge succeeds (or Cloudflare evicts them). While the rule is"
  echo "off (CLOUDFLARE_CACHE_ENABLED not true), nothing is cached and there is nothing stale."
}

if [ "$SWITCH" = skipped ]; then
  echo "::error::A setup step (checkout or SSH) failed before the $WHAT reached the server, so production is unchanged and nothing needed purging."
elif [ "$SWITCH" != success ]; then
  echo "::error::The $WHAT did not complete ($SWITCH)."
  quote_switch_log
  echo "blue-green.sh leaves the live slot alone if anything fails before nginx confirms the new slot (LIVE SLOT: <old>"
  echo "(unchanged)); after a confirmed switch it reports LIVE SLOT: <new> and never switches back by itself; if nginx"
  echo "can't confirm (or the run was cut off), it reports UNKNOWN, keeps both images and leaves .bluegreen/pending; the"
  echo "next deploy or rollback settles it, or over SSH: bash deploy/production/blue-green.sh recover [blue|green]."
  live_hint
  [ "$OPERATION" = deploy ] && echo "To go back to the previous build: Run workflow → production → rollback-production."
  if [ "$PURGE" = success ]; then
    echo "The Cloudflare cache was purged anyway, so it holds no pages from either build."
  else
    echo "::error::The Cloudflare cache purge also did not succeed ($PURGE)."
    stale_note
    purge_by_hand
  fi
elif [ "$PURGE" != success ]; then
  if [ "$OPERATION" = deploy ]; then
    echo "::error::The new build IS live, but the Cloudflare cache purge failed ($PURGE)."
  else
    echo "::error::Production WAS rolled back, but the Cloudflare cache purge failed ($PURGE)."
  fi
  echo "The $WHAT itself is complete and is not undone by the failed purge."
  quote_switch_log
  live_hint
  stale_note
  purge_by_hand
else
  echo "::error::The $WHAT and the purge both succeeded, but another step failed. Check the log above."
fi
exit 1
