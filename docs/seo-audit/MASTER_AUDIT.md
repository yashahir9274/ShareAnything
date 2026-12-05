# ShareAnything: master SEO audit

Site: https://shareanything.top/ · Audit date: 5 December 2026 · Site live since: 5 December 2026
**Audit only. No source code, UI, database or configuration was changed. Nothing will be implemented until you approve.**

## Reports

| Report | Covers |
|---|---|
| [TECHNICAL_SEO.md](TECHNICAL_SEO.md) | robots.txt, sitemap, canonicals, status codes, redirects, duplicates, meta, Open Graph, headings, internal links, alt text, JS rendering, mobile, Google/Bing readiness |
| [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md) | Lighthouse lab measurements (LCP, CLS, TBT as an INP proxy), page weight, JS bundles, images |
| [GEO_AEO_AIO_AUDIT.md](GEO_AEO_AIO_AUDIT.md) | ChatGPT, Perplexity, Gemini, Copilot, Google AI Overviews readiness |
| [COMPETITOR_ANALYSIS.md](COMPETITOR_ANALYSIS.md) | WeTransfer, Pastebin, PrivateBin, Google Docs and 14 others |
| [KEYWORD_RESEARCH.md](KEYWORD_RESEARCH.md) | The 8 requested clusters plus brand and comparison terms, intent and opportunity (no invented volumes) |
| [PRIORITY_ACTION_PLAN.md](PRIORITY_ACTION_PLAN.md) | The 20 priorities, order, and a 30-day recheck |
| [evidence/](evidence/) | Raw HTML, headers, robots, sitemap, llms.txt, Lighthouse JSON, autocomplete and competitor data |

## Verdict

**Technically ready to be indexed; commercially not yet visible.** Everything a search engine or AI crawler needs is in place and verified:
- crawlable, server-rendered, self-canonical pages;
- a clean allow-list robots.txt and a valid sitemap;
- structured data, llms.txt, IndexNow, and Search Console and Bing Webmaster Tools set up;
- lab performance of 97–100.

**No Critical issues were found.**

The site is invisible in search today for three reasons, in order:
1. It's one day old, and indexing hasn't been verified.
2. Nothing else on the web links to it or mentions it yet (assumption, high confidence).
3. It covers only part of the searches its features match. There are no pages for online clipboard, password notepad, code/Pastebin alternatives or document sharing, and the existing use-case pages are about 300 words with no visuals.

One finding needs a decision soon: **Cloudflare Web Analytics is injected into production pages, while the privacy page says the site runs no analytics.**

## Readiness by area

| Area | Status | Key evidence |
|---|---|---|
| Crawl and index setup | Ready | 9/9 pages 200 + index + self-canonical; robots allow-list; valid sitemap (V) |
| On-page | Good | Unique titles (23–67 chars) and descriptions (105–162); one H1; no heading skips; OG + Twitter image everywhere (V) |
| Structured data | Good, no entity | WebSite, WebApplication, FAQPage, HowTo, BreadcrumbList; no Organization/sameAs (V) |
| Performance (lab) | Very good | Mobile perf 97–100, LCP 1.2–2.0 s, CLS 0, TBT ≤ 60 ms; field data unavailable (V) |
| Accessibility | One failure | CTA contrast 2.82:1 (V) |
| AI crawler access | Ready | 17 crawlers allowed; Cloudflare AI-bot blocking off; llms.txt (V) |
| Content depth and coverage | Weak | 268–648 words per page; 0 images; 5 of 8 requested clusters without a dedicated page (V) |
| Authority / off-site | Weak | Not measured; new domain (A) |
| Google / Bing indexing | Unverified | Set up and submitted; no evidence of indexing yet |
| Privacy claim accuracy | Mismatch | Cloudflare beacon present vs "no analytics" text (V) |

## Verified findings vs assumptions

**Verified** (observed directly; evidence files named in each report):
- all technical checks and status codes;
- Lighthouse numbers;
- the Cloudflare beacon and Cloudflare zone settings (HSTS off, TLS 1.0 minimum, Early Hints off, no cache rules, AI-bot protection off);
- competitor titles and descriptions;
- Google autocomplete suggestions;
- ShareAnything's feature set (codebase and README).

**Assumptions** (marked *(assumption)* in the reports):
- off-site authority (no backlink tool);
- keyword competition levels (qualitative);
- competitor features beyond their page titles;
- how each AI assistant sources answers;
- the expected size of benefits.

**Not available:** search volume, keyword difficulty, CrUX field data, INP, PageSpeed Insights (quota), Bing autosuggest, actual Google or Bing indexing status.

## Content findings (not covered in the other reports)

### C1. Use-case pages are thin and text-only: High

- **Current condition:** each use-case page explains one use in 298–401 words, with no images.
- **Evidence (verified):** word counts from raw HTML: `/online-notepad` 298, `/notepad-pw-alternative` 308, `/share-text-between-phone-and-pc` 309, `/send-files-without-signup` 315, `/how-it-works` 401. 0 `<img>` on all public pages.
- **Recommended solution:** expand each page to fully answer its search intent: real screenshots, step-by-step instructions per device, limits stated plainly, 3–5 Q&As, links to related pages. Keep every claim matched to the code.
- **Expected benefit:** better chance to rank for the long-tail phrases in KEYWORD_RESEARCH.md, and more passages for AI answers. (Assumption.)
- **Complexity:** Medium.

### C2. No pages for five of the eight requested topics: High

- **Current condition:** document sharing, code sharing, private/password notes, online clipboard / share text online, and file sharing with chat have no dedicated page.
- **Evidence (verified):** the sitemap lists 9 pages; none targets these topics. Google autocomplete confirms active demand for "share text online …", "online clipboard …", "password protected notepad online", "share code online without login", "share documents online free without login" and "pastebin alternative …".
- **Recommended solution:** new pages per PRIORITY_ACTION_PLAN.md #3, #5, #10 and #16. "File sharing with chat" stays a differentiator in copy (low standalone demand).
- **Expected benefit:** each page gives the site a chance at a search topic it currently can't appear for. (Assumption.)
- **Complexity:** Medium per page.

### C3. Brand name is a generic phrase: Medium (strategic)

- **Evidence (verified):** Google autocomplete for "share anything" returns unrelated intents ("share anything telegram group", "share anything meaning", quotes). Your own check found the site wasn't in the first 6 result pages for "share anything" (the site launched the same day).
- **Recommended solution:** always write "ShareAnything" as one word with the category next to it ("ShareAnything, the free online notepad"). Build entity signals (Organization schema, consistent profiles, listings). Measure success by category queries, not the bare phrase.
- **Expected benefit:** realistic expectations, and a brand that becomes searchable as "shareanything".
- **Complexity:** Low (consistency) to Medium (profiles).

## Top 20 improvements

These are listed with severity, owner, complexity and basis in [PRIORITY_ACTION_PLAN.md](PRIORITY_ACTION_PLAN.md):

1. Fix the analytics vs privacy-page mismatch (High)
2. First third-party listings: AlternativeTo, Product Hunt, Show HN, Reddit, GitHub (High)
3. New page: online clipboard / share text online (High)
4. Expand the phone-to-PC page with device-specific answers and screenshots (High)
5. New page: password-protected online notepad (High)
6. Real product screenshots with alt text (High)
7. Q&A blocks on each use-case page (Medium)
8. In-content internal links (Medium)
9. Organization JSON-LD + sameAs (Medium)
10. New page: Pastebin alternative / share code snippets (Medium)
11. Expand /online-notepad (collaborative, interview scratchpad) (Medium)
12. Expand /send-files-without-signup (Medium)
13. Edge-cache public pages + purge on deploy (Medium)
14. Fix CTA colour contrast (Medium)
15. HSTS on, minimum TLS 1.2 (Medium)
16. New page: share documents online without login (Medium)
17. Brand profiles + About page with your confirmed facts (Medium)
18. Trim render-blocking CSS, unused/legacy JS; Early Hints (Low)
19. 404 for missing files; redirect `/FAQ`-style variants (Low)
20. llms.txt example, security.txt, brand in og:title (Low)

**Waiting for your approval before implementing any of these.**
