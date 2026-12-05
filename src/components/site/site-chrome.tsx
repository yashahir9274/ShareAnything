import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { JsonLd } from "@/components/site/json-ld";
import { PUBLIC_PAGES, SITE_NAME, absoluteUrl, type PublicPath } from "@/lib/site";

/**
 * Header, footer and frame for the public pages (home, how it works, FAQ, …).
 * "Start a note" is a plain link to /new: the server makes the note, so it works without JavaScript too.
 */

export function StartNoteLink({ className = "", children = "Start a note" }: { className?: string; children?: ReactNode }) {
  return (
    // /new is answered by the Node server (server/new-note-http.ts), not a Next.js page, so it needs a full page load.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a
      href="/new"
      rel="nofollow"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {children}
    </a>
  );
}

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
      <Link href="/" className="group flex items-center gap-2.5 rounded-xl" aria-label={`${SITE_NAME} home`}>
        <LogoMark className="h-9 w-9 shrink-0 transition group-hover:-rotate-6" />
        <span className="hidden font-display text-[1.4rem] leading-none tracking-tight text-ink min-[400px]:inline">{SITE_NAME}</span>
      </Link>
      <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-[0.95rem] font-medium">
        <Link href="/how-it-works" className="hidden rounded-full px-3 py-2 text-ink-muted transition hover:text-ink sm:inline">
          How it works
        </Link>
        <Link href="/faq" className="rounded-full px-3 py-2 text-ink-muted transition hover:text-ink">
          FAQ
        </Link>
        <StartNoteLink className="ml-1 h-10 text-sm" />
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-24 w-full max-w-6xl px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-8">
      <div className="grid gap-8 border-t border-line pt-8 sm:grid-cols-[1fr_auto]">
        <div className="max-w-sm">
          <Link href="/" className="inline-flex items-center gap-2">
            <LogoMark className="h-7 w-7" />
            <span className="font-display text-lg text-ink">{SITE_NAME}</span>
          </Link>
          <p className="mt-2 text-sm leading-6 text-ink-muted">A free online notepad you can share with a link. No sign-up.</p>
        </div>
        <nav aria-label="Site" className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm sm:grid-cols-3">
          {PUBLIC_PAGES.filter((page) => page.path !== "/").map((page) => (
            <Link key={page.path} href={page.path} className="text-ink-muted transition hover:text-ink">
              {page.title}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

/** A public page: header, content, footer, plus breadcrumb structured data for pages below home. */
export function SitePage({ path, title, children }: { path: PublicPath; title?: string; children: ReactNode }) {
  return (
    <div className="atmosphere flex min-h-dvh flex-col">
      {path !== "/" && title ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: SITE_NAME, item: absoluteUrl("/") },
              { "@type": "ListItem", position: 2, name: title, item: absoluteUrl(path) },
            ],
          }}
        />
      ) : null}
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Long-form text pages (how it works, use cases, privacy, terms). */
export function Article({ title, lead, updated, children }: { title: string; lead: string; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pt-14 sm:px-8 sm:pt-20">
      <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.05] tracking-tight text-ink">{title}</h1>
      <p className="mt-5 max-w-[60ch] text-lg leading-8 text-ink-muted">{lead}</p>
      {updated ? <p className="mt-3 text-sm text-ink-muted">Last updated {updated}</p> : null}
      <div className="site-prose mt-10">{children}</div>
      <aside className="mt-14 flex flex-wrap items-center gap-4 rounded-[24px] border border-line bg-surface/70 p-6">
        <p className="mr-auto font-display text-xl text-ink">Try it: a new note takes one click.</p>
        <StartNoteLink className="h-11" />
      </aside>
    </article>
  );
}
