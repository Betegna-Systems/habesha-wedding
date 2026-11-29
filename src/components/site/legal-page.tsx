import type { ReactNode } from "react";

export function LegalPage({ title, draft, children }: { title: string; draft: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-14 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_li]:mt-1 [&_p]:mt-3 [&_p]:leading-relaxed [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="font-display text-4xl">{title}</h1>
      <p role="note" className="!mt-4 rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-ink">
        {draft}
      </p>
      {children}
    </article>
  );
}
