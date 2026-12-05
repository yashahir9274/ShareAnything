import type { Metadata } from "next";
import Link from "next/link";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/online-notepad",
  title: "Shared online notepad: write together in real time",
  description:
    "A free collaborative notepad in your browser. Share one link and everyone edits the same note live, with chat, files and an optional password. No account.",
});

export default function OnlineNotepadPage() {
  return (
    <SitePage path="/online-notepad" title="Shared online notepad">
      <Article
        title="A shared online notepad for writing together"
        lead="Open a note, send the link, and everyone writes on the same page at once. No accounts to create, no invites to accept, no app to install."
      >
        <h2>Good for</h2>
        <ul>
          <li>Meeting notes that everyone fills in during the call</li>
          <li>Packing lists, shopping lists and to-dos for a trip or a house</li>
          <li>A first draft two people work on side by side</li>
          <li>Class notes, reading lists and study groups</li>
          <li>Snippets of code or config passed around a team</li>
        </ul>

        <h2>Everyone keeps their words</h2>
        <p>
          When two people type at the same moment, both changes are kept, even in the same paragraph. You see the others’
          edits as they happen, and the chat beside the note shows who’s online and who’s typing.
        </p>

        <h2>Plain or formatted</h2>
        <p>
          Write plain text, or use headings, lists, bold and italic, colours, highlights, text alignment, images and YouTube
          videos. Switch on monospace for code and logs. A word and character count sits at the bottom.
        </p>

        <h2>Private when it needs to be</h2>
        <p>
          A note with no password can be opened by anyone with its link. To keep one private, choose Protect and set a
          password; the server won’t send the note to anyone who hasn’t entered it. You can make it lock again after a set
          time, from 5 minutes to 30 days.
        </p>

        <h2>Questions</h2>
        <p>
          See <Link href="/how-it-works">how it works</Link> and the <Link href="/faq">questions and answers</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
