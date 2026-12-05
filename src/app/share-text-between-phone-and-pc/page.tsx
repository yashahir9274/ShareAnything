import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/site/json-ld";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { absoluteUrl, pageMetadata } from "@/lib/site";

const DESCRIPTION =
  "Send text, links and photos from your phone to your computer, or back, in seconds. Open the same ShareAnything note on both devices. Free, no app, no account.";

export const metadata: Metadata = pageMetadata({
  path: "/share-text-between-phone-and-pc",
  title: "Share text between your phone and PC, no app needed",
  description: DESCRIPTION,
});

const STEPS = [
  "On your computer, go to shareanything.top and type a name you’ll remember, like sam-clipboard. Press Enter.",
  "On your phone, open shareanything.top/sam-clipboard in the browser. Short names are quick to type on a phone keyboard.",
  "Paste or type on either device. The text shows up on the other one straight away.",
  "For photos or documents, use the Files tab on your phone, then download them on the computer.",
];

export default function PhoneToPcPage() {
  return (
    <SitePage path="/share-text-between-phone-and-pc" title="Share text between phone and PC">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: "How to share text between a phone and a computer",
          description: DESCRIPTION,
          totalTime: "PT1M",
          step: STEPS.map((text, index) => ({
            "@type": "HowToStep",
            position: index + 1,
            text,
            url: `${absoluteUrl("/share-text-between-phone-and-pc")}#step-${index + 1}`,
          })),
        }}
      />
      <Article
        title="Share text between your phone and your computer"
        lead="The quickest way to get a link, an address or a paragraph from your phone onto your laptop: open the same note on both. No cable, no email to yourself, no app."
      >
        <h2>How to do it</h2>
        <ol className="steps">
          {STEPS.map((text, index) => (
            <li key={text} id={`step-${index + 1}`}>
              <p>{text}</p>
            </li>
          ))}
        </ol>

        <Screenshot
          name="mobile"
          caption="The note on a phone. Anything pasted here shows up in the same note on the computer."
        />

        <h2>Step by step for your devices</h2>
        <p>
          It’s the same note in a web browser on both ends, so the steps barely change. Use whichever browser you already
          have.
        </p>

        <h3>From an Android phone to a Windows PC</h3>
        <p>
          On the PC, open your note in Edge, Chrome or Firefox. On the phone, open the same address in Chrome. Long-press to
          paste into the note on the phone, then select and copy it on the PC with Ctrl+C.
        </p>

        <h3>From an iPhone to a Windows PC</h3>
        <p>
          Open the note in Safari on the iPhone and in any browser on the PC. Paste on the iPhone, copy on the PC. For
          photos, add them in the note’s Files tab on the iPhone and download them on the PC.
        </p>

        <h3>From an Android phone to a Mac</h3>
        <p>
          Open the note in Chrome on the phone and in Safari or Chrome on the Mac. Paste on the phone, then copy on the Mac
          with Command+C.
        </p>

        <h3>From an iPhone to a Mac</h3>
        <p>
          Open the note in Safari on both. It also works the other way: paste on the Mac and copy on the iPhone, which is
          handy when the devices aren’t signed in to the same Apple account.
        </p>

        <h2>Make it a habit</h2>
        <p>
          Add the note to your phone’s home screen. It opens like an app and remembers your recent notes, so your
          clipboard note is always one tap away. Turn on notifications to hear when something new lands in it.
        </p>

        <h2>Keep it to yourself</h2>
        <p>
          Anyone who knows the name can open a note without a password. Choose a long, unusual name, or{" "}
          <Link href="/password-protected-notepad">set a password</Link> with Protect, before pasting anything private.
        </p>

        <PageQuestions
          items={[
            {
              question: "Do I need an app on the phone or the computer?",
              answer: "No. Both use the web browser. Adding the note to your home screen is optional.",
            },
            {
              question: "Can I send photos and files the same way?",
              answer:
                "Yes. Add them in the note’s Files tab, up to 100 MB each, and download them on the other device. Each file also has its own QR code.",
            },
            {
              question: "Does it copy automatically from my phone’s clipboard?",
              answer:
                "No. You paste into the note yourself. ShareAnything never reads your clipboard, so only what you paste is shared.",
            },
            {
              question: "Does the text stay in the note afterwards?",
              answer: "Yes, until you delete it. Notes don’t expire, so clear out anything private when you’re done.",
            },
          ]}
        />
        <p>
          Using it as a running clipboard? See the <Link href="/online-clipboard">online clipboard</Link> guide, or{" "}
          <Link href="/send-files-without-signup">sending files without an account</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
