import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/share-documents-online",
  title: "Share documents online with one link, no account",
  description:
    "Write a document together in a live note and attach PDFs, Word, Excel or PowerPoint files up to 100 MB each. One link shares it all. Free, no sign-up.",
});

/*
 * Previews (src/components/media/file-preview.tsx): image, video, audio, PDF, code and text. Office and OpenDocument
 * files have no preview: they download. Don't claim Word or Google Docs compatibility, import or export.
 */
export default function ShareDocumentsOnlinePage() {
  return (
    <SitePage path="/share-documents-online" title="Share documents online">
      <Article
        title="Share documents online from one link"
        lead="A ShareAnything note holds two kinds of document: the text you write together in the note, and the files you attach to it. Send the note’s link and people get both."
      >
        <h2>A document you write together</h2>
        <p>
          The note itself is a document with headings, lists, colours, highlights, images and YouTube videos. Everyone with
          the link edits it live, and people typing at the same moment all keep their words.
        </p>
        <Screenshot name="editor" eager caption="A note used as a shared document, with two people in it." />

        <h2>Documents you upload</h2>
        <ul>
          <li>PDFs open right in the browser.</li>
          <li>Text files open in the browser, and code files open with syntax highlighting.</li>
          <li>
            Word, Excel, PowerPoint and OpenDocument files are kept exactly as uploaded. They don’t preview or edit in the
            browser: people download them and open them in their own app.
          </li>
          <li>Up to 100 MB per file, and 500 MB and 300 files per note.</li>
        </ul>
        <Screenshot
          name="fileShare"
          caption="Sharing one PDF: its own link, a QR code to open it on a phone, and a download button."
        />

        <h2>Share one document or all of them</h2>
        <p>
          The note’s link shares everything in it. To send a single file, open it and choose Share for a link and QR code to
          just that file. That file link works for anyone who has it, even if the note is locked.
        </p>
        <p>
          To keep the note’s text, file list and chat to invited people, add a password. See the{" "}
          <Link href="/password-protected-notepad">password-protected notepad</Link>.
        </p>

        <PageQuestions
          items={[
            {
              question: "Can people edit a Word or Excel file online?",
              answer:
                "No. Office files are stored and downloaded as they are. Only the note’s own text is edited live in the browser.",
            },
            {
              question: "What’s the largest document I can upload?",
              answer: "100 MB per file. One note can hold up to 500 MB across up to 300 files.",
            },
            {
              question: "Do documents get deleted after a while?",
              answer: "No. Files stay until someone deletes them in the note.",
            },
            {
              question: "Do the people I share with need an account?",
              answer: "No. Anyone with the link can open the note and its files, unless the note has a password.",
            },
          ]}
        />
        <p>
          More on file limits in <Link href="/send-files-without-signup">sending files without signing up</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
