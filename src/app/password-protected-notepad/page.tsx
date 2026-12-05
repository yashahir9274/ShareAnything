import type { Metadata } from "next";
import Link from "next/link";
import { PageQuestions } from "@/components/site/page-questions";
import { Screenshot } from "@/components/site/screenshot";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/password-protected-notepad",
  title: "Password-protected notepad, free, no account",
  description:
    "Lock a shared note with a password the server checks. Text, files and chat stay hidden until it’s entered, and it can lock again after 5 minutes to 30 days.",
});

/*
 * Written from server/note-store.ts (setNotePassword, scrypt hash, recovery code) and the protect dialog.
 * Never call this encryption: notes are stored on the server without end-to-end encryption.
 */
export default function PasswordProtectedNotepadPage() {
  return (
    <SitePage path="/password-protected-notepad" title="Password-protected notepad">
      <Article
        title="A password-protected notepad you can share"
        lead="Set a password on a note and the server stops sending it to anyone who hasn’t entered it. Share the link and the password with the people who should get in."
      >
        <h2>How to lock a note</h2>
        <ol className="steps">
          <li>
            <p>Open the note and choose Protect.</p>
          </li>
          <li>
            <p>Type a password, and choose when the note should lock again.</p>
          </li>
          <li>
            <p>Save the recovery code it shows you. It’s the only way back in if the password is forgotten.</p>
          </li>
        </ol>
        <Screenshot
          name="protect" eager
          caption="The Protect dialog: a password, and how long people stay unlocked before they need it again."
        />

        <h2>What the password protects</h2>
        <p>
          The password is checked on the server, not in the browser. Until someone enters it, the server doesn’t send them
          the note’s text, its file list or its chat, and it refuses uploads and edits from them. Visitors see a lock screen
          and nothing else.
        </p>
        <Screenshot name="locked" caption="What someone without the password sees." />

        <h2>Lock again after a set time</h2>
        <p>
          Choose how long people stay unlocked: from 5 minutes up to 7 days in the list, or a custom time of up to 30 days.
          Once that time has passed, they need the password again. Access is also kept per browser tab, so closing the tab
          means entering the password next time.
        </p>

        <h2>What it doesn’t do</h2>
        <ul>
          <li>
            It isn’t end-to-end encryption. Notes are stored on the ShareAnything server, and the password controls who the
            server sends them to.
          </li>
          <li>
            A single file’s own share link still works for anyone who has it, even when the note is locked. Only send file
            links to people who should have the file.
          </li>
        </ul>
        <p>
          The password itself is stored only as a scrypt hash, which can’t be turned back into the password. Wrong guesses
          are limited to 10 every 5 minutes. More in the <Link href="/privacy">privacy page</Link>.
        </p>

        <PageQuestions
          items={[
            {
              question: "What if I forget the password?",
              answer:
                "Use “Forgot password?” on the lock screen and enter the recovery code you saved when you set it. You can then choose a new password. Without the recovery code, the note stays locked.",
            },
            {
              question: "Who can change or remove the password?",
              answer:
                "Only the device that set it, or someone with the recovery code. Other people who know the password can open the note but can’t change the lock.",
            },
            {
              question: "Is a locked note encrypted?",
              answer:
                "No, not end to end. The lock decides who the server sends the note to. For secrets such as bank details or passwords, use a tool built for them.",
            },
            {
              question: "Do people need an account to open it?",
              answer:
                "No. They need the link and the password, nothing else. See how sharing works in the online notepad guide.",
            },
          ]}
        />
        <p>
          Want to write with others in a locked note? Read about the <Link href="/online-notepad">shared online notepad</Link>{" "}
          or <Link href="/how-it-works">how it works</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
