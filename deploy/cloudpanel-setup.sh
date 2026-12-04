#!/usr/bin/env bash
# One-time: two CloudPanel sites, one per branch, so each branch's code shows in CloudPanel → File Manager.
#
#   staging     shareanything.yashkumarram.com  site user shareany     (site exists already)
#   production  shareanything.top               site user shareanytop  (created here)
#
# Run on the server as root:  sudo bash cloudpanel-setup.sh
# After this, GitHub Actions deploys into /home/<site-user>/htdocs/<domain>.
#
# Code in those folders is replaced on every deploy: look and check there, but make changes in git.
# Production traffic still comes through the Cloudflare Tunnel; the CloudPanel site for shareanything.top
# proxies to the same router (127.0.0.1:3030) and needs no certificate.
set -euo pipefail

DEPLOY_USER=ubuntu   # the SSH user GitHub Actions logs in as

# 1. Production site in CloudPanel.
if [ ! -d /home/shareanytop ]; then
  PASS=$(openssl rand -base64 18)
  clpctl site:add:reverse-proxy \
    --domainName=shareanything.top \
    --reverseProxyUrl='http://127.0.0.1:3030' \
    --siteUser=shareanytop \
    --siteUserPassword="$PASS"
  echo "CloudPanel site user 'shareanytop' password (save it in your password manager): $PASS"
fi

# 2. Let the deploy user write each site folder, and the site user read and edit what it writes.
grant() {
  local site_user=$1 dir=$2
  mkdir -p "$dir"
  setfacl -m "u:${DEPLOY_USER}:x" "/home/${site_user}" "/home/${site_user}/htdocs"
  setfacl -R -m "u:${DEPLOY_USER}:rwX,u:${site_user}:rwX" "$dir"
  setfacl -R -d -m "u:${DEPLOY_USER}:rwX,u:${site_user}:rwX" "$dir"
}
command -v setfacl >/dev/null || apt-get install -y acl
grant shareany    /home/shareany/htdocs/shareanything.yashkumarram.com
grant shareanytop /home/shareanytop/htdocs/shareanything.top

# 3. Carry staging's server settings (.env) over from the old folder. The data volume stays the same.
OLD=/home/ubuntu/shareanything
NEW=/home/shareany/htdocs/shareanything.yashkumarram.com
if [ -f "$OLD/.env" ] && [ ! -f "$NEW/.env" ]; then
  cp -p "$OLD/.env" "$NEW/.env"
  chown "${DEPLOY_USER}:${DEPLOY_USER}" "$NEW/.env"
  chmod 600 "$NEW/.env"
fi

# 4. Leftover from the first production run (it stopped before starting anything).
rm -rf /home/ubuntu/shareanything-prod

echo
echo "Done. Next staging deploy runs from $NEW (same container name and data)."
echo "Keep $OLD until staging is confirmed working, then: rm -rf $OLD"
