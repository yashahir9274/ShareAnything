# New landing pages

All five use the existing `SitePage` + `Article` layout, so they look like the other guides. Each has one H1, a
unique title and description, a canonical URL, breadcrumb structured data, real screenshots, 4 visible questions with
short answers, and 2–4 links to related pages. Every claim was checked against the code (file named in each page's
source comment).

| Page | Title | What it says | What it deliberately doesn't say |
|---|---|---|---|
| `/online-clipboard` | Online clipboard between your devices | Open one note on several devices and paste into it; text, code, files up to 100 MB; privacy and no-expiry advice | No device clipboard integration: the page states plainly that ShareAnything never reads or writes the clipboard |
| `/password-protected-notepad` | Password-protected notepad, free, no account | Server-checked password; text, file list and chat withheld; uploads refused (tested: 403); re-lock 5 min–7 days from the list or custom up to 30 days; access per tab; recovery code; only the setting device or the recovery code can change it; 10 tries per 5 minutes; scrypt hash | States it is **not** end-to-end encryption, and that a single file's share link stays public when the note is locked |
| `/pastebin-alternative` | A Pastebin alternative for sharing code snippets | New snippet dialog (19 language choices), syntax-highlighted share page, link, QR code, share menu; Mono switch for code edited together | States it is not a code editor/IDE and doesn't run code; snippets don't expire; snippet links are public |
| `/share-documents-online` | Share documents online with one link, no account | The note as a live document; PDFs preview; Office/OpenDocument files stored as uploaded and downloaded; 100 MB / 500 MB / 300 files | No Word or Google Docs compatibility, import, export, or online editing of Office files |
| `/wetransfer-alternative` | A WeTransfer alternative for small files and notes | When ShareAnything fits (≤100 MB per file, ≤500 MB per note); when to use WeTransfer or another large-file service instead; no emails sent on your behalf; files don't expire | Nothing specific about WeTransfer's limits or plans (they change); says it isn't affiliated |

Why the WeTransfer page exists: people searching for a WeTransfer alternative often have small files and no wish to
sign up. The page's main message is the honest boundary (100 MB per file), and it sends large transfers elsewhere.

## Screenshots used

| File | Shows | Used on |
|---|---|---|
| `shared-note-editor.webp` | A note with two people in it | How it works, Share documents |
| `live-collaboration-two-windows.webp` | The same note in two browser windows | Online notepad, notepad.pw alternative |
| `note-chat-panel.webp` | Chat tab | Online notepad |
| `note-files-tab.webp` | Files tab with snippet, PDF, photo | Send files, WeTransfer alternative |
| `file-share-qr-code.webp` | Share dialog of a PDF with QR code | Send files, Share documents |
| `code-snippet-share-dialog.webp` | Share dialog of a Python snippet | Pastebin alternative |
| `password-protect-relock-options.webp` | Protect dialog with the re-lock menu | Password-protected notepad |
| `password-locked-note.webp` | Lock screen for a visitor | Password-protected notepad |
| `mobile-shared-note.webp` | The note on a 390 px phone screen | Phone and PC, Online clipboard |

All were captured with an automated browser from a production build running locally, using made-up content
("Weekend trip to the hills", chat names Asha and Sam). No personal data. The share dialogs show
`http://shareanything.top/...` because the local capture ran over HTTP; the live site serves the same links over HTTPS.
The first screenshot on five pages (password, send files, clipboard, Pastebin, documents) loads eagerly because on a phone it can appear in the first screen; the rest load lazily.
