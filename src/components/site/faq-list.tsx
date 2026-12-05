import type { Faq } from "@/lib/faq";

/** Questions as native disclosure widgets: readable without JavaScript, and by crawlers. */
export function FaqList({ items, headingLevel = 3 }: { items: Faq[]; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <details key={item.question} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center gap-4 rounded-xl py-4 focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <Heading className="flex-1 text-[1.05rem] font-semibold leading-snug text-ink">{item.question}</Heading>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-muted transition group-open:rotate-45" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </summary>
          <p className="max-w-[65ch] pb-5 text-[1rem] leading-7 text-ink-muted">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function faqJsonLd(items: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
