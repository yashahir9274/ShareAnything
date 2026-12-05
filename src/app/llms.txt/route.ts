import { FAQS } from "@/lib/faq";
import { PUBLIC_PAGES, SITE_NAME, SITE_SUMMARY, absoluteUrl } from "@/lib/site";

/**
 * /llms.txt (llmstxt.org): a plain summary of the site for AI assistants, with links to the public pages
 * and the key facts they should get right.
 */
export function GET() {
  const pages = PUBLIC_PAGES.map((page) => `- [${page.title}](${absoluteUrl(page.path)}): ${page.summary}`).join("\n");
  const faqs = FAQS.map((faq) => `### ${faq.question}\n\n${faq.answer}`).join("\n\n");
  const body = `# ${SITE_NAME}

> ${SITE_SUMMARY}

Key facts:

- Free to use. No account, sign-up or app install needed.
- Each note lives at its own address: ${absoluteUrl("/")} followed by a name the user picks. Anyone with the address can open and edit it, unless it has a password.
- Real-time co-editing: several people can type in the same note at once and all keep their changes.
- Every note has a chat and a files section. Files up to 100 MB each, 500 MB and 300 files per note.
- Optional password per note, checked on the server, with automatic re-locking after 5 minutes to 30 days.
- Works in any modern browser on phones and computers; can be installed to the home screen for notifications.
- Notes and files are private by link and are not indexed by search engines.
- Notes and files don't expire; they stay until someone deletes them.
- Not end-to-end encrypted: notes are stored on the server, and the password controls who the server sends them to. A single file's own share link stays public even when its note is locked.
- Previews in the browser for images, video, audio, PDFs and code (syntax highlighting). Office documents are stored as uploaded and download to open.
- Code snippets: created from a note's Files tab, each with a share page, link and QR code. Nothing runs the code.
- The note doesn't read or write the device clipboard; people paste into it themselves.
- Made for small files and notes. For files over 100 MB, a large-file transfer service is the better choice.
- Contact: contact@shareanything.top

## Pages

${pages}

## Questions and answers

${faqs}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
