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
- Each note lives at its own address, like ${absoluteUrl("/team-plans")}. Anyone with the address can open and edit it, unless it has a password.
- Real-time co-editing: several people can type in the same note at once and all keep their changes.
- Every note has a chat and a files section. Files up to 100 MB each, 500 MB and 300 files per note.
- Optional password per note, checked on the server, with automatic re-locking after 5 minutes to 30 days.
- Works in any modern browser on phones and computers; can be installed to the home screen for notifications.
- Notes and files are private by link and are not indexed by search engines.
- Contact: shareanything.top@gmail.com

## Pages

${pages}

## Questions and answers

${faqs}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
