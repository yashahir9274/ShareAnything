# Remaining issues

| Issue | Status | Owner action? | Notes |
|---|---|---|---|
| Edge cache for public pages | Prepared, off | **Yes**: create a purge-only Cloudflare token, save it as GitHub secret `CLOUDFLARE_PURGE_TOKEN`, set repository variable `CLOUDFLARE_CACHE_ENABLED=true`, then create the rule; roll back with the `rollback-production` operation (it purges) | `deploy/cloudflare/cache-rules.md`. Without a purge, cached HTML from an old build would reference deleted JS |
| In-app buttons with white text on coral (3.07:1 / 2.82:1) | Not changed | Decision | Outside the public pages; changing them alters the app's look. Fix is one class (`text-on-accent`) per button |
| Device-specific phone↔PC steps | Written, **not tested on physical devices** | Optional check | Tested in desktop Chrome and phone-size emulation only. The steps are the same web page on each device, but no real iPhone, Android phone or Mac was used |
| Screenshot share links show `http://` | Accepted | No | Local capture over HTTP; production serves HTTPS. Re-capture against staging with HTTPS if it matters |
| Organization `sameAs` | Empty on purpose | **Yes**, after profiles exist | BRAND_PROFILE_DRAFTS.md |
| About page | Draft only | **Yes**: confirm facts | ABOUT_PAGE_DRAFT.md |
| Search Console property and sitemap | Not done here | **Yes** | SEARCH_ENGINE_SUBMISSION_GUIDE.md |
| Rich Results Test on live pages | Not run (pages not live yet) | After deploy | JSON-LD parses locally with no errors |
| Lighthouse on production after deploy | Not run (not deployed) | After deploy | Local after-numbers are in PERFORMANCE_BEFORE_AFTER.md |
| `/terms` description is 105 characters | Unchanged | No | Existing page; short but not wrong |
| Home canonical has no trailing slash | Unchanged | No | Next.js writes `https://shareanything.top`; the same URL as `/` |
| CSS is one render-blocking file (97 KB, 17 KB gzipped) shared with the app | Documented, not changed | No | Splitting it would need restructuring the app's styles; scores are already 97–100 |
| Lighthouse: ~14 KiB legacy JS, ~28 KiB unused JS (framework chunks) | Documented, not changed | No | Would need build-target changes; low value at current scores |
| Lint warning `emptyHint` unused in `chat-panel.tsx` | Unchanged | No | Existed before this work |
| Notes have no QR code (only files do) | Product gap | Decision | Pages never claim a note QR code |
| Screen reader testing | Not done | Optional | |

Nothing here blocks deployment.
