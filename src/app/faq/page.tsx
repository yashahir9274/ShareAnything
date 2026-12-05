import type { Metadata } from "next";
import { FaqList, faqJsonLd } from "@/components/site/faq-list";
import { JsonLd } from "@/components/site/json-ld";
import { SitePage, StartNoteLink } from "@/components/site/site-chrome";
import { FAQS } from "@/lib/faq";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/faq",
  title: "Questions and answers about the shared notepad",
  description: "Do you need an account? Who can see a note? How big can files be? Plain answers about ShareAnything, the free shared notepad.",
});

export default function FaqPage() {
  return (
    <SitePage path="/faq" title="Questions and answers">
      <JsonLd data={faqJsonLd(FAQS)} />
      <div className="mx-auto w-full max-w-3xl px-5 pt-14 sm:px-8 sm:pt-20">
        <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.05] tracking-tight text-ink">Questions and answers</h1>
        <p className="mt-5 max-w-[60ch] text-lg leading-8 text-ink-muted">
          Everything people usually ask before their first note. If your question isn’t here, the quickest answer is to try it.
        </p>
        <div className="mt-10">
          <FaqList items={FAQS} headingLevel={2} />
        </div>
        <div className="mt-12">
          <StartNoteLink className="h-12 px-6" />
        </div>
      </div>
    </SitePage>
  );
}
