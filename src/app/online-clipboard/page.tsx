import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/online-clipboard",
  title: "Online clipboard between your devices",
  description:
    "Use a ShareAnything note as an online clipboard. Paste text or a link on one device and it shows up on every other device that has the note open. Free, no sign-up.",
});

/*
 * Don't claim clipboard integration: the note never reads or writes the device clipboard. People copy and paste as usual.
 */
export default function OnlineClipboardPage() {
  return (
    <SitePage path="/online-clipboard" title="Online clipboard">
      <Article
        title="An online clipboard that’s just a note"
        lead="Keep one note open on your devices and use it as a shared clipboard. Paste on one, and the text is there on the other a moment later, ready to copy."
      >
        <h2>How to use a note as a clipboard</h2>
        <ol className="steps">
          <li>
            <p>Pick a name you’ll remember, such as sam-clipboard, and open shareanything.top/sam-clipboard.</p>
          </li>
          <li>
            <p>Open the same address on your other device, or send the link to the person you’re working with.</p>
          </li>
          <li>
            <p>Paste into the note on one device. Copy it from the note on the other.</p>
          </li>
        </ol>
        <p>
          It works with your device’s normal copy and paste. ShareAnything doesn’t read or change your clipboard on its
          own: nothing leaves your device until you paste it into the note.
        </p>

        <h2>What you can put in it</h2>
        <ul>
          <li>Links, addresses, phone numbers and short messages</li>
          <li>Code and config, with the Mono switch for a monospace font</li>
          <li>Screenshots, photos and documents, in the note’s Files tab, up to 100 MB each</li>
        </ul>
        <Screenshot
          name="mobile" eager
          caption="The same note on a phone. What you paste here appears in the note on your computer."
        />

        <h2>Keep it private</h2>
        <p>
          A note without a password opens for anyone who has the link or guesses the name. For a clipboard, use a long,
          unusual name, or <Link href="/password-protected-notepad">lock the note with a password</Link>. Notes don’t expire,
          so delete what you pasted once you’ve used it.
        </p>
        <p>
          Moving things between a phone and a computer? There’s a step-by-step guide for{" "}
          <Link href="/share-text-between-phone-and-pc">sharing text between a phone and a PC</Link>, and one for{" "}
          <Link href="/send-files-without-signup">sending files without an account</Link>.
        </p>

        <PageQuestions
          items={[
            {
              question: "Does it read my phone’s or computer’s clipboard?",
              answer:
                "No. The note is an ordinary web page. You copy something on your device, paste it into the note, and copy it again on the other device.",
            },
            {
              question: "Can more than two devices share the same clipboard note?",
              answer:
                "Yes. Every device or person with the note open sees the same text, and anyone can paste into it.",
            },
            {
              question: "How long does pasted text stay there?",
              answer:
                "Until someone deletes it. Notes and files don’t expire on their own, so clear out anything private when you’re done.",
            },
            {
              question: "Do I need to install anything?",
              answer:
                "No. It runs in the browser. If you use it every day, add the note to your phone’s home screen so it opens like an app.",
            },
          ]}
        />
      </Article>
    </SitePage>
  );
}
