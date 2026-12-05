import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/site/json-ld";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { absoluteUrl, pageMetadata } from "@/lib/site";

const TITLE = "How it works: share a note in one minute";
const DESCRIPTION =
  "Make a note at its own link, share it, write together live, add files and lock it with a password. A step-by-step guide to ShareAnything.";

export const metadata: Metadata = pageMetadata({ path: "/how-it-works", title: TITLE, description: DESCRIPTION });

const STEPS = [
  {
    name: "Make a note",
    text: "Go to shareanything.top and type a name, such as book-club, or press Start a note for a random one. The note opens at shareanything.top/book-club.",
  },
  {
    name: "Write",
    text: "Type straight away. The note saves itself a moment after each change, so there’s no save button and nothing to lose if you close the tab.",
  },
  {
    name: "Share the link",
    text: "Use Share in the note to copy its link, or just tell people the name. Anyone who opens it lands in the same note.",
  },
  {
    name: "Work on it together",
    text: "Everyone sees changes as they’re typed. Open the Chat tab to talk, and see who else is there.",
  },
  {
    name: "Add files",
    text: "Open the Files tab and drop files in, up to 100 MB each. Each file gets a preview and its own link with a QR code.",
  },
  {
    name: "Lock it if it’s private",
    text: "Choose Protect and set a password. Pick how long people stay unlocked before they need it again.",
  },
];

export default function HowItWorksPage() {
  return (
    <SitePage path="/how-it-works" title="How it works">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: "How to share a note with ShareAnything",
          description: DESCRIPTION,
          totalTime: "PT1M",
          estimatedCost: { "@type": "MonetaryAmount", currency: "USD", value: "0" },
          step: STEPS.map((step, index) => ({
            "@type": "HowToStep",
            position: index + 1,
            name: step.name,
            text: step.text,
            url: `${absoluteUrl("/how-it-works")}#step-${index + 1}`,
          })),
        }}
      />
      <Article
        title="How it works"
        lead="Every note has its own address. Whoever opens that address is in the note with you, editing the same page at the same time. That’s the whole idea; the rest is detail."
      >
        <ol className="steps">
          {STEPS.map((step, index) => (
            <li key={step.name} id={`step-${index + 1}`}>
              <h2>{step.name}</h2>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>

        <Screenshot name="editor" caption="A note in use: its address and Live status at the top, the text below." />

        <h2>What happens to the note</h2>
        <p>
          Notes are kept on the ShareAnything server, so they’re there when you come back, on any device. Nobody needs an
          account: the link is the key. That’s why a short or obvious name is easy to guess, so use a long name or a
          password for anything private.
        </p>

        <h2>Using it on a phone</h2>
        <p>
          ShareAnything works in your phone’s browser. Add it to your home screen and it opens like an app, remembers your
          recent notes, and can tell you when someone sends a message or a file. See{" "}
          <Link href="/share-text-between-phone-and-pc">sharing text between a phone and a PC</Link>.
        </p>

        <h2>Guides for common jobs</h2>
        <ul>
          <li>
            <Link href="/password-protected-notepad">Lock a note with a password</Link> and choose when it locks again
          </li>
          <li>
            <Link href="/pastebin-alternative">Share a code snippet</Link> with syntax highlighting
          </li>
          <li>
            <Link href="/share-documents-online">Share documents</Link>: a live note plus PDFs and Office files
          </li>
          <li>
            <Link href="/online-clipboard">Use a note as an online clipboard</Link> between devices
          </li>
        </ul>

        <h2>Limits</h2>
        <ul>
          <li>Files: up to 100 MB each, 500 MB and 300 files per note.</li>
          <li>Text: about 4 MB per note.</li>
          <li>Wrong passwords: 10 tries every 5 minutes, then a short wait.</li>
        </ul>
        <p>
          More in the <Link href="/faq">questions and answers</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
