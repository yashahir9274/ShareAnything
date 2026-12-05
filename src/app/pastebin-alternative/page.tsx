import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/pastebin-alternative",
  title: "A Pastebin alternative for sharing code snippets",
  description:
    "Paste a code snippet and get a link and a QR code, with syntax highlighting and no account. Free. ShareAnything shares code; it doesn’t run it.",
});

/*
 * Snippet languages: SNIPPET_LANGUAGES in src/components/media/media-manager.tsx (19). Highlighting: highlight.js,
 * by extension (src/lib/files.ts). Only the uploader can rename or delete a file (ownerId). Nothing here runs code.
 */
export default function PastebinAlternativePage() {
  return (
    <SitePage path="/pastebin-alternative" title="Pastebin alternative">
      <Article
        title="A Pastebin alternative for code snippets"
        lead="Paste some code, give it a name and a language, and you get a page with syntax highlighting, a link and a QR code. No account on either end."
      >
        <h2>How to share a snippet</h2>
        <ol className="steps">
          <li>
            <p>Start a note and open its Files tab.</p>
          </li>
          <li>
            <p>Choose New snippet, name it, pick a language and paste your code.</p>
          </li>
          <li>
            <p>Choose Save &amp; share. Copy the link, show the QR code, or send it with your phone’s share menu.</p>
          </li>
        </ol>
        <Screenshot
          name="snippetShare" eager
          caption="A Python snippet saved from the New snippet dialog, with its link and QR code."
        />

        <h2>Languages and previews</h2>
        <p>
          The snippet dialog offers 19 choices, including JavaScript, TypeScript, Python, Java, Go, Rust, C++, C#, PHP, Ruby,
          HTML, CSS, JSON, SQL, Shell, Markdown, YAML and plain text. You can also upload code files: most common source and
          config files open with syntax highlighting, and anyone with the link can download the original file.
        </p>

        <h2>Code that several people edit</h2>
        <p>
          For code you want to change together, paste it into the note itself and switch on Mono for a monospace font.
          Everyone with the link sees edits as they’re typed. It’s a shared text editor, not an IDE: there’s no running,
          compiling or autocomplete.
        </p>

        <PageQuestions
          items={[
            {
              question: "Can a snippet expire after a set time?",
              answer:
                "No. Snippets stay until you delete them. Only the person who created a snippet can rename or delete it.",
            },
            {
              question: "Can I run the code?",
              answer: "No. ShareAnything shows and shares code. It doesn’t run it, so use your own tools to test it.",
            },
            {
              question: "Can I keep a snippet private?",
              answer:
                "A snippet’s share link works for anyone who has it, even if the note has a password. Don’t paste API keys, passwords or other secrets.",
            },
            {
              question: "Do the people I send it to need an account?",
              answer: "No. They open the link, read the highlighted code and download it if they want.",
            },
          ]}
        />
        <p>
          Sharing other kinds of files? See <Link href="/send-files-without-signup">sending files without signing up</Link>,
          or compare with another notepad in <Link href="/notepad-pw-alternative">the notepad.pw alternative</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
