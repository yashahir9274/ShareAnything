#!/usr/bin/env bash
# Save the Cloudflare Tunnel token for production on the server and restart the tunnel.
# Run on the server:  sudo bash ~/set-tunnel-token.sh
# It asks for the token (hidden while you paste). Get it from Cloudflare Zero Trust → Networks → Tunnels →
# shareanything-prod → Configure → Docker: the long string after `--token` (starts with eyJ).
set -euo pipefail

DIR=/home/shareanytop/htdocs/shareanything.top
EXPECTED_TUNNEL=da6941b8-78e3-4d73-b593-db93d187c10a

read -rsp "Paste the tunnel token, then press Enter: " TOKEN; echo
TOKEN=$(printf '%s' "$TOKEN" | tr -d "[:space:]'\"")
TOKEN=${TOKEN##*--token}   # in case the whole docker command was pasted

case "$TOKEN" in
  eyJ*) ;;
  *) echo "That isn't the token (it should start with eyJ and be ~180 characters). Nothing changed." >&2; exit 1 ;;
esac
TUNNEL=$(printf '%s' "$TOKEN" | base64 -d 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin).get("t",""))' 2>/dev/null || true)
if [ "$TUNNEL" != "$EXPECTED_TUNNEL" ]; then
  echo "That token is for a different tunnel (${TUNNEL:-unreadable}), not shareanything-prod. Nothing changed." >&2
  exit 1
fi

cd "$DIR"
touch .env
{ grep -v '^TUNNEL_TOKEN=' .env || true; printf "TUNNEL_TOKEN='%s'\n" "$TOKEN"; } > .env.tmp
mv .env.tmp .env
chown ubuntu:ubuntu .env
chmod 600 .env

sudo -u ubuntu docker compose -f compose.prod.yml up -d --force-recreate cloudflared
echo "Saved. Waiting for the tunnel to connect..."
for _ in $(seq 1 15); do
  if docker logs --since 30s shareanything-prod-tunnel 2>&1 | grep -q "Registered tunnel connection"; then
    echo "Tunnel connected. https://shareanything.top should open now."
    exit 0
  fi
  sleep 2
done
echo "Not connected yet. Last log lines:"
docker logs --tail 10 shareanything-prod-tunnel 2>&1
