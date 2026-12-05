import type { Metadata } from "next";
import Link from "next/link";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/notepad-pw-alternative",
  title: "A notepad.pw alternative with live editing, chat and files",
  description:
    "Like notepad.pw, ShareAnything is a free online notepad at its own link with an optional password. It adds real-time co-editing, chat, files up to 100 MB and an installable app.",
});

/*
 * Only say about notepad.pw what's in the project README ("What notepad.pw does"). Don't claim it lacks a feature:
 * describe what ShareAnything does and let readers compare.
 */
const SHARED = [
  "Opens in the browser, nothing to install",
  "No account needed",
  "Saves as you type",
  "Every note has its own shareable link",
  "Optional password",
];

const SHAREANYTHING = [
  { name: "Real-time co-editing", text: "Several people type in the same note at once and all keep their changes." },
  { name: "Chat in every note", text: "Messages saved with the note, who’s online, who’s typing, unread counts." },
  { name: "Files in every note", text: "Up to 100 MB per file with previews, each with its own link and QR code." },
  { name: "Password that re-locks", text: "Choose how long people stay unlocked, from 5 minutes to 30 days, enforced on the server." },
  { name: "Rich text", text: "Fonts, sizes, colours, highlights, alignment, images and YouTube videos." },
  { name: "Installable app", text: "Add to the home screen for recent notes and notifications about new messages and files." },
];

export default function NotepadPwAlternativePage() {
  return (
    <SitePage path="/notepad-pw-alternative" title="notepad.pw alternative">
      <Article
        title="A notepad.pw alternative"
        lead="If you like notepad.pw’s idea of a notepad at a link, ShareAnything works the same way and adds live co-editing, chat and files to every note."
      >
        <h2>What they have in common</h2>
        <ul>
          {SHARED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2>What ShareAnything adds to each note</h2>
        <dl className="pairs">
          {SHAREANYTHING.map((item) => (
            <div key={item.name}>
              <dt>{item.name}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>

        <h2>Which one to use</h2>
        <p>
          For a quick note that only you edit, either does the job. If several people write in the same note, talk about
          it, or swap files, ShareAnything keeps all of that in one place at one link. Features change over time, so check
          notepad.pw for what it offers today.
        </p>
        <p>
          ShareAnything isn’t connected to notepad.pw. Try it with a note of your own, or read{" "}
          <Link href="/how-it-works">how it works</Link>.
        </p>
      </Article>
    </SitePage>
  );
}
