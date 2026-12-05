import type { ReactNode } from "react";

/**
 * Short questions and answers at the end of a feature page, written as visible headings and paragraphs (not collapsed),
 * so readers, search engines and AI assistants all get the same answer. Keep each answer to what the product does today.
 */
export type PageQuestion = { question: string; answer: ReactNode };

export function PageQuestions({ title = "Questions", items }: { title?: string; items: PageQuestion[] }) {
  return (
    <section aria-label={title} className="site-questions">
      <h2>{title}</h2>
      {items.map((item) => (
        <div key={item.question}>
          <h3>{item.question}</h3>
          <p>{item.answer}</p>
        </div>
      ))}
    </section>
  );
}
