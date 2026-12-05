# Deploy ShareAnything

| | Staging | Production |
| --- | --- | --- |
| Branch | `staging` | `production` |
| Address | https://shareanything.yashkumarram.com | https://shareanything.top |
| Compose file | `docker-compose.yml` | `compose.prod.yml` |
| CloudPanel site (File Manager) | `shareanything.yashkumarram.com`, user `shareany` | `shareanything.top`, user `shareanytop` |
| Server folder | `/home/shareany/htdocs/shareanything.yashkumarram.com` | `/home/shareanytop/htdocs/shareanything.top` |
| Traffic path | Cloudflare (orange cloud) → CloudPanel nginx → `127.0.0.1:3020` | Cloudflare → **Tunnel** (`cloudflared` container) → router (nginx) → blue or green slot |
| Deploy style | rebuild + restart one container | **blue-green**: new slot starts, passes health check, router switches, old slot stops |
| Data | volume `shareanything_shareanything-data` | volume `shareanything-prod_prod-data` (separate) |

Both run on the same Oracle server (`137.23.57.199`). GitHub Actions (`.github/workflows/deploy.yml`) builds and lints every push and pull request to either branch, then deploys the branch that moved.

## Everyday workflow

```powershell
# 1. Work on staging (or a feature branch you merge into staging)
git switch staging
git commit -am "…"
git push origin staging          # → auto-deploys to shareanything.yashkumarram.com

# 2. Check it on staging. When it's good, promote:
powershell -File deploy/promote.ps1   # fast-forwards production to staging and pushes → shareanything.top
```

A hotfix that can't wait goes on staging too, then gets promoted. Production only ever moves forward to commits staging already had.

## Production: blue-green

`deploy/production/blue-green.sh` runs on the server for each production deploy:

1. builds `shareanything-prod:<commit>` and starts it in the idle slot (blue or green);
2. waits for `/healthz` to pass: if it doesn't, the new slot is stopped and **the live site is untouched**;
3. rewrites `.bluegreen/upstream.conf` and reloads nginx (open connections finish on the old slot);
4. stops the old slot after 5 s. Stopping saves its pending notes; visitors' live sync reconnects to the new slot.

The two slots share one data volume, and for a few seconds during a switch both are running. A note edited during that window might lose those few seconds of edits. Deploy at a quiet time if that matters.

Over SSH, from `/home/shareanytop/htdocs/shareanything.top`:

```bash
bash deploy/production/blue-green.sh status     # which slot is live, which images
bash deploy/production/blue-green.sh rollback   # switch back to the previous slot (no rebuild)
```

### IndexNow (Bing and other engines)

After a production deploy that changed a public page, CI runs `deploy/production/indexnow.sh`, which tells IndexNow engines (Bing, Yandex, Seznam, Naver…) to recrawl the pages in the sitemap. The key is `public/e8ca7222a4b9c00c003f189942132a0f.txt`: it's public by design, and engines fetch it to confirm the submission is ours. Keep that file, and its line in `src/app/robots.ts`. To submit by hand from any machine: `bash deploy/production/indexnow.sh` (all pages) or `bash deploy/production/indexnow.sh https://shareanything.top/faq`. Google doesn't use IndexNow; it reads the sitemap.

## CloudPanel: one site per branch (one-time)

Each branch deploys into its own CloudPanel site folder, so you can open the code that's live on staging or production in **CloudPanel → Sites → File Manager**. Deploys replace those files, so look there but make changes in git.

Copy `deploy/cloudpanel-setup.sh` to the server and run `sudo bash cloudpanel-setup.sh`. It adds the `shareanything.top` site (site user `shareanytop`, reverse proxy to the router on `127.0.0.1:3030`, no certificate needed), lets the deploy user `ubuntu` write both site folders, and moves staging's `.env` over. Staging keeps its container and data.

## Cloudflare Tunnel: one-time setup for shareanything.top

1. Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** → type **Cloudflared**, name `shareanything-prod`.
2. On the "install connector" step choose **Docker** and copy only the token (the long string after `--token`). Don't run the command. The `cloudflared` container in `compose.prod.yml` uses the token.
3. **Public hostnames → Add**:
   - Subdomain: *(empty)* · Domain: `shareanything.top` · Service: `HTTP` → `router:80`
   - Optional, the same again with subdomain `www`
   Cloudflare creates the DNS records (CNAME → `<tunnel-id>.cfargotunnel.com`) itself.
4. Save the token on the server (it lives only in the production folder's `.env`, never in GitHub):
   `sudo bash /home/shareanytop/htdocs/shareanything.top/deploy/production/set-tunnel-token.sh` and paste it.
   The script checks it's the token for `shareanything-prod` (not the tunnel ID), saves it and restarts the tunnel.
5. Recommended: in the same `production` environment, set its own `ADMIN_PASSWORD` (and `ADMIN_PATH`) so staging and production admin logins differ. Anything not set there falls back to the repo secrets.
6. Zone `shareanything.top` → **SSL/TLS: Full**, **Network → WebSockets: on** (default).

Then push `production`. The first run starts the blue slot, the router and the tunnel.

## Staging: CloudPanel (unchanged)

### One-time server setup (already done)
```bash
sudo clpctl site:add:reverse-proxy \
  --domainName=shareanything.yashkumarram.com \
  --reverseProxyUrl='http://127.0.0.1:3020' \
  --siteUser=shareany \
  --siteUserPassword='<strong-password>'
sudo clpctl site:install:certificate --domainName=shareanything.yashkumarram.com
```

### Cloudflare (yashkumarram.com zone)
- A record `shareanything` → `137.23.57.199`, **Proxied**
- SSL/TLS **Full (strict)**, WebSockets on

## GitHub Actions secrets

Repo secrets (both environments use them):

| Secret | Value |
| --- | --- |
| `SSH_HOST` | `137.23.57.199` |
| `SSH_USER` | `ubuntu` |
| `SSH_PRIVATE_KEY` | Oracle SSH private key |
| `SSH_PORT` | `22` (optional) |
| `GIPHY_API_KEY`, `ADMIN_PASSWORD`, `ADMIN_PATH` | app settings |

`production` environment secrets (optional; the tunnel token is on the server, not here):

| Secret | Value |
| --- | --- |
| `ADMIN_PASSWORD`, `ADMIN_PATH`, `GIPHY_API_KEY` | optional production-only values |

`deploy/setup-github-secrets.ps1` sets the SSH repo secrets.

## Edge cache for public pages

Prepared but off. See [cloudflare/cache-rules.md](cloudflare/cache-rules.md): it needs a purge-only API token saved
as the `CLOUDFLARE_PURGE_TOKEN` GitHub secret first; `production/cloudflare-purge.sh` then clears the public pages
after every production deploy. Notes, `/new`, `/f/*` and the API are never cached.
