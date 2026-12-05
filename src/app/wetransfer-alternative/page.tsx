import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/wetransfer-alternative",
  title: "A WeTransfer alternative for small files and notes",
  description:
    "Send files up to 100 MB with a link and a QR code, no account, with a note and chat beside them. For bigger transfers, a service like WeTransfer is better.",
});

/*
 * Say nothing specific about WeTransfer's limits or features: they change. Describe ShareAnything and be plain about
 * when it's the wrong tool (anything over 100 MB per file or 500 MB per note).
 */
export default function WeTransferAlternativePage() {
  return (
    <SitePage path="/wetransfer-alternative" title="WeTransfer alternative for small files">
      <Article
        title="A WeTransfer alternative for small files"
        lead="ShareAnything is made for small files and the notes that go with them, not for large transfers. If your files are under 100 MB each, it’s a quick way to send them with no account."
      >
        <h2>When ShareAnything is a good fit</h2>
        <ul>
          <li>Photos, PDFs, short videos and documents of up to 100 MB each</li>
          <li>Files that need a note or a conversation next to them</li>
          <li>Moving something to your own phone with a QR code</li>
          <li>A folder of files a group keeps adding to, up to 500 MB and 300 files per note</li>
        </ul>

        <h2>When to use WeTransfer or another large-file service</h2>
        <p>
          If a single file is bigger than 100 MB, or the whole set is bigger than 500 MB, ShareAnything can’t take it. Large
          video projects, raw photo shoots and big archives belong in a service built for large transfers, such as
          WeTransfer. Check its site for its current limits and plans.
        </p>

        <h2>How sending works here</h2>
        <p>
          Upload files to a note’s Files tab, then send the note’s link, or open a single file and use Share for its own
          link and QR code. There are no emails sent on your behalf: you share the link however you like.
        </p>
        <Screenshot name="files" caption="A note’s Files tab with a code snippet, a PDF and a photo." />
        <p>
          Files don’t expire, so delete them once they’ve been picked up. ShareAnything isn’t connected to WeTransfer.
        </p>

        <PageQuestions
          items={[
            {
              question: "What’s the biggest file I can send?",
              answer: "100 MB per file, and 500 MB in total across up to 300 files in one note.",
            },
            {
              question: "Does the person receiving files need an account?",
              answer: "No. They open the link, preview what can be previewed, and download.",
            },
            {
              question: "Do download links expire?",
              answer: "No. Files stay until someone deletes them from the note.",
            },
            {
              question: "Can I keep the files private?",
              answer:
                "A password on the note hides its file list. A single file’s own share link still works for whoever has it, so only send it to the right people.",
            },
          ]}
        />
        <p>
          The full details are in <Link href="/send-files-without-signup">sending files without signing up</Link> and{" "}
          <Link href="/share-documents-online">sharing documents online</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
