import type { Metadata } from "next";
import Link from "next/link";
import { Article, SitePage } from "@/components/site/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/terms",
  title: "Terms of use",
  description: "The rules for using ShareAnything: what you may share, what we may remove, and the limits of the service.",
});

/* Placeholders in [brackets] must be filled in by the site owner. Have this checked before relying on it. */
export default function TermsPage() {
  return (
    <SitePage path="/terms" title="Terms of use">
      <Article
        title="Terms of use"
        lead="ShareAnything is free to use. In return, please use it fairly and lawfully. By using the site you agree to these terms."
        updated="5 December 2026"
      >
        <h2>Your content</h2>
        <p>
          What you write and upload stays yours. You’re responsible for it, and for who you share its link with. Only
          upload things you have the right to share.
        </p>

        <h2>Not allowed</h2>
        <ul>
          <li>Anything illegal, including content that infringes someone else’s copyright.</li>
          <li>Malware, phishing pages, or anything meant to deceive or harm people.</li>
          <li>Harassment, threats, or sharing someone’s private information without their consent.</li>
          <li>Sexual content involving minors, in any form.</li>
          <li>Overloading the service or trying to get into notes you weren’t given.</li>
        </ul>
        <p>Notes, files or messages that break these rules may be removed without notice, and access may be blocked.</p>

        <h2>Keep your own copies</h2>
        <p>
          ShareAnything is provided as it is, without guarantees. The site can be unavailable at times, and limits or
          features may change. Keep a copy of anything you can’t afford to lose.
        </p>

        <h2>Privacy</h2>
        <p>
          How notes and data are handled is described in the <Link href="/privacy">privacy page</Link>.
        </p>

        <h2>Reporting a problem</h2>
        <p>
          To report content that breaks these rules, send its link to <mark>[contact email to be added by the site owner]</mark>.
        </p>

        <h2>Governing law</h2>
        <p>
          <mark>[Country or state whose law applies, to be added by the site owner]</mark>
        </p>
      </Article>
    </SitePage>
  );
}
