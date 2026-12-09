# How shareanything.top gets onto page 1

Written 9 December 2026. Everything here was checked on that date; nothing was submitted, pushed or deployed.

## 1. Why the site isn't in the results yet

Four reasons, most important first. None of them is a bug on the site.

1. **The site is days old to Google.** The code started on 26 November, and production was opened to search
   engines on 5 December. A brand-new domain with no links usually takes **weeks** to be fully indexed, and
   **months** to rank for anything competitive. Searching for `site:shareanything.top` and for the bare domain
   returned no pages from the site on 9 December.
2. **Nothing on the web links to it.** Search engines find and trust new sites through links from sites they already
   know. Today there are none that I could find. This is the biggest lever, and only you can pull it (section 4).
3. **The best SEO work isn't live.** `production` is still at 8d088af. The two commits after it (49377e1 and
   045695a: five new guides, real screenshots, Q&A sections, Organization data and more) and this week's fixes exist
   only on your PC. Google can't rank pages it has never seen. Pages like `/online-clipboard` and
   `/pastebin-alternative` currently open an empty note on production instead of a guide.
4. **The main searches are crowded, and the top 10 is mostly directories.** For "online notepad share with link no
   sign up", "free online notepad with password no login" and "online clipboard share text between devices", most of
   page 1 is AlternativeTo, Product Hunt and Chrome Web Store pages, plus big brands (ClickUp, QuillBot, Microsoft,
   Google). A one-week-old site can't outrank those for the head terms. It can **appear inside them**, by getting
   listed (section 4).

What is already fine (checked live on 9 December, so don't spend time here):
- Google and Bing crawlers get the full page with status 200; Cloudflare doesn't block them.
- `index, follow`, a canonical address, a valid sitemap of 9 pages, `www` and `http` redirect to
  `https://shareanything.top/`.
- `robots.txt` allows the public pages and hides private notes.
- Google Search Console is verified (two DNS TXT records).
- About 590 words on the home page, one H1, FAQ section, structured data.

## 2. What "top 10" can realistically mean

No one can promise a position, and anyone who does is guessing. As a rough guide for a new site that does the
work below:

| Search | Realistic? | Rough time |
| --- | --- | --- |
| `shareanything`, `share anything notepad` (your brand) | Yes, position 1 | days to 2 weeks after indexing |
| Long, specific searches: "online notepad you can share with a link", "share text from phone to pc without app", "notepad.pw alternative", "send file without account qr code", "password protected notepad that relocks" | Yes, page 1 is possible | 1–4 months |
| "online clipboard", "pastebin alternative", "dontpad alternative" | Possible, harder | 3–6 months, needs links |
| "online notepad", "notepad", "file sharing" | Not soon | 6–12+ months, needs many good links |

Being **inside** the AlternativeTo and Product Hunt pages that already rank is the fastest way onto page 1 for the
crowded searches.

## 3. Do these first (this week)

1. **Deploy what's ready.** Push `staging`, run the staging checklist (`docs/readiness/PRODUCTION_READINESS_REPORT.md`
   section 16), then promote to production. This puts 14 public pages live instead of 9. *(Needs your approval.)*
2. **Search Console** (search.google.com/search-console → property `shareanything.top`):
   - Sitemaps → submit `https://shareanything.top/sitemap.xml` (submit again after the deploy).
   - URL inspection → paste each public page address → **Request indexing**. Do the home page first, then the
     guides. Google limits this to a handful a day, so spread it over a few days.
   - Pages → note which pages are "Discovered – currently not indexed". That label is normal for a new site and
     clears as links arrive.
3. **Bing Webmaster Tools** (bing.com/webmasters): add the site with "Import from Google Search Console" (one click,
   no DNS work). Bing also feeds DuckDuckGo, Yahoo, Ecosia and ChatGPT search. IndexNow already pings Bing after
   each production deploy.
4. **Check the brand search a week later.** Search `shareanything.top` and `site:shareanything.top` on Google. If the
   home page is there, indexing works and everything after this is about authority.

## 4. Get listed where page 1 already is

Do these by hand, in this order. Each needs an account, so each is yours to do; I can fill in forms with you if you
want. Use a role address on the domain (contact@shareanything.top), never a personal phone or home address.

| # | Where | Why it matters | Link type |
| --- | --- | --- | --- |
| 1 | **AlternativeTo** (alternativeto.net): add ShareAnything, then mark it as an alternative to **notepad.pw, Dontpad, ProtectedText, Pastebin, ShareTXT** | Its "X alternatives" pages are on page 1 for exactly your searches | nofollow, but sends visitors and gets cited by AI answers |
| 2 | **SaaSHub** (saashub.com) | Ranks for "[tool] alternatives" | followed |
| 3 | **Product Hunt** (producthunt.com) | Its product pages rank for "online notepad …" searches | followed |
| 4 | **Peerlist**, **PeerPush**, **Fazier**, **Uneed**, **Microlaunch** | Notepad tools on these already show on page 1; low competition | mostly followed |
| 5 | **Show HN** (news.ycombinator.com) | Real visitors and links if people like it | nofollow |
| 6 | **Reddit**: r/SideProject first, then r/InternetIsBeautiful | Visitors, and AI tools read Reddit | nofollow |
| 7 | **SourceForge**, **Slashdot**, **F6S** | Old, trusted sites; quick profiles | followed |
| 8 | A GitHub repository or profile README that links to the site | Developers find it; AI tools read GitHub | followed |

Skip paid "submit to 500 directories" services and tiny directories with no visitors. They don't help and can hurt.

## 5. Ready-to-paste copy

Only facts that are on the live site. Don't add "open source", "no ads", "no tracking" or "encrypted": none of those
is confirmed. Change the wording a little per site rather than pasting one text everywhere.

**Name:** ShareAnything · **Website:** https://shareanything.top · **Category:** Note-taking / Productivity /
File sharing · **Price:** Free · **Platforms:** Web (any browser), installable on phones as a home-screen app

**Tagline (under 60 characters)**
- A free notepad that lives at a link. No sign-up.
- Share notes and files with a link. No account.

**Short description (about 160 characters)**
> A free online notepad you share with a link. Write together live, chat beside the note, add files up to 100 MB and
> lock it with a password. No sign-up.

**AlternativeTo / SaaSHub (alternative angle)**
> ShareAnything is a free online notepad that lives at a link, like notepad.pw or Dontpad, with more built in. Pick a
> name, and shareanything.top/your-name is your note. Anyone with the link can edit it with you live and see changes
> as they're typed. There's a chat beside the note, files up to 100 MB with previews and their own QR-code share page,
> and an optional password lock that can lock the note again after a time you choose (5 minutes to 30 days). It works
> in any browser, with no account and no install.

**Product Hunt (outcome angle; about 260 characters)**
> Type a name, get a note at shareanything.top/that-name, send the link. Everyone who opens it writes with you live,
> chats beside the note and can drop in files up to 100 MB. Lock it with a password if it's private. Free, no sign-up.

**Product Hunt first comment, from you** *(fill in the bracketed part yourself)*
> Hi, I'm [your name]. I built ShareAnything because [the real reason: for example, moving text from my phone to my
> laptop kept meaning emailing myself]. It's one link: open the same note on two devices and whatever you paste on
> one shows up on the other. I'd love honest feedback on what's confusing or missing.

**Show HN (technical angle; title under 80 characters)**
> Show HN: ShareAnything – a notepad at a URL with live co-editing, chat and files

> Every note is just a URL path. Edits sync live between everyone on the page, two people typing at once both keep
> their words, and there's a chat and file area beside the note. Optional password lock is checked on the server,
> so the text, files and chat aren't sent until the password is right, and the note can relock after a set time. No
> accounts. Built with Next.js and Socket.io. Happy to answer questions about the sync and the password lock.

*(Check the technical claims against the code before posting; HN readers will ask.)*

**Reddit r/SideProject**
> Title: I made a notepad that lives at a link, no sign-up (shareanything.top)
>
> Pick a name and shareanything.top/that-name is your note. Send the link and whoever opens it edits with you live.
> I mostly use it to move text and files between my phone and laptop without emailing myself. It also has a chat
> beside the note, files up to 100 MB with a QR code, and a password lock. Looking for feedback: what would stop you
> using it?

**Assets each listing will ask for:**
- A square logo: https://shareanything.top/icon-512.png and https://shareanything.top/logo.svg already exist. Some
  sites want 1024×1024, so export a larger copy of the SVG.
- 3–5 screenshots of the real app: nine are in `src/assets/screenshots/` (added in 49377e1). They're 2026-12 WebP
  files; some directories want PNG or JPG, so convert as needed.
- Ideally a 60–90 second screen recording.

## 6. Keep going after week 1

- **One new helpful page every week or two**, each answering one specific search people type. Candidates from
  `KEYWORD_RESEARCH.md`: "shared notepad for interview", "share code snippet online without login", "how to move a
  file from iPhone to Windows without a cable". Each page must describe what ShareAnything really does.
- **Answer real questions** on Reddit and Quora where someone asks how to get text from phone to PC, and mention the
  site only where it truly fits. Never spam threads.
- **Ask people who use it** to share their note links; every real link to the site helps.

## 7. How you'll know it's working

| When | Look at | Good sign |
| --- | --- | --- |
| Week 1 | Search Console → Pages | Home page indexed; the other pages "discovered" |
| Weeks 2–4 | Search Console → Performance → Queries | Impressions for the brand and long, specific searches |
| Weeks 2–4 | AlternativeTo, Product Hunt listings live | Visitors in Cloudflare Web Analytics from those sites |
| Month 2–3 | Search Console → Links | 10+ sites linking |
| Month 2–4 | Positions for the section 2 long searches | Moving into the top 20, then the top 10 |

If after 4 weeks Search Console shows the pages as "Crawled – currently not indexed", that's a quality or trust
signal, not a technical one: the answer is more links and more useful content, not more technical tweaks.
