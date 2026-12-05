# Changes by file

Branch `staging`, 5 December 2026. All changes are uncommitted until the staging commit named in DEPLOYMENT_CHECKLIST.md.

## Application code

| File | Change | Why |
|---|---|---|
| `src/lib/site.ts` | Five new entries in `PUBLIC_PAGES` (each with `updated`); `socialTitle()` adds "\| ShareAnything" to og/twitter titles; `organizationJsonLd()` and `ORGANIZATION_ID` | New pages flow into robots, sitemap, footer and llms.txt automatically; brand in link previews; Organization entity |
| `src/lib/note-types.ts` | Five new names in `RESERVED_NOTE_IDS` | No note can be created at a page's address (checked first that no note on staging or production used these names) |
| `src/lib/faq.ts` | Share-link example fixed; two new questions: expiry and end-to-end encryption | Accurate, commonly asked |
| `src/app/page.tsx` | Organization in the JSON-LD graph, `publisher`/`isPartOf` links, `inLanguage`; two more "What people use it for" rows (password, code snippet); H1 eyebrow and step numbers use `text-accent-text` (2.73:1 → 5.07:1 in the light theme) | Entity data; internal links. Layout and design unchanged |
| `src/app/privacy/page.tsx` | New "Analytics" section (Cloudflare Web Analytics, what it reports, Cloudflare's no-cookie statement, retention, link to Cloudflare FAQ) and a separate "Cookies" section | Accurate disclosure; the old text said there was no tracking |
| `src/app/globals.css` | `--on-accent` and `--accent-text` tokens (both themes) with Tailwind colours; styles for `.site-shot` figures, `h3` and `.site-questions` inside `.site-prose` | CTA contrast (WCAG AA); screenshots and Q&A headings in the existing type scale |
| `src/components/site/site-chrome.tsx` | "Start a note" text uses `text-on-accent` instead of white | Contrast 3.07:1 (light) / 2.82:1 (dark) → 6.12:1 / 6.67:1 |
| `src/components/site/screenshot.tsx` (new) | `next/image` figure with lazy loading, `sizes`, alt text and caption, for 9 real screenshots | Phase 5 |
| `src/components/site/page-questions.tsx` (new) | Visible question headings with short answers | Phase 4 (answer-ready content) |
| `src/assets/screenshots/*.webp` (new, 9 files, 21–47 KB each) | Real captures of a production build | Phase 5 |
| `src/app/online-clipboard/page.tsx` (new) | New page | Phase 2 |
| `src/app/password-protected-notepad/page.tsx` (new) | New page | Phase 2 |
| `src/app/pastebin-alternative/page.tsx` (new) | New page | Phase 2 |
| `src/app/share-documents-online/page.tsx` (new) | New page | Phase 2 |
| `src/app/wetransfer-alternative/page.tsx` (new) | New page | Phase 2 |
| `src/app/online-notepad/page.tsx` | Chat section, two screenshots, link to the password page, four Q&As | Phase 3 |
| `src/app/share-text-between-phone-and-pc/page.tsx` | Screenshot, four device sections (Android→Windows, iPhone→Windows, Android→Mac, iPhone→Mac), four Q&As, links to the clipboard, password and files pages | Phase 3 |
| `src/app/send-files-without-signup/page.tsx` | Two screenshots, three Q&As, links to the WeTransfer and documents pages | Phase 3 |
| `src/app/notepad-pw-alternative/page.tsx` | Screenshot, three Q&As, link to the password page | Phase 3 |
| `src/app/how-it-works/page.tsx` | Screenshot, "Guides for common jobs" list linking four new pages | Phase 3 |
| `src/app/faq/page.tsx` | "Guides" list linking four feature pages | Internal links from the FAQ |
| `src/app/llms.txt/route.ts` | Example address fixed; six more key facts (no expiry, not end-to-end encrypted, previews, snippets, no clipboard access, small-file focus) | Assistants get the limits right |
| `server/public-paths.ts` (new) | 301 from wrong-case page addresses (`/FAQ` → `/faq`, query kept); real 404 for `/f/<id>` when the file doesn't exist | URL handling |
| `server/index.ts` | Calls the two handlers above, after `/new` handling | |
| `public/.well-known/security.txt` (new) | Contact, Expires 2027-12-05, Canonical | Security contact |

## Deployment and CI

| File | Change |
|---|---|
| `.github/workflows/deploy.yml` | IndexNow change filter covers the five new page folders, `llms.txt` and the screenshots; new step "Purge public pages from Cloudflare cache" (skips itself while there's no `CLOUDFLARE_PURGE_TOKEN` secret) |
| `deploy/production/cloudflare-purge.sh` (new) | Purges the sitemap URLs plus robots/sitemap/llms after a production deploy |
| `deploy/cloudflare/cache-rules.md` (new) | The prepared cache rule (exact public paths, no query string) and the owner steps to turn it on |
| `deploy/README.md` | Short section pointing at the above |

## Cloudflare zone (changed through the API, not in the repo)

| Setting | Before | After |
|---|---|---|
| HSTS | off | on, `max-age=15552000` (6 months), no `includeSubDomains`, no preload, `nosniff` on |
| Minimum TLS version | 1.0 | 1.2 |
| Early Hints | off | on |

Rollback for any of them: Cloudflare dashboard → SSL/TLS → Edge Certificates (HSTS, minimum TLS) or Speed → Optimization (Early Hints).
Note that browsers that already saw the HSTS header keep using HTTPS for up to 6 months even after it's turned off; the site is HTTPS-only anyway (Always Use HTTPS was already on).

## Not changed

Visual design, layout, fonts, animation, the app (editor, chat, files, password), the database/storage format, Cloudflare Web Analytics (still on), DNS, the tunnel, GitHub secrets.
