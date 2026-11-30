/** Read-only star rating, e.g. ★★★★☆. `label` is the accessible text ("4 stars"). */
export function Stars({ value, label, size = "text-base" }: { value: number; label: string; size?: string }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={label} className={`inline-flex tracking-[0.08em] ${size}`}>
      <span aria-hidden className="text-gold">{"★".repeat(full)}</span>
      <span aria-hidden className="text-ink/20">{"★".repeat(5 - full)}</span>
    </span>
  );
}
