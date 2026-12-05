# Deployment checklist

Production deployment is done and verified separately, by the owner's go-ahead.

## Already live (changed directly in Cloudflare, 5 Dec 2026)

- [x] HSTS 6 months, no subdomains, no preload — verified: `Strict-Transport-Security: max-age=15552000` on https://shareanything.top/
- [x] Minimum TLS 1.2 — verified: TLS 1.1 handshake refused, TLS 1.2 returns 200
- [x] Early Hints on (pages already send font `Link: rel=preload` headers for it to use)
- [x] After the change: `/new` 307, `/healthz` ok, Socket.io polling handshake ok, `www` and `http://` redirect to `https://shareanything.top/`

## Before pushing to staging

- [x] `tsc --noEmit` clean
- [x] `eslint src server`: 0 errors (1 old warning in chat-panel.tsx, not from this work)
- [x] Production build succeeds (28 routes, all 14 public pages static)
- [x] Regression script: 19 passed, 0 failed (TEST_RESULTS.md)
- [ ] Commit on `staging` (only the files in CHANGES_BY_FILE.md; not `sitebuddy/`, `shareanything.top-audit/` or `docs/seo-audit/evidence/comp/`)
- [ ] Push `staging` (owner approval)

## On staging (shareanything.yashkumarram.com)

- [ ] The five new pages open and look like the other guides, on phone and desktop
- [ ] Staging still answers `noindex` and `robots.txt` disallows everything (SITE_INDEXABLE is off there)
- [ ] Create a note, type, open it in a second browser, chat, upload, password-protect: all still work
- [ ] `/FAQ` redirects to `/faq`; a made-up `/f/0000…` returns 404

## Promote to production (owner approval)

```
git push origin origin/staging:refs/heads/production
```

## After the production deploy

- [ ] `https://shareanything.top/sitemap.xml` lists 14 URLs
- [ ] `robots.txt` has `Allow:` lines for the five new pages
- [ ] Each new page returns 200 with `index, follow`; a note returns `noindex, nofollow`
- [ ] CI step "Notify IndexNow" ran (new page folders are in its change filter)
- [ ] CI step "Purge public pages from Cloudflare cache" says it skipped (expected until the token exists)
- [ ] Rich Results Test on `/`, `/faq`, `/how-it-works` (SEARCH_ENGINE_SUBMISSION_GUIDE.md)
- [ ] `https://shareanything.top/.well-known/security.txt` returns 200

## Later, owner action

- [ ] Cache: create the purge-only token and GitHub secret, then the cache rule (`deploy/cloudflare/cache-rules.md`)

## Rollback

- Code: revert the staging commit and promote again.
- Cloudflare settings: see CHANGES_BY_FILE.md (HSTS stays cached in browsers that saw it for up to 6 months).
