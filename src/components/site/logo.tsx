import Link from "next/link";

/** Working brand mark: a gold diamond knot and the wordmark. Replace once the brand is final. */
export function Logo({ href, name }: { href: string; name: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label={name}>
      <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden>
        <path d="M14 2 L26 14 L14 26 L2 14 Z" fill="none" stroke="#C6A46A" strokeWidth="1.6" />
        <path d="M14 8 L20 14 L14 20 L8 14 Z" fill="#641C35" />
        <path d="M14 11v6M11 14h6" stroke="#FAF7F2" strokeWidth="1.4" />
      </svg>
      <span className="font-display text-xl tracking-tight text-ink">{name}</span>
    </Link>
  );
}
