# Priority action plan

Audit date: 5 December 2026 · **Nothing in this plan has been implemented. Waiting for your approval.**

Columns:
- **Who:** *Code* is a repository change; *Cloudflare* is a dashboard or API setting; *You* is off-site work or a decision only you can make.
- **Complexity:** L = under 1 hour, M = a few hours, H = a day or more.
- **Basis:** **V** = verified finding, **A** = assumption.

## The 20 highest-priority improvements

| # | Improvement | Severity | Who | Complexity | Basis | Source |
|---|---|---|---|---|---|---|
| 1 | Make the privacy page match reality: turn off Cloudflare Web Analytics on shareanything.top **or** disclose it | High | You decide → Cloudflare or Code | L | V | GEO G1 |
| 2 | Get the first third-party listings: AlternativeTo, Product Hunt, Show HN, relevant Reddit threads, GitHub README | High | You (I draft) | M | A | GEO G4 |
| 3 | New page: online clipboard / share text online (link, QR, no login) | High | Code | M | V | KEYWORDS C8 |
| 4 | Expand `/share-text-between-phone-and-pc` with iPhone→Windows and Android→PC answers, plus screenshots | High | Code | M | V | KEYWORDS C8, GEO G3 |
| 5 | New page: password-protected online notepad (server-checked, auto re-lock; no "encrypted" claim) | High | Code | M | V | KEYWORDS C6 |
| 6 | Add real product screenshots with alt text to the home and use-case pages | High | Code (+ screenshots) | M | V | GEO G7 |
| 7 | Add 3–5 question-and-answer blocks to each use-case page | Medium | Code | M | V | GEO G3 |
| 8 | Add in-content links between FAQ answers and use-case pages, and between use-case pages | Medium | Code | L | V | TECH T4 |
| 9 | Add Organization JSON-LD (name, URL, logo, contact) as `publisher`; add `sameAs` once profiles exist | Medium | Code | L | V | GEO G2 |
| 10 | New page: Pastebin alternative + share code snippets online (syntax highlighting, link, QR) | Medium | Code | M | V | KEYWORDS C5, COMPETITORS |
| 11 | Expand `/online-notepad` (collaborative / shared notepad, interview scratchpad use) | Medium | Code | M | V | KEYWORDS C2 |
| 12 | Expand `/send-files-without-signup` ("without login / account / registration", phone → PC; state the 100 MB limit plainly) | Medium | Code | M | V | KEYWORDS C3 |
| 13 | Edge-cache the 9 public pages at Cloudflare + purge on production deploy | Medium | Cloudflare + Code (CI) | M | V | TECH T1, PERF P1 |
| 14 | Fix CTA colour contrast (white on #ff6b47 = 2.82:1) | Medium | Code (design call) | L | V | PERF P4 |
| 15 | Turn on HSTS and set minimum TLS to 1.2 | Medium | Cloudflare | L | V | TECH T2 |
| 16 | New page: share documents online free without login | Medium | Code | M | V | KEYWORDS C4 |
| 17 | Create brand profiles (X, LinkedIn, GitHub org); short About page with facts you confirm | Medium | You, then Code | M | V | GEO G2 |
| 18 | Trim render-blocking CSS, unused and legacy JS on public pages; turn on Early Hints | Low | Code + Cloudflare | M | V | PERF P2, P3; TECH T7 |
| 19 | Return 404 for missing `/f/<id>` files; redirect `/FAQ`-style case variants of page names | Low | Code | L | V | TECH T3, T6 |
| 20 | Replace the claimable `/team-plans` example in llms.txt; add security.txt; brand in subpage og:title | Low | Code | L | V | GEO G6, TECH T5, T8 |

## Suggested order

**Week 1 (quick, low risk):**
- #1, decided by you.
- #8, #9, #14, #15, #19, #20.
- Start #2: listings take time to be picked up.

**Weeks 2–4 (content):**
- #3, #4, #5, #6, #7.
- Then #10, #11, #12, #16.
- Each new page needs its name added to `RESERVED_NOTE_IDS` and `PUBLIC_PAGES`, its own sitemap `updated` date, and a fact check against the code.

**Weeks 3–6 (infrastructure and polish):**
- #13, #17, #18.

## Recheck protocol (around 5 January 2027)

| Check | Where | Healthy sign |
|---|---|---|
| Indexed pages | Search Console → Pages; Bing → Site Explorer | 9 of 9 public pages indexed; no "Crawled – currently not indexed" |
| Queries | Search Console → Performance | Impressions for phone-to-PC, shared notepad and notepad-with-password terms |
| Field Core Web Vitals | PageSpeed Insights / Search Console CWV report (once there's enough traffic) | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 |
| Lighthouse (lab) | Re-run the commands in PERFORMANCE_REPORT.md | Performance ≥ 95, accessibility 100 after #14 |
| Referring domains | Search Console → Links | First listings from #2 appear |
| AI answers | Ask ChatGPT, Perplexity, Copilot and Gemini "free online notepad with chat and files, no sign-up" and "notepad.pw alternative" | ShareAnything mentioned or cited |
