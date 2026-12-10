import type { Metadata } from "next";
import Link from "next/link";
import { AddressBar, RecentNotesStrip } from "@/components/site/address-bar";
import { FaqList } from "@/components/site/faq-list";
import { JsonLd } from "@/components/site/json-ld";
import { SitePage, StartNoteLink } from "@/components/site/site-chrome";
import { FAQS } from "@/lib/faq";
import {
  ORGANIZATION_ID,
  SITE_NAME,
  SITE_SUMMARY,
  SITE_URL,
  absoluteUrl,
  organizationJsonLd,
  pageMetadata,
} from "@/lib/site";

/**
 * Home page: what ShareAnything is, readable by people, search engines and AI assistants.
 * The installed app opens the start screen instead (/?app=1, see server/new-note-http.ts).
 */

const TITLE = "ShareAnything: free online notepad you can share, no sign-up";
const DESCRIPTION =
  "Write a note, share the link, and edit together live. Add files up to 100 MB, chat beside the note, and lock it with a password. Free, no account.";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/", title: TITLE, description: DESCRIPTION }),
  title: { absolute: TITLE },
};

const FEATURES = [
  {
    name: "Write together, live",
    text: "Everyone with the link sees each change as it’s typed. Two people writing at once both keep their words.",
  },
  {
    name: "Files up to 100 MB",
    text: "Drop in photos, videos, PDFs or code. Each file gets a preview and its own share page with a QR code.",
  },
  {
    name: "Chat beside the note",
    text: "Talk about the note without leaving it. See who’s online and who’s typing.",
  },
  {
    name: "Password lock",
    text: "Lock a note so only people with the password can open it, and have it lock again after a time you choose.",
  },
  {
    name: "Formatting when you want it",
    text: "Headings, lists, colours, highlights, images and YouTube videos. Or keep it plain text.",
  },
  {
    name: "On every device",
    text: "Works in any browser. Add it to your phone’s home screen to get notified about new messages and files.",
  },
];

const STEPS = [
  {
    name: "Pick a name",
    text: "Type any name above, like trip-plans, or take a random one.",
  },
  {
    name: "Write or drop files",
    text: "The note saves itself as you type. There’s no save button.",
  },
  {
    name: "Send the link",
    text: "Whoever opens shareanything.top/trip-plans is in the same note, right away.",
  },
];

const USES = [
  {
    href: "/share-text-between-phone-and-pc",
    name: "Move text from your phone to your computer",
    text: "Open the same note on both. Whatever you paste on one appears on the other.",
  },
  {
    href: "/send-files-without-signup",
    name: "Send a file without an account",
    text: "Upload it, then send the link or show the QR code.",
  },
  {
    href: "/online-notepad",
    name: "Plan something together",
    text: "Packing lists, meeting notes, a shared draft: everyone edits the same page.",
  },
  {
    href: "/password-protected-notepad",
    name: "Keep a note behind a password",
    text: "Only people with the password can open it, and it can lock again after a time you choose.",
  },
  {
    href: "/pastebin-alternative",
    name: "Share a code snippet",
    text: "Paste code, pick the language, and send a highlighted page with a link and QR code.",
  },
];

export default function HomePage() {
  const host = SITE_URL.replace(/^https?:\/\//, "");
  return (
    <SitePage path="/">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            organizationJsonLd(),
            {
              "@type": "WebSite",
              "@id": `${absoluteUrl("/")}#website`,
              name: SITE_NAME,
              url: absoluteUrl("/"),
              description: SITE_SUMMARY,
              inLanguage: "en",
              publisher: { "@id": ORGANIZATION_ID },
            },
            {
              "@type": "WebApplication",
              "@id": `${absoluteUrl("/")}#app`,
              name: SITE_NAME,
              url: absoluteUrl("/"),
              description: SITE_SUMMARY,
              applicationCategory: "ProductivityApplication",
              operatingSystem: "Any (runs in a web browser)",
              browserRequirements: "A modern web browser with JavaScript",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              featureList: FEATURES.map((feature) => feature.name),
              image: absoluteUrl("/opengraph-image.png"),
              publisher: { "@id": ORGANIZATION_ID },
              isPartOf: { "@id": `${absoluteUrl("/")}#website` },
            },
          ],
        }}
      />

      <section className="mx-auto w-full max-w-6xl px-5 pt-14 sm:px-8 sm:pt-24">
        <h1 className="max-w-[16ch] font-display text-[clamp(2.6rem,7.5vw,5.4rem)] leading-[0.98] tracking-tight text-ink">
          {/* The eyebrow is part of the H1 so the heading says what the product is, in the words people search. */}
          <span className="mb-4 block font-sans text-base font-semibold tracking-normal text-accent-text sm:text-lg">
            Free online notepad and file sharing<span className="sr-only">: </span>
          </span>
          A notepad that lives at a link.
        </h1>
        <p className="mt-6 max-w-[58ch] text-[1.15rem] leading-8 text-ink-muted">
          ShareAnything is a free online notepad and file sharing tool with no
          sign-up. Write something or drop in a file, send the link, and anyone
          who opens it can edit with you live, chat, and add files.
        </p>
        <div className="mt-10 max-w-4xl">
          <AddressBar host={host} />
          <RecentNotesStrip />
        </div>
      </section>

      <section
        aria-labelledby="features-title"
        className="mx-auto mt-24 w-full max-w-6xl px-5 sm:mt-32 sm:px-8"
      >
        <h2
          id="features-title"
          className="font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight text-ink"
        >
          What a note can do
        </h2>
        <dl className="mt-8 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.name} className="border-t border-line py-6">
              <dt className="text-[1.05rem] font-semibold text-ink">
                {feature.name}
              </dt>
              <dd className="mt-2 leading-7 text-ink-muted">{feature.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="steps-title"
        className="mx-auto mt-20 w-full max-w-6xl px-5 sm:px-8"
      >
        <div className="paper-grain rounded-[32px] border border-line bg-paper-elevated px-6 py-10 sm:px-12 sm:py-14">
          <h2
            id="steps-title"
            className="font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight text-ink"
          >
            Three steps, no sign-up
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.name}>
                <span
                  className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft font-display text-lg text-accent-text"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-[1.05rem] font-semibold text-ink">
                  {step.name}
                </h3>
                <p className="mt-1.5 leading-7 text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10">
            <Link
              href="/how-it-works"
              className="font-medium text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              More on how it works
            </Link>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="uses-title"
        className="mx-auto mt-24 w-full max-w-6xl px-5 sm:px-8"
      >
        <h2
          id="uses-title"
          className="font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight text-ink"
        >
          What people use it for
        </h2>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {USES.map((use) => (
            <li key={use.href}>
              <Link
                href={use.href}
                className="group grid gap-1 py-6 sm:grid-cols-[minmax(0,22rem)_1fr] sm:gap-10"
              >
                <span className="text-[1.1rem] font-semibold text-ink transition group-hover:text-accent">
                  {use.name}
                </span>
                <span className="leading-7 text-ink-muted">{use.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="faq-title"
        className="mx-auto mt-24 w-full max-w-6xl px-5 sm:px-8"
      >
        <div className="max-w-3xl">
          <h2
            id="faq-title"
            className="font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight text-ink"
          >
            Questions
          </h2>
          <div className="mt-6">
            <FaqList items={FAQS.slice(1, 6)} />
          </div>
          <p className="mt-6">
            <Link
              href="/faq"
              className="font-medium text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              All questions and answers
            </Link>
          </p>
        </div>
      </section>

      <section className="mx-auto mt-24 w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start gap-6 rounded-[32px] bg-strong px-6 py-10 text-on-strong sm:flex-row sm:items-center sm:px-12">
          <p className="mr-auto max-w-[24ch] font-display text-[clamp(1.6rem,3.2vw,2.3rem)] leading-tight">
            Your next note is one click away.
          </p>
          <StartNoteLink className="h-12 px-6 text-base" />
        </div>
      </section>
    </SitePage>
  );
}
