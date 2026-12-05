import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/send-files-without-signup",
  title: "Send files without signing up, up to 100 MB",
  description:
    "Share photos, videos, PDFs and any other file with a link and a QR code. Up to 100 MB per file, free, no account. Previews for images, video, audio, PDF and code.",
});

export default function SendFilesPage() {
  return (
    <SitePage path="/send-files-without-signup" title="Send files without signing up">
      <Article
        title="Send files without signing up"
        lead="Upload a file to a note and you get a link to send and a QR code to show. The person you send it to doesn’t need an account either."
      >
        <h2>How to send a file</h2>
        <ol className="steps">
          <li>
            <p>Start a note, then open its Files tab.</p>
          </li>
          <li>
            <p>Drag files in, paste them, or tap to choose several at once.</p>
          </li>
          <li>
            <p>Send the note’s link to share all its files, or open one file and use Share for a link and QR code to just that file.</p>
          </li>
        </ol>

        <Screenshot name="files" eager caption="A note’s Files tab: drop files in, or create a code snippet." />

        <h2>Limits</h2>
        <ul>
          <li>Up to 100 MB per file</li>
          <li>Up to 500 MB and 300 files in one note</li>
          <li>Any file type</li>
        </ul>

        <h2>Previews</h2>
        <p>
          Images, videos, audio, PDFs and code open right in the browser, with syntax highlighting for code. Other files
          download. You can search, filter, rename and delete files, and drop images and videos into the note’s text.
        </p>
        <Screenshot
          name="fileShare"
          caption="Each file’s share page has a link, a QR code to scan with a phone, and a download button."
        />

        <h2>Who can open a file</h2>
        <p>
          Everyone who can open the note can see its files. In a note with a password, the file list stays hidden until
          the password is entered. A single file’s own share link works for whoever has it, until the file is deleted, so
          only send that link to people who should have the file.
        </p>
        <p>
          Web pages and other files that could run code are shown as plain text or offered as downloads, so an upload can’t
          run scripts on the site.
        </p>

        <PageQuestions
          items={[
            {
              question: "Does the person I send a file to need an account?",
              answer: "No. They open the link or scan the QR code, then preview or download the file.",
            },
            {
              question: "How long do files stay available?",
              answer: "Until someone deletes them from the note. Files don’t expire on their own.",
            },
            {
              question: "What if my file is bigger than 100 MB?",
              answer: (
                <>
                  ShareAnything can’t take it. Use a service made for large transfers; see{" "}
                  <Link href="/wetransfer-alternative">when a large-file service is the better choice</Link>.
                </>
              ),
            },
          ]}
        />
        <p>
          Sharing PDFs and Office files? See <Link href="/share-documents-online">sharing documents online</Link>. Moving
          something between your own devices? See <Link href="/share-text-between-phone-and-pc">sharing between a phone and a PC</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
