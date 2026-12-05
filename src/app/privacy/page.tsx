import type { Metadata } from "next";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy",
  description: "What ShareAnything stores, who can see a note, which outside services are involved, and what stays on your device.",
});

/*
 * Written from what the code does (server/*, src/lib/*). Update it when that changes.
 * Placeholders in [brackets] must be filled in by the site owner.
 */
export default function PrivacyPage() {
  return (
    <SitePage path="/privacy" title="Privacy">
      <Article
        title="Privacy"
        lead="ShareAnything has no accounts, so it knows very little about you. This page explains what it does store, why, and who can see it."
        updated="5 December 2026"
      >
        <h2>Who can see a note</h2>
        <p>
          Anyone with a note’s link can open it, unless it has a password. With a password, the server sends the note’s
          text, files and chat only to people who have entered it. Notes are never listed publicly and are kept out of
          search engines. A single file’s own share link works for anyone who has it, until the file is deleted.
        </p>

        <h2>What the server stores</h2>
        <ul>
          <li>The note’s text, title and settings.</li>
          <li>Files you upload to a note, with their names and sizes.</li>
          <li>Chat messages in a note (the most recent 1,000), with the display name and colour of whoever sent them.</li>
          <li>A note’s password, stored only as a scrambled hash that can’t be turned back into the password.</li>
          <li>If you turn on notifications: the address your browser gives for sending them.</li>
        </ul>
        <p>
          Your IP address is used to limit how often someone can try passwords and similar actions, so nobody can guess
          their way in.
        </p>

        <h2>What stays on your device</h2>
        <p>
          Your display name and colour, your recent notes, your theme and your notification choices are saved in your
          browser. They’re not tied to an account. Clearing your browser’s site data removes them.
        </p>

        <h2>Cookies and tracking</h2>
        <p>
          ShareAnything itself doesn’t set cookies for visitors and doesn’t run analytics or advertising scripts. Cloudflare,
          which carries the site’s traffic, may set cookies it needs for security.
        </p>

        <h2>Outside services</h2>
        <ul>
          <li>
            <strong>Cloudflare</strong> delivers the site and protects it from attacks, so your requests pass through its
            network.
          </li>
          <li>
            <strong>GIPHY</strong> supplies GIFs in the chat. When you search for a GIF, the search words go to GIPHY through
            the ShareAnything server.
          </li>
          <li>
            <strong>Your browser’s push service</strong> (from Apple, Google or Mozilla) delivers notifications if you turn
            them on. Notifications say who did what, never the text of a message.
          </li>
        </ul>

        <h2>Deleting things</h2>
        <p>
          You can delete files in a note and clear its text yourself. Chat messages can be hidden on your own device. To
          have a whole note, or its messages, removed from the server, contact us with its link.
        </p>

        <h2>Contact</h2>
        <p>
          Questions or removal requests: <mark>[contact email to be added by the site owner]</mark>.
        </p>
      </Article>
    </SitePage>
  );
}
