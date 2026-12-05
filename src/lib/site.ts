import type { Metadata } from "next";

/**
 * Public site settings. Both are read when the site is BUILT (pages are prerendered), so they are passed
 * to `docker build` as build args: compose.prod.yml / blue-green.sh for production, docker-compose.yml for staging.
 *
 *   PUBLIC_URL      the site's address, used for canonical links, the sitemap and link previews
 *   SITE_INDEXABLE  "1" only on production: lets search engines and AI assistants read the public pages
 */
export const SITE_URL = (process.env.PUBLIC_URL || "http://localhost:3000").replace(/\/+$/, "");
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "1";

export const SITE_NAME = "ShareAnything";

/** One sentence that says what ShareAnything is. Kept the same everywhere search engines and AI read it. */
export const SITE_SUMMARY =
  "ShareAnything is a free online notepad with no sign-up: pick a name, write, and share the link. People with the link can edit with you live, chat, and add files, and you can lock a note with a password.";

/** The public pages, in the order they appear in the footer, sitemap and llms.txt. */
export const PUBLIC_PAGES = [
  { path: "/", title: "Free online notepad you can share", summary: "What ShareAnything is and how to start a note." },
  { path: "/how-it-works", title: "How it works", summary: "Make a note, share its link, write together, add files, lock it." },
  { path: "/online-notepad", title: "Shared online notepad", summary: "Write together in real time from any browser, no account." },
  {
    path: "/share-text-between-phone-and-pc",
    title: "Share text between phone and PC",
    summary: "Move text, links and photos from a phone to a computer (and back) with one short link.",
  },
  { path: "/send-files-without-signup", title: "Send files without signing up", summary: "Share files up to 100 MB with a link and a QR code." },
  { path: "/faq", title: "Questions and answers", summary: "Accounts, privacy, passwords, file limits and more." },
  { path: "/notepad-pw-alternative", title: "notepad.pw alternative", summary: "How ShareAnything compares with notepad.pw." },
  { path: "/privacy", title: "Privacy", summary: "What ShareAnything stores and who can see it." },
  { path: "/terms", title: "Terms of use", summary: "The rules for using ShareAnything." },
] as const;

export type PublicPath = (typeof PUBLIC_PAGES)[number]["path"];

/** Metadata for a public page: canonical address, link previews, and indexing only on production. */
export function pageMetadata({ path, title, description }: { path: PublicPath; title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: SITE_INDEXABLE
      ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } }
      : { index: false, follow: false },
    openGraph: { type: "website", siteName: SITE_NAME, url: path, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const absoluteUrl = (path: string) => `${SITE_URL}${path === "/" ? "/" : path}`;
