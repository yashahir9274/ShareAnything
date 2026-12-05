# SEO, GEO, AEO and AIO implementation summary

5 December 2026, branch `staging`. Based on `docs/seo-audit/`. The design, layout, typography, animation and the app
itself were not changed, apart from a darker shade of coral for small text where the original failed contrast.

Status key: **Implemented** (in the code or Cloudflare) · **Tested** (verified, evidence named) · **Not tested** ·
**Owner action** · **Needs production check** (verify after deploy).

| Phase | Item | Implemented | Tested | Remaining |
|---|---|---|---|---|
| 1 | Privacy policy discloses Cloudflare Web Analytics; separate cookies section | Yes | Yes: beacon present, no cookies/storage visible to the page (production) | Owner: legal review if wanted |
| 1 | Organization JSON-LD (confirmed facts only) | Yes | JSON-LD parses | Needs production check: Rich Results Test. Owner: `sameAs` once profiles exist |
| 1 | Internal links, 2–4 per page, descriptive anchors | Yes | Yes: all 14 targets 200, no vague anchors | — |
| 1 | CTA contrast | Yes (`--on-accent`, `--accent-text`) | Yes: 6.12:1 / 6.67:1 / 5.07:1, Lighthouse a11y 100 | In-app buttons not changed (owner decision) |
| 1 | HSTS 6 months, TLS ≥ 1.2, Early Hints | Yes (Cloudflare API) | Yes, on production | — |
| 1 | security.txt | Yes | Yes (local); needs production check | Renew before 2027-12-05 |
| 1 | URL handling: wrong-case page → 301, missing `/f/<id>` → 404 | Yes | Yes | Needs production check |
| 1 | Brand in social titles | Yes | Yes | — |
| 2 | Five new pages | Yes | Yes: 200, H1, canonical, index, unique metadata, Lighthouse | Needs production check |
| 3 | Seven existing pages expanded (device sections, Q&A, screenshots, links) | Yes | Yes (render, links, Lighthouse) | Device steps **not tested on physical devices** |
| 4 | Question headings, 3–4 Q&As per feature page; llms.txt facts | Yes | Yes (structure) | — |
| 5 | Real screenshots (9, WebP, alt text, captions, responsive) | Yes | Yes (genuine captures, regression run) | — |
| 6 | Content roadmap, brand profile drafts, About draft | Drafts only | — | Owner: confirm facts, create profiles |
| 7 | Edge cache + purge after deploy | Prepared, **off** | Purge skip path tested; rule not deployed | **Owner action**: purge token + GitHub secret, then the rule |
| 7 | JS/CSS/fonts review | Reviewed | Yes (no app code in public chunks) | CSS split not done (not worth it) |
| 8 | Sitemap, robots, canonicals, noindex on notes, IndexNow | Yes | Yes: 14 URLs, valid XML, notes `noindex` | Needs production check; Search Console submission is owner action |
| 9 | Regression, technical, accessibility, performance tests | — | 19/19 regression pass; all page checks pass | Screen reader, physical devices not tested |
| 10 | Documentation | Yes | — | — |

## Documents

CHANGES_BY_FILE · NEW_LANDING_PAGES · KEYWORD_MAPPING · STRUCTURED_DATA_REPORT · PRIVACY_ANALYTICS_CHANGES ·
PERFORMANCE_BEFORE_AFTER · ACCESSIBILITY_REPORT · TEST_RESULTS · DEPLOYMENT_CHECKLIST · REMAINING_ISSUES ·
SEARCH_ENGINE_SUBMISSION_GUIDE, plus CONTENT_ROADMAP, BRAND_PROFILE_DRAFTS and ABOUT_PAGE_DRAFT, and `evidence/`.

## What this doesn't promise

No rankings, traffic or indexing are promised or claimed. The work makes the site clearer, more accurate and easier
to crawl; whether and where it ranks is up to the search engines and to signals outside the site (links, mentions).
