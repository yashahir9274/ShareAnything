import type { Metadata } from "next";
import Link from "next/link";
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

        <p>
          Need to move something between your own devices? See{" "}
          <Link href="/share-text-between-phone-and-pc">sharing between a phone and a PC</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
