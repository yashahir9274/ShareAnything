# Competitor analysis

Audit date: 5 December 2026 · Audit only.

**Method.** Each competitor's homepage was fetched on 5 Dec 2026 and its `<title>`, meta description and H1 recorded (`evidence/competitors.txt`, raw HTML in `evidence/comp/`). That is **verified** positioning: what they tell search engines they are. Feature notes marked *(assumption)* come from general knowledge and weren't checked on their sites. No traffic, ranking or backlink data was available, so none is claimed.

## What competitors tell search engines (verified)

| Competitor | Category | Title | Main promise (from meta description / H1) |
|---|---|---|---|
| WeTransfer | Large file transfer | "WeTransfer \| Send Large Files Fast" | "send your files around the world without an account … for free" |
| Pastebin | Text / code paste | "Pastebin.com - #1 paste tool since 2002!" | "store text online for a set period of time" |
| PrivateBin | Encrypted paste (open-source project) | "PrivateBin" | "General information on the PrivateBin project." (project site; pastes run on separate instances) |
| Google Docs | Collaborative documents | "Google Docs: Online Document & PDF Editor \| Google Workspace" | H1 "Online, collaborative documents"; "Collaborate in real-time from any device" |
| anotepad | Online notepad | "Online Notepad - Take Notes and Share Notes Online" | "free, fast notepad … Autosaves as you type, no sign-up needed" |
| protectedtext | Password notepad | "Online Notepad - free, no ads, no login" | "notepad with password … without having to login" |
| dontpad | Notepad at a URL | "Dontpad.com" | no description (H1 "DONTPAD") |
| notepad.pw | Notepad at a URL | (blocked by a Cloudflare challenge for automated fetch) | — |
| JustPaste.it | Text/image paste | "JustPaste.it - paste text and share with your friends" | "The quickest way to share text and images" |
| Hastebin (Toptal) | Code paste | "Hastebin" | "storing and sharing text and code snippets with anyone" |
| ControlC | Text/image paste | "ControlC - One click image and text hosting" | "Share text, images, and GIFs" |
| Codeshare | Live code editor | "Codeshare - Share code in real-time with developers in your browser" | "online code editor for interviews, troubleshooting, teaching" |
| Etherpad | Collaborative editor (self-host) | "Etherpad" | H1 "the editor for documents that matter" |
| Send Anywhere | File transfer | "Send Anywhere" | "share files across all of your devices … any size" |
| PairDrop | Nearby P2P transfer | "PairDrop \| Transfer Files Cross-Platform. No Setup, No Signup." | "share images, videos, PDFs, and links with people nearby" |
| Snapdrop | Nearby transfer | "Snapdrop – Send Files Like AirDrop to Any Device, No App" | "A free AirDrop alternative in the browser" |
| Wormhole | Encrypted file transfer | "Wormhole - Simple, private file sharing" | "end-to-end encryption and a link that automatically expires" |
| rentry.co | Markdown paste | (no response to the automated fetch) | — |

## How ShareAnything compares (ShareAnything features verified in the codebase and README)

| Capability | ShareAnything | Typical competitor *(assumption unless noted)* |
|---|---|---|
| No account | Yes | Most notepads and pastes; WeTransfer says "without an account" (verified) |
| Note at a memorable URL you choose | Yes | dontpad, notepad.pw, protectedtext |
| Real-time co-editing (several people typing) | Yes (Yjs CRDT) | Google Docs, Etherpad, Codeshare; not Pastebin, PrivateBin, WeTransfer |
| Rich text (fonts, colours, images, YouTube) | Yes (TipTap) | Google Docs; anotepad has rich text (verified: "plain or rich text") |
| Chat beside the note | Yes | Rare in this category |
| Files in the same link | Yes, 100 MB each, 500 MB / 300 per note | WeTransfer and Send Anywhere are file-only; notepads usually text-only |
| Code snippets with syntax highlighting | Yes (Files tab) | Pastebin, Hastebin, Codeshare |
| Password lock | Yes, server-checked, auto re-lock 5 min–30 days | protectedtext, notepad.pw; PrivateBin uses client-side encryption |
| End-to-end encryption | **No** (server-checked password, not E2EE) | PrivateBin, Wormhole, protectedtext (verified for Wormhole: "end-to-end encryption") |
| Auto-expiring links | **No** (notes persist; files until deleted) | Pastebin ("for a set period of time", verified), Wormhole (verified), PrivateBin |
| Large files (GBs) | **No** (100 MB per file) | WeTransfer ("large files", verified), Send Anywhere ("any size", verified) |
| Phone ↔ PC handoff | Yes (same link on both; QR on file pages) | Snapdrop, PairDrop (nearby devices only) |
| Installable app / notifications | Yes (PWA, in-tab notifications) | — |

## Positioning gap ShareAnything can own

There are three groups of competitors:
- **Notepads** (anotepad, protectedtext, dontpad, notepad.pw) are text-only or single-user.
- **File transfer tools** (WeTransfer, Send Anywhere, Wormhole, Snapdrop) are files-only, with no shared text.
- **Collaborative editors** (Google Docs, Etherpad) need an account or a server.

ShareAnything's verified combination fits none of these groups: **one link with a live shared note, chat and files, no account**. No competitor title above claims that combination.

## Where ShareAnything should not compete head-on (honest limits)

- **"Large file transfer" / "send large files"**: WeTransfer and Send Anywhere promise large or any-size files; ShareAnything caps files at 100 MB. Target "send files without signing up" and "small files with a note" instead.
- **"Encrypted / zero-knowledge paste"**: PrivateBin and Wormhole are end-to-end encrypted; ShareAnything isn't. Don't claim encryption. Position on "password lock checked by the server".
- **"Self-destructing / expiring paste"**: not a feature today.

## Content gaps vs competitors (verified absence on shareanything.top)

| Gap | Competitor that targets it | Suggested page |
|---|---|---|
| Pastebin-style code/text sharing | Pastebin, Hastebin, JustPaste.it, ControlC | "Share code or text online with a link" + "Pastebin alternative" |
| Password notepad | protectedtext ("notepad with password") | "Password-protected online notepad" |
| Online clipboard / phone-to-PC text | Snapdrop, PairDrop (files), clipboard tools | "Online clipboard" (extends the phone-to-PC page) |
| Collaborative editing without an account | Google Docs (needs a Google account, assumption), Etherpad | "Google Docs alternative without an account" (careful, factual) |
| File sharing without sign-up | WeTransfer ("without an account") | Expand `/send-files-without-signup`; "WeTransfer alternative for small files" |
| Live code editing | Codeshare | Not a fit today (code snippets aren't a live code editor). Skip or describe accurately. |

## Update, 6 December 2026

Fetched again: **LocalSend** (title "LocalSend: Share files to nearby devices"; description "free, open-source,
cross-platform file sharing tool … to nearby devices"; H1 "Share files without the cloud"). notepad.pw still answers
automated fetches with HTTP 403, so its positioning stays unverified.

LocalSend, PairDrop and Snapdrop are **nearby, device-to-device** tools: both devices must be on the same network (LocalSend
needs an installed app *(assumption from its own description of "nearby devices")*). ShareAnything works across networks
through a link, keeps the text afterwards, and adds a live note and chat, but it does go through a server and it isn't
end-to-end encrypted. So the honest angle is "when the other device isn't next to you, or you want the text to stay",
not "faster than AirDrop".

| Competitor | Their promise (verified) | ShareAnything page that answers the same need | Angle to use (true today) |
|---|---|---|---|
| Send Anywhere | files of any size across devices | `/send-files-without-signup` | small files plus a note and chat, no app, no account |
| WeTransfer | send large files, no account | `/wetransfer-alternative` | says plainly it's for files up to 100 MB |
| Pastebin | store text for a set period | `/pastebin-alternative` | live editing, highlighted snippets, QR; no expiry |
| notepad.pw | (unverified, 403) | `/notepad-pw-alternative` | live co-editing, chat, files |
| PairDrop / Snapdrop | nearby P2P transfer, no signup | `/share-text-between-phone-and-pc`, `/online-clipboard` | works when devices are on different networks; text persists |
| LocalSend | nearby sharing without the cloud | `/share-text-between-phone-and-pc` | no install on either device |

No new page is proposed for LocalSend or PairDrop: the phone-to-PC and clipboard pages already answer that intent, and an
"alternative" page would mostly repeat them. Search volumes and rankings were not measured, so none are given.
