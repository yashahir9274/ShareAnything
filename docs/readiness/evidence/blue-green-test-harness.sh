#!/usr/bin/env bash
# Scenario tests for deploy/production/blue-green.sh. Each scenario gets its own sandbox (a copy of the script, an
# empty compose.prod.yml and a .env) and its own fake server state; the real repository is never touched.
B=$(cd "$(dirname "$0")" && pwd)
REAL="/d/New folder/ShareAnything/deploy/production/blue-green.sh"
pass=0 fail=0 cur="" errs=""
new() { # NAME
  cur=$1; errs=""
  SB=$B/sb/$(echo "$1" | tr -c 'a-zA-Z0-9' _); rm -rf "$SB"; mkdir -p "$SB/deploy/production" "$SB/sim"
  cp "$REAL" "$SB/deploy/production/blue-green.sh"; : > "$SB/compose.prod.yml"
  printf 'TUNNEL_TOKEN=x\nADMIN_PASSWORD=keep-me\n' > "$SB/.env"
  export SIM=$SB/sim
}
run() { # EXPECT_RC [VAR=VAL...] -- ARGS
  local want=$1; shift; local envs=()
  while [ "$1" != -- ]; do envs+=("$1"); shift; done; shift
  rm -f "$SIM/died"; local rid=$RANDOM$RANDOM; echo "$rid" > "$SIM/runid"
  # exec, so $! is the script's own bash and a simulated crash really stops it.
  ( cd "$SB" || exit 99; exec env PATH="$B/bin:$PATH" RUN_ID="$rid" "${envs[@]}" bash deploy/production/blue-green.sh "$@" ) > "$SB/out" 2>&1 &
  local pid=$!; echo "$pid" > "$SIM/pid"; wait "$pid"
  local rc=$?; [ "$want" = any ] || [ "$rc" = "$want" ] || errs+=" [$*: rc=$rc want $want]"
}
jv() { sed -n "s/^$1=//p" "$SB/.bluegreen/pending" 2>/dev/null | tail -n1; }
jfile() { [ -f "$SB/.bluegreen/pending" ] && echo yes || echo no; }
# A server restart: nginx loads upstream.conf from disk; containers that were running come back (restart: unless-stopped),
# stopped ones stay stopped. ROUTER_DOWN=1 leaves the router down.
restart_server() { if [ -n "${1:-}" ]; then rm -f "$SIM/router"; else echo running > "$SIM/router"; cp "$SB/.bluegreen/upstream.conf" "$SIM/router_loaded" 2>/dev/null; fi; }
tag() { grep -E "^$1=" "$SB/.env" | tail -n1 | cut -d= -f2-; }
active() { cat "$SB/.bluegreen/active" 2>/dev/null || echo none; }
loaded() { sed -n 's/^upstream live { server app-\([a-z]*\):3000; }$/\1/p' "$SIM/router_loaded" 2>/dev/null; }
onfile() { sed -n 's/^upstream live { server app-\([a-z]*\):3000; }$/\1/p' "$SB/.bluegreen/upstream.conf" 2>/dev/null; }
cstate() { cat "$SIM/c/$1" 2>/dev/null || echo absent; }
expect() { [ "$2" = "$3" ] || errs+=" [$1: got '$2' want '$3']"; }
has() { grep -qiE -- "$1" "$SB/out" || errs+=" [output lacks /$1/]"; }
hasnt() { grep -qiE -- "$1" "$SB/out" && errs+=" [output has /$1/]"; }
image() { [ -f "$SIM/images/$1" ] && echo yes || echo no; }
done_() {
  expect ".env other values kept" "$(grep -c '^ADMIN_PASSWORD=keep-me$' "$SB/.env")" 1
  [ ! -e "$SB/.env.tmp" ] || errs+=" [.env.tmp left]"; [ ! -e "$SB/.bluegreen/upstream.conf.new" ] || errs+=" [upstream.conf.new left]"
  if [ -z "$errs" ]; then pass=$((pass+1)); echo "PASS $cur"; else fail=$((fail+1)); echo "FAIL $cur:$errs"; sed 's/^/      | /' "$SB/out" | tail -8; fi
}
two_good() { run 0 -- t1; run 0 -- t2; }   # blue=t1 (previous), green=t2 (live)

new "first deploy goes to blue and records it"
run 0 -- t1
expect active "$(active)" blue; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect "nginx serves" "$(loaded)" blue; expect blue "$(cstate blue)" "running t1"
has "LIVE SLOT: blue$"; done_

new "successful deploy switches slot, keeps previous image, stops old slot"
two_good
expect active "$(active)" green; expect GREEN_TAG "$(tag GREEN_TAG)" t2; expect BLUE_TAG "$(tag BLUE_TAG)" t1
expect "nginx serves" "$(loaded)" green; expect green "$(cstate green)" "running t2"; expect blue "$(cstate blue)" "stopped t1"
expect "image t1 kept" "$(image t1)" yes; has "router serves green \(confirmed\)"; has "LIVE SLOT: green$"; done_

new "failed health check restores the previous tag and leaves the live slot alone"
two_good
run 1 UNHEALTHY_TAGS=t3 -- t3
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect GREEN_TAG "$(tag GREEN_TAG)" t2; expect active "$(active)" green
expect "nginx serves" "$(loaded)" green; expect "upstream.conf" "$(onfile)" green; expect green "$(cstate green)" "running t2"
expect blue "$(cstate blue)" "stopped t3"; expect "image t1 kept" "$(image t1)" yes
has "app-blue is unhealthy"; has "Restored BLUE_TAG=t1"; has "LIVE SLOT: green \(unchanged\)"; done_

new "rollback after a failed deploy uses the last known-good image (t1, not t3)"
two_good; run 1 UNHEALTHY_TAGS=t3 -- t3
run 0 -- rollback
expect active "$(active)" blue; expect blue "$(cstate blue)" "running t1"; expect "nginx serves" "$(loaded)" blue
expect green "$(cstate green)" "stopped t2"; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect GREEN_TAG "$(tag GREEN_TAG)" t2
has "Rolling back: green → blue \(t1\)"; has "purge the cache now"; has "LIVE SLOT: blue$"; done_

new "OLD BEHAVIOUR (reference): failed deploy overwrote the rollback tag"
cp "C:/Users/yash.ram/AppData/Local/Temp/claude/s/864781968444/scratchpad/blue-green.orig.sh" "$SB/deploy/production/blue-green.sh"
two_good; run 1 UNHEALTHY_TAGS=t3 -- t3
expect "old script: BLUE_TAG (bug reproduced if t3)" "$(tag BLUE_TAG)" t3; done_

new "first-ever deploy failing its health check leaves no tag behind"
run 1 UNHEALTHY_TAGS=t1 -- t1
expect BLUE_TAG "$(tag BLUE_TAG)" ""; expect active "$(active)" none; has "Restored BLUE_TAG=\(none\)"; done_

new "build failure changes nothing"
two_good; run 1 FAIL_BUILD=1 -- t3
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect active "$(active)" green; expect green "$(cstate green)" "running t2"; hasnt "Restored"; done_

new "compose up failure (unexpected error) restores the tag via the exit trap"
two_good; run 1 FAIL_UP=blue -- t3
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect active "$(active)" green; expect "nginx serves" "$(loaded)" green
has "Restored BLUE_TAG=t1"; has "LIVE SLOT: green \(unchanged\)"; done_

new "nginx -t rejects the config: file restored, tag restored, live unchanged"
two_good; run 1 FAIL_NGINX_T=1 -- t3
expect "upstream.conf" "$(onfile)" green; expect "nginx serves" "$(loaded)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1
expect active "$(active)" green; expect blue "$(cstate blue)" "stopped t3"; expect green "$(cstate green)" "running t2"
has "nginx rejected the new config"; has "LIVE SLOT: green \(unchanged\)"; done_

new "reload silently ignored (nginx keeps old config): detected, restored, live unchanged"
two_good; run 1 SILENT_RELOAD_FAIL=1 -- t3
expect "upstream.conf" "$(onfile)" green; expect "nginx serves" "$(loaded)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1
expect active "$(active)" green; expect blue "$(cstate blue)" "stopped t3"; has "didn't load the new config"; has "LIVE SLOT: green \(unchanged\)"; done_

new "reload command fails but nginx did not switch: same safe outcome"
two_good; run 1 FAIL_RELOAD_CMD=1 -- t3
expect "nginx serves" "$(loaded)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect active "$(active)" green; has "LIVE SLOT: green \(unchanged\)"; done_

# The probe breaks only after the start check: the sandbox copy of the script sets PROBE_DOWN just before it asks.
new "router can't confirm after reload: UNKNOWN, nothing stopped, nothing rolled back"
two_good
sed -i 's|^SERVING=$(wait_router_slot "$NEXT")$|export PROBE_DOWN=1; SERVING=$(wait_router_slot "$NEXT")|' "$SB/deploy/production/blue-green.sh"
run 1 -- t3
expect active "$(active)" green; expect "journal: candidate" "$(jv candidate)" t3; expect "journal: previous" "$(jv previous)" t1
expect "journal: phase" "$(jv phase)" uncertain
expect blue "$(cstate blue)" "running t3"; expect green "$(cstate green)" "running t2"; expect BLUE_TAG "$(tag BLUE_TAG)" t3
expect "both images kept" "$(image t1)$(image t3)" yesyes
has "Couldn't confirm the switch"; has "LIVE SLOT: UNKNOWN"; hasnt "Restored"; done_
cp "$REAL" "$SB/deploy/production/blue-green.sh"
cur="after UNKNOWN: next deploy refuses while the router still can't answer; images kept"; errs=""
run 1 PROBE_DOWN=1 -- t4
expect "no build" "$(grep -c 'built t4' "$SIM/events")" 0; expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect "journal kept" "$(jv candidate)" t3
expect "both images kept" "$(image t1)$(image t3)" yesyes; has "Can't settle it"; has "LIVE SLOT: UNKNOWN"; done_
cur="after UNKNOWN: once the router confirms the new slot, the candidate tag is kept and work continues"; errs=""
run 0 -- status
has "router serves: blue"; has "unfinished switch"
run 0 -- t4
expect active "$(active)" green; expect "journal gone" "$(jfile)" no; expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect GREEN_TAG "$(tag GREEN_TAG)" t4
has "Settled: the router serves blue, so it is live and BLUE_TAG stays t3"; done_

new "tunnel fails after the switch: reported, new slot recorded live, old slot kept"
two_good; run 1 FAIL_TUNNEL=1 -- t3
expect active "$(active)" blue; expect "nginx serves" "$(loaded)" blue; expect green "$(cstate green)" "running t2"
expect BLUE_TAG "$(tag BLUE_TAG)" t3; has "tunnel \(cloudflared\) didn't start"; has "app-green \(the previous build\) is still running"
has "LIVE SLOT: blue \(confirmed by the router\)"; hasnt "Restored"; done_

new "router health check fails after the switch: reported accurately, no automatic rollback"
two_good; run 1 FAIL_ROUTER_HEALTH=1 -- t3
expect active "$(active)" blue; expect "nginx serves" "$(loaded)" blue; expect green "$(cstate green)" "running t2"; expect blue "$(cstate blue)" "running t3"
has "Router check failed after switch"; has "bash .* rollback"; has "LIVE SLOT: blue \(confirmed by the router\)"; done_
cur="...and a rollback from there goes back to the previous build (t2)"; errs=""
run 0 -- rollback
expect active "$(active)" green; expect green "$(cstate green)" "running t2"; expect "nginx serves" "$(loaded)" green; done_

new "stopping the old slot fails after the switch: live slot still reported"
two_good; run 1 FAIL_STOP=green -- t3
expect active "$(active)" blue; has "LIVE SLOT: blue \(confirmed by the router\); a later step failed"; done_

new "state file and router disagree: refuses without changing anything"
two_good; echo blue > "$SB/.bluegreen/active"
run 1 -- t3
expect "no build" "$(grep -c 'built t3' "$SIM/events")" 0; expect GREEN_TAG "$(tag GREEN_TAG)" t2; expect BLUE_TAG "$(tag BLUE_TAG)" t1
has "router serves green. Nothing was changed"; done_

new "rollback whose target fails its health check: live and tags unchanged"
two_good; run 1 UNHEALTHY_TAGS=t1 -- rollback
expect active "$(active)" green; expect "nginx serves" "$(loaded)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect GREEN_TAG "$(tag GREEN_TAG)" t2
has "LIVE SLOT: green \(unchanged\)"; done_

new "rollback refuses when the previous image is gone"
two_good; rm -f "$SIM/images/t1"; run 1 -- rollback
expect active "$(active)" green; has "is gone; can't roll back"; done_

new "upgrade path: router still on an upstream.conf without the probe"
two_good
printf 'upstream live { server app-green:3000; }\n' > "$SB/.bluegreen/upstream.conf"; cp "$SB/.bluegreen/upstream.conf" "$SIM/router_loaded"
run 0 -- t3
expect active "$(active)" blue; expect "nginx serves" "$(loaded)" blue; has "router serves blue \(confirmed\)"; done_

new "router not running: started with the new config and confirmed"
two_good; rm -f "$SIM/router"; run 0 -- t3
expect active "$(active)" blue; expect "nginx serves" "$(loaded)" blue; expect "router started (first deploy + this one)" "$(grep -c 'router started' "$SIM/events")" 2; done_

new "image cleanup after fail-then-success keeps exactly the two slot images"
two_good; run 1 UNHEALTHY_TAGS=t3 -- t3; run 0 -- t4
expect images "$(ls "$SIM/images" | tr '\n' ' ')" "t2 t4 "; expect BLUE_TAG "$(tag BLUE_TAG)" t4; expect GREEN_TAG "$(tag GREEN_TAG)" t2; done_

new "status reports the router's view"
two_good; run 0 -- status
has "live slot: green"; has "router serves: green"; hasnt "WARNING"; done_

new "missing TUNNEL_TOKEN refuses before anything"
sed -i '/^TUNNEL_TOKEN=/d' "$SB/.env"; run 1 -- t1; has "TUNNEL_TOKEN is not set"; expect "no build" "$(grep -c built "$SIM/events" 2>/dev/null || echo 0)" 0; printf 'TUNNEL_TOKEN=x\n' >> "$SB/.env"; done_

echo "== interruptions, restarts and recovery"
new "every clean outcome leaves no journal behind"
two_good; expect "after success" "$(jfile)" no
run 1 UNHEALTHY_TAGS=t3 -- t3; expect "after failed health check" "$(jfile)" no
run 1 FAIL_NGINX_T=1 -- t3; expect "after nginx -t failure" "$(jfile)" no
run 1 FAIL_TUNNEL=1 -- t3; expect "after post-switch failure" "$(jfile)" no; done_

new "crash while the new slot starts (tag already written): next run restores the old tag"
two_good; run any DIE_ON="up -d --no-deps --force-recreate app-blue" -- t3
expect "journal written before .env changed" "$(jv previous)/$(jv candidate)" "t1/t3"; expect "BLUE_TAG (mid-crash)" "$(tag BLUE_TAG)" t3
restart_server; run 0 -- recover
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect active "$(active)" green; expect "journal gone" "$(jfile)" no; expect "nginx serves" "$(loaded)" green
has "Settled: green stays live"; has "LIVE SLOT: green"; done_
cur="...and a rollback afterwards uses t1"; errs=""
run 0 -- rollback; expect blue "$(cstate blue)" "running t1"; expect active "$(active)" blue; done_

new "crash during the health check, recovered by the next deploy (not just 'recover')"
two_good; run any DIE_ON="inspect -f" -- t3
restart_server; run 0 -- t4
has "Found an unfinished deploy"; has "BLUE_TAG is back to t1"; expect BLUE_TAG "$(tag BLUE_TAG)" t4; expect GREEN_TAG "$(tag GREEN_TAG)" t2
expect active "$(active)" blue; expect images "$(ls "$SIM/images" | tr '\n' ' ')" "t2 t4 "; done_

new "crash just before nginx reloads (file says new, nginx still old): old tag back, upstream.conf repaired"
two_good; run any DIE_ON="nginx -s reload" -- t3
expect "upstream.conf (mid-crash)" "$(onfile)" blue; expect "nginx (mid-crash)" "$(loaded)" green
run 0 -- recover
expect "upstream.conf repaired" "$(onfile)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect blue "$(cstate blue)" "stopped t3"; expect active "$(active)" green
cur="$cur; then a server restart keeps serving green"; restart_server; expect "nginx after restart" "$(loaded)" green; done_

new "crash just before nginx reloads, then the server restarts (nginx loads the new file): candidate kept"
two_good; run any DIE_ON="nginx -s reload" -- t3
restart_server; run 0 -- recover
expect active "$(active)" blue; expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect "nginx serves" "$(loaded)" blue; expect green "$(cstate green)" "running t2"
has "Settled: the router serves blue"; has "LIVE SLOT: blue"; done_

new "crash right after nginx switched (before the state file was written): candidate kept"
two_good; run any DIE_ON_PROBE_SLOT=blue -- t3
expect "state file (mid-crash)" "$(active)" green; expect "nginx (mid-crash)" "$(loaded)" blue
run 0 -- recover
expect active "$(active)" blue; expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect "journal gone" "$(jfile)" no; done_

new "crash mid-switch and the router stays down: refuses, keeps both images, operator settles it"
two_good; run any DIE_ON="nginx -s reload" -- t3
restart_server down; run 1 -- t4
has "Can't settle it"; expect "no build" "$(grep -c 'built t4' "$SIM/events")" 0; expect "images t1 and t3 kept" "$(image t1)$(image t3)" yesyes
expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect "journal kept" "$(jv previous)" t1
run 1 -- recover purple; has "usage"
run 0 -- recover green
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect "upstream.conf" "$(onfile)" green; expect active "$(active)" green; expect "journal gone" "$(jfile)" no; done_

new "operator confirms the new slot instead: candidate kept"
two_good; run any DIE_ON="nginx -s reload" -- t3
restart_server down; run 0 -- recover blue
expect BLUE_TAG "$(tag BLUE_TAG)" t3; expect active "$(active)" blue; done_

new "crash during a rollback is settled the same way (no tag change)"
two_good; run any DIE_ON="nginx -s reload" -- rollback
run 0 -- recover
expect active "$(active)" green; expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect GREEN_TAG "$(tag GREEN_TAG)" t2; expect blue "$(cstate blue)" "stopped t1"; done_

new "first-ever deploy crashing before the switch: tag removed, nothing live"
run any DIE_ON="up -d --no-deps --force-recreate app-blue" -- t1
run 0 -- recover
expect BLUE_TAG "$(tag BLUE_TAG)" ""; expect active "$(active)" none; expect "journal gone" "$(jfile)" no; done_

new "router still on a pre-probe upstream.conf, crash before the switch: settled from upstream.conf on disk"
two_good
printf 'upstream live { server app-green:3000; }\n' > "$SB/.bluegreen/upstream.conf"; cp "$SB/.bluegreen/upstream.conf" "$SIM/router_loaded"
run any DIE_ON="inspect -f" -- t3
run 0 -- recover
expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect active "$(active)" green; done_

for sig in TERM HUP; do  # INT: bash ignores SIGINT in background jobs, so the harness cannot deliver it
  new "SIG$sig while the new slot starts: trap stops it, restores the tag, removes the journal"
  two_good; run any DIE_ON="inspect -f" DIE_SIG=$sig -- t3
  expect BLUE_TAG "$(tag BLUE_TAG)" t1; expect "journal gone" "$(jfile)" no; expect blue "$(cstate blue)" "stopped t3"; expect active "$(active)" green
  has "LIVE SLOT: green \(unchanged\)"; done_
done

new "SIGTERM during the switch: journal kept for the next run"
two_good; run any DIE_ON="nginx -s reload" DIE_SIG=TERM -- t3
expect "journal kept" "$(jv phase)" switching; has "LIVE SLOT: UNKNOWN \(stopped while switching"; done_

echo "== state validation"
new "damaged active-slot file: refuses"
two_good; echo purple > "$SB/.bluegreen/active"; run 1 -- t3
has "holds 'purple'"; expect "no build" "$(grep -c 'built t3' "$SIM/events")" 0; done_

new "damaged journal: refuses, changes nothing"
two_good; printf 'op=deploy\nfrom=green\nslot=../../etc\n' > "$SB/.bluegreen/pending"; run 1 -- t3
has "journal .* is damaged"; expect "no build" "$(grep -c 'built t3' "$SIM/events")" 0; expect BLUE_TAG "$(tag BLUE_TAG)" t1; done_

new "invalid image tag: refuses"
two_good; run 1 -- 'bad tag;rm'; has "isn't a valid image tag"; done_

new "recover with nothing pending"
two_good; run 0 -- recover; has "Nothing to recover"; has "LIVE SLOT: green"; done_

echo; echo "$pass passed, $fail failed"
