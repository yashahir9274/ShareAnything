# GEO / AEO / AIO audit (AI search readiness)

Audit date: 5 December 2026 · Audit only, nothing was changed.

GEO is generative engine optimisation, AEO is answer engine optimisation, and AIO is AI optimisation. This report covers ChatGPT, Perplexity, Gemini, Microsoft Copilot and Google AI Overviews.

## How each assistant finds pages (assumption: public documentation and general knowledge, not tested here)

| Assistant | Main sources | What that means for ShareAnything |
|---|---|---|
| Google AI Overviews / AI Mode | Google's search index | Needs Google indexing first. Uses Googlebot; `Google-Extended` only controls Gemini training and grounding, not Search. |
| Gemini | Google index + Google-Extended permission | Same as above. |
| Microsoft Copilot | Bing index | Bing indexing (and IndexNow) matters most. |
| ChatGPT search | Its own crawler (OAI-SearchBot), plus search partners including Bing | Needs OAI-SearchBot access and, in practice, Bing visibility. |
| Perplexity | Its own crawler (PerplexityBot), plus other indexes | Needs PerplexityBot access; cites pages with clear, quotable answers. |

No assistant has been tested for whether it mentions or cites ShareAnything. With a one-day-old site, none can be expected to yet. **Unverified.**

## What works (verified)

| Area | Evidence |
|---|---|
| Crawler access | robots.txt explicitly allows GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Google-Extended, Applebot(-Extended), DuckAssistBot, meta-externalagent, Amazonbot, Googlebot and Bingbot on the 9 public pages. A test fetch of `/faq` with GPTBot, ClaudeBot, PerplexityBot and bingbot user agents returned 200. |
| Cloudflare not blocking AI bots | Zone bot settings: `ai_bots_protection: disabled`, `crawler_protection: disabled`, `fight_mode: false`, `is_robots_txt_managed: false` (Cloudflare isn't rewriting robots.txt). |
| Server-rendered text | All answers are in the raw HTML; no JavaScript is needed to read them. |
| llms.txt | 200, about 5 KB: a one-sentence summary, key facts (limits, password, re-lock), all 9 pages with summaries, and all 13 FAQs. |
| One consistent summary sentence | The same `SITE_SUMMARY` is used in the home description, JSON-LD and llms.txt. |
| Answer-shaped content | /faq has 13 question-headed answers with FAQPage JSON-LD. /how-it-works and the phone-to-PC page have numbered steps with HowTo JSON-LD. |
| Concrete, quotable facts | 100 MB per file, 500 MB and 300 files per note, password re-lock from 5 minutes to 30 days, 1,000 chat messages kept. |
| IndexNow | Wired into production deploys, so Bing-fed assistants (Copilot, partly ChatGPT) hear about changes quickly. |

## Issues

### G1. The privacy page says "no analytics", but Cloudflare Web Analytics runs: High

- **Current condition:** the privacy page states ShareAnything "doesn't run analytics or advertising scripts". In real browsers, Cloudflare injects its Web Analytics beacon into production pages.
- **Evidence (verified):** a Chrome user-agent request to `https://shareanything.top/` returns `<script … src="https://static.cloudflareinsights.com/beacon.min.js/…" data-cf-beacon='{"version":"2024.11.0","token":"…"}'>`. Lighthouse also lists it as the only third-party script. Staging has no beacon. Cloudflare's Web Analytics site list for this account doesn't show shareanything.top, so where it's switched on still needs checking in the dashboard. **Assumption:** it's an automatic Web Analytics / RUM setting on the zone.
- **Why it matters for AI search:** assistants quote privacy claims directly ("does ShareAnything track you?"). A claim that doesn't match what the page loads is a trust and accuracy problem, and possibly a legal one.
- **Recommended solution:** either turn off Cloudflare Web Analytics for shareanything.top (Cloudflare dashboard → Analytics & Logs → Web Analytics, or Speed → Observatory RUM), or update the privacy page to say Cloudflare Web Analytics is used: it's cookieless and collects aggregate page-load and visit data.
- **Expected benefit:** the published privacy statement becomes accurate.
- **Complexity:** Low. It's your decision which way to go.

### G2. Brand entity is thin (no Organization, no sameAs, no About page): Medium

- **Current condition:** AI systems can learn what the product is, but not who is behind it or where else it exists.
- **Evidence (verified):** JSON-LD types on the site are WebSite, WebApplication, FAQPage, HowTo and BreadcrumbList. There's no Organization/Person, logo, `sameAs` or `publisher`, and no About page. No social profiles exist yet (stated by you earlier).
- **Recommended solution:** add an Organization node (name, URL, logo, contact email `contact@shareanything.top`) referenced as `publisher` from WebSite and WebApplication. Add `sameAs` once profiles exist (X, LinkedIn, GitHub, Product Hunt, AlternativeTo). Consider a short About page with facts **you** confirm (who runs it, where, since when).
- **Expected benefit:** clearer brand disambiguation. "share anything" is also a common phrase and the name of unrelated apps; Google autocomplete for "share anything" suggests "share anything telegram" and "share anything meaning" (`evidence/autocomplete.txt`).
- **Complexity:** Low for the schema; the About page needs your facts.

### G3. Answers live on one page only: Medium

- **Current condition:** only /faq has Q&A structure. The use-case pages answer questions in prose without question headings.
- **Evidence (verified):** FAQPage JSON-LD exists only on /faq. The use-case pages' H2s are statements, not questions (`evidence/onpage.txt`).
- **Recommended solution:** add 3–5 page-specific questions with direct 1–3 sentence answers to each use-case page. Examples: "Can I send a file without an account?", "How do I move text from my phone to my PC?", "Is there a size limit?". Lead each section with the direct answer, then the detail.
- **Expected benefit:** more passages that assistants can lift and cite word for word. (Assumption: consistent with how answer engines extract passages.)
- **Complexity:** Low–Medium (writing).

### G4. No off-site mentions for assistants to corroborate: High

- **Current condition:** assistants prefer facts they can confirm on several independent sites.
- **Evidence:** no backlink or mention data source is connected, so this is **not measured**. **Assumption (high confidence):** a domain that went live on 5 Dec 2026 has essentially no third-party mentions.
- **Recommended solution:** get listed and discussed where assistants read. Listings on AlternativeTo and Product Hunt; a Show HN; Reddit threads (r/SideProject, r/InternetIsBeautiful) where people ask for notepad.pw, dontpad or Pastebin alternatives; GitHub README links.
- **Expected benefit:** these listings are the pages assistants usually cite for "best X alternative" questions. (Assumption.)
- **Complexity:** Medium. Off-site work you do; I can draft it.

### G5. Comparison and alternative pages are missing: Medium

- **Current condition:** only one comparison page (notepad.pw).
- **Evidence (verified):** see KEYWORD_RESEARCH.md. Google autocomplete shows active "pastebin alternative (no login / free / no ads)" and "wetransfer alternative (free / without email)" queries.
- **Recommended solution:** honest comparison pages that describe what ShareAnything does and let readers compare, as the notepad.pw page does: Pastebin, PrivateBin, dontpad, protectedtext, WeTransfer (small files only).
- **Expected benefit:** "X alternative" is one of the most common question types put to assistants. (Assumption.)
- **Complexity:** Medium (content + fact-checking).

### G6. llms.txt uses a claimable note address as its example: Low

- **Evidence (verified):** llms.txt says "Each note lives at its own address, like https://shareanything.top/team-plans". Anyone can create that note and put any content there.
- **Recommended solution:** describe the pattern without a live example (`https://shareanything.top/<any-name>`), or reserve the example name.
- **Expected benefit:** an assistant can't quote or link a note someone else controls as if it were official.
- **Complexity:** Low.

### G7. No visuals for multimodal answers: Low

- **Evidence (verified):** zero `<img>` on public pages.
- **Recommended solution:** real product screenshots with descriptive alt text (note editor, chat, files tab, password lock, phone and PC side by side).
- **Expected benefit:** image search presence, and richer previews in assistants that show images. (Assumption.)
- **Complexity:** Medium.

## Readiness by assistant

| Assistant | Access | Content | Entity / corroboration | Overall |
|---|---|---|---|---|
| Google AI Overviews | Ready | Good | Weak (G2, G4) | Waiting on indexing + mentions |
| Gemini | Ready (Google-Extended allowed) | Good | Weak | Same |
| Copilot | Ready (Bing + IndexNow) | Good | Weak | Likely first to show the site (assumption) |
| ChatGPT | Ready (OAI-SearchBot allowed) | Good | Weak | Same |
| Perplexity | Ready (PerplexityBot allowed) | Good | Weak | Same |
