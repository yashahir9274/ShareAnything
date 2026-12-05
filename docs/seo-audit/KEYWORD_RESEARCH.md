# Keyword research

Audit date: 5 December 2026 · Audit only.

## Method and limits

- **Evidence used:** Google autocomplete suggestions for 24 seed phrases, collected 5 Dec 2026 (`evidence/autocomplete.txt`). Autocomplete shows phrases people actually type, roughly ordered by popularity. It does **not** give search volume.
- **Bing autosuggest:** the endpoint returned no usable data, so it's not used.
- **Not available:** search volume, keyword difficulty, CPC and SERP positions. No paid keyword tool (Google Ads Keyword Planner, Ahrefs, Semrush, DataForSEO) is connected. **No numbers are given or implied.** "Competition" below is a qualitative judgment from who targets the phrase (COMPETITOR_ANALYSIS.md), labelled *(assumption)*.
- **Intent labels:** **Navigational** (looking for a specific site), **Transactional/Tool** (wants to use a tool now), **Informational** (wants to learn how), **Commercial** (comparing options).

## Cluster 1: Free online notepad

| Evidence (Google autocomplete) | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| free online notepad · …share · …no sign up · …no login required · …with password · …with fonts · …editor · …app | Tool | High: anotepad, protectedtext, dontpad, notepad.pw and many single-purpose notepad sites | `/` (title "free online notepad you can share, no sign-up"), `/online-notepad` |
| online notepad share · online notepad editor · online notepad for writing | Tool | High | `/`, `/online-notepad` |

**Opportunity:** the modifiers people type ("share", "no sign up", "no login required", "with password", "with fonts") match what ShareAnything already does. Target the long-tail combinations: "free online notepad no login", "online notepad with password", "online notepad you can share". Avoid "with pen", "draw", "compiler", "for html" and "to pdf": those are features ShareAnything doesn't have.

## Cluster 2: Collaborative / shared notepad

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| collaborative notepad online (free) · live collaborative notepad · collaborative notepad app | Tool | Medium: Google Docs, Etherpad, a few notepads | `/online-notepad` |
| shared notepad online (free) · shared notepad for interview · shared notepad website · shared notepad app | Tool | Medium | `/online-notepad` |

**Opportunity:** strong fit, since real-time co-editing is verified. "shared notepad for interview" / "shared notepad online for interview" is a distinct use case (interviewers sharing a scratchpad) with no page today. Note that live code editing for interviews is Codeshare's niche; ShareAnything offers a shared rich-text note plus code snippets, not a live code editor, so word that page carefully.

## Cluster 3: Online file sharing (no sign-up)

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| online file sharing without login · …free without login · …with link · …with code · …from phone to pc | Tool | Very high for the head term (WeTransfer, Send Anywhere, cloud drives); medium for "without login" variants | `/send-files-without-signup` |
| send files without login · …without account · …without registration · …without email · …without limit | Tool | High | `/send-files-without-signup` |

**Opportunity:** own the "without login / without account / without registration" variants and "from phone to PC". Don't target "without limit", "large files" or "without compression": the 100 MB cap makes those a poor match.

## Cluster 4: Document sharing

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| share documents online free without login · …via link · …anonymously · document sharing website/link/free | Tool / Commercial | High (Google Drive/Docs, Dropbox, DocSend-type B2B tools) | none |

**Opportunity:** a "share a document with a link, no account" page. ShareAnything can share both a live document (the note) and uploaded files (PDF, DOCX as files with previews for PDF). Avoid B2B "document sharing platform/software" phrasing: that intent is enterprise tools.

## Cluster 5: Code sharing

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| share code online (free / without login / with link) | Tool | High (Pastebin, Hastebin, GitHub Gist, Codeshare) | none |
| code sharing · code sharing platform/website | **Ambiguous** | — | — |

**Warning (verified from autocomplete):** "code sharing" is dominated by unrelated meanings: airline codeshares ("code sharing flight", "…in aviation") and UK government share codes ("share code online right to work", "…gov.uk"). Don't target the bare term. Use "share code snippet online", "share code online without login" and "pastebin alternative".

**Opportunity:** a page for the verified code-snippet feature (syntax-highlighted previews, shareable `/f/` link with QR).

## Cluster 6: Private notes

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| password protected notepad (online / app) · free online notepad with password · share private notes online | Tool | Medium–High (protectedtext owns "notepad with password") | covered in `/faq` and `/how-it-works` only |
| private notes online (free) | Tool | Medium | none |

**Opportunity:** a dedicated "Password-protected online notepad" page: server-checked password, auto re-lock from 5 minutes to 30 days, files and chat locked too. **Don't say "encrypted"** (the password is checked on the server; content isn't end-to-end encrypted). Skip the "password protect notepad windows 11" variants, which are about the Windows app.

## Cluster 7: File sharing with chat

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| file sharing chat · file sharing in chat with external users · teams file sharing in chats | Mostly navigational (Microsoft Teams, ChatGPT uploads) | — | home features list |

**Finding:** autocomplete shows little demand for "file sharing with chat" as a standalone tool; the suggestions are about Teams and ChatGPT. Treat chat as a **differentiator** in copy on other pages, not as a keyword target.

## Cluster 8: Share text between devices

| Evidence | Intent | Competition *(assumption)* | Current page |
|---|---|---|---|
| share text between phone and pc · send text between phone and pc · share text between android and pc / iphone and pc | Tool / Informational | Medium (Phone Link, Snapdrop, PairDrop, clipboard sites, how-to articles) | `/share-text-between-phone-and-pc` |
| send text from phone to pc (online) · how to send/copy/transfer text from phone to pc | Informational | Medium | same |
| share text between devices (online) · share text across devices | Tool | Medium | same |
| online clipboard (share / text / file) · share text online (with link / with code / with qr code / without login / live) | Tool | Medium | none for "online clipboard" or "share text online" |

**Opportunity:** strongest cluster for a new site. The existing page fits exactly. Add "how to…" question answers (iPhone → Windows, Android → PC) and new pages for "online clipboard" and "share text online with a link / QR code / without login".

## Brand and comparison terms

| Evidence | Notes |
|---|---|
| "share anything": share anything online · …anywhere · …telegram group · …meaning | The brand is a generic phrase with unrelated meanings (Telegram groups, quotes). Ranking for the bare phrase will be slow. Use "ShareAnything" (one word) consistently and pair it with the category ("ShareAnything online notepad"). |
| pastebin alternative (no login / no limit / for text / free / no ads / online) | Active commercial demand; a page fits |
| wetransfer alternative (free / without email / …) | Active, but most variants are about large files (10 GB). Only "without email" and "free" fit, for small files |
| dontpad alternative → "dont pad alternative"; notepad.pw alternative → no suggestions; privatebin alternative → only the bare term | Low autocomplete signal. The existing notepad.pw page is fine to keep, but don't expect much volume from these (assumption) |

## Priority keyword map

| Priority | Target phrase group | Page | Status |
|---|---|---|---|
| 1 | share text between phone and pc / send text from phone to pc | `/share-text-between-phone-and-pc` | Exists, expand |
| 2 | online clipboard / share text online with link · qr · without login | new `/online-clipboard` or `/share-text-online` | Missing |
| 3 | shared / collaborative notepad online free | `/online-notepad` | Exists, expand |
| 4 | free online notepad no login / with password / share | `/` + new `/password-protected-notepad` | Partly missing |
| 5 | send files without login / account / registration, from phone to pc | `/send-files-without-signup` | Exists, expand |
| 6 | pastebin alternative / share code online without login | new `/pastebin-alternative` (+ code snippets section) | Missing |
| 7 | share documents online free without login / via link | new `/share-documents-online` | Missing |
| 8 | shared notepad for interview | section or page | Missing |
| 9 | wetransfer alternative without email (small files) | new page, honest about the 100 MB limit | Missing |
