import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/site/json-ld";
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

        <h2>Make it a habit</h2>
        <p>
          Add the note to your phone’s home screen. It opens like an app and remembers your recent notes, so your
          clipboard note is always one tap away. Turn on notifications to hear when something new lands in it.
        </p>

        <h2>Works across everything</h2>
        <p>
          It’s a web page, so it works between an iPhone and a Windows PC, an Android phone and a Mac, a work laptop and a
          home tablet, or any mix of them. Nothing to pair, nothing to sign in to.
        </p>

        <h2>Keep it to yourself</h2>
        <p>
          Anyone who knows the name can open a note without a password. Choose a long, unusual name, or set a password with
          Protect, before pasting anything private. More in the <Link href="/faq">questions and answers</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
