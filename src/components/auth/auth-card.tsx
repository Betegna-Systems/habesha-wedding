import type { ReactNode } from "react";

export function AuthCard({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-5 py-14 sm:py-20">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-7 shadow-sm sm:p-9">
        <h1 className="font-display text-3xl">{title}</h1>
        {body ? <p className="mt-2 text-muted">{body}</p> : null}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
