import { useId } from "react";
import { CouplePhoto, MapLink, accentStyle, timeLabel, weddingDateLines, type TemplateProps } from "./shared";

/**
 * Habesha Gold — warm ivory, a woven tibeb-style border and a geometric cross ornament.
 * All artwork is original SVG drawn for this template.
 */
export function HabeshaGold({ config, locale, labels, slots, mode = "page" }: TemplateProps) {
  const { dates, time, receptionTime } = weddingDateLines(config, locale);
  const hasPlaces = config.ceremonyVenue || config.receptionVenue;
  const showSchedule = config.sections.schedule && config.schedule.length > 0;

  return (
    <article
      lang={locale}
      style={accentStyle(config.accent)}
      className="relative bg-[#FAF7F2] text-[#282522] [font-feature-settings:'liga','kern']"
    >
      <TibebBand />
      <div className="mx-auto max-w-3xl px-6 sm:px-10">
        <header
          className={`flex flex-col items-center justify-center text-center ${mode === "page" ? "min-h-[88svh] py-16" : "py-14"}`}
        >
          <p className="text-xs font-medium uppercase tracking-[0.32em] text-[var(--accent-ink)]">
            {config.headline || labels.weddingOf}
          </p>
          <Ornament className="mt-8 w-44 text-[var(--accent)]" />
          <CouplePhoto
            photoId={config.photoId}
            alt={`${config.brideName} ${labels.and} ${config.groomName}`}
            className="mt-8 aspect-[4/5] w-48 rounded-t-full border border-[var(--accent)] p-1.5 sm:w-60"
            imgClassName="rounded-t-full"
          />
          <h1 className="mt-8 font-display text-[2.75rem] leading-[1.05] sm:text-7xl">
            <span className="block">{config.brideName}</span>
            <span className="my-3 block font-display text-2xl italic text-[var(--accent-ink)] sm:text-3xl">{labels.and}</span>
            <span className="block">{config.groomName}</span>
          </h1>
          <Ornament className="mt-8 w-44 rotate-180 text-[var(--accent)]" />
          <div className="mt-8 space-y-1">
            {dates.map((line, i) => (
              <p key={line} className={i === 0 ? "font-display text-xl sm:text-2xl" : "text-sm text-[#5E5A55]"}>
                {line}
              </p>
            ))}
            <p className="pt-1 text-sm tracking-wide text-[#5E5A55]">{time}</p>
          </div>
          {config.sections.countdown && slots?.countdown ? <div className="mt-10 w-full">{slots.countdown}</div> : null}
        </header>

        {config.message ? (
          <section className="mx-auto max-w-xl pb-16 text-center">
            <p className="whitespace-pre-line font-display text-lg italic leading-relaxed text-[#3D3935] sm:text-xl">
              {config.message}
            </p>
          </section>
        ) : null}

        {hasPlaces ? (
          <section className="grid gap-5 pb-16 sm:grid-cols-2">
            {config.ceremonyVenue ? (
              <PlaceCard title={labels.ceremony} venue={config.ceremonyVenue} address={config.ceremonyAddress} time={time}>
                <MapLink href={config.mapUrl} label={labels.openMap} className="mt-4 inline-block text-sm font-medium text-[var(--accent-ink)] underline underline-offset-4" />
              </PlaceCard>
            ) : null}
            {config.receptionVenue ? (
              <PlaceCard title={labels.reception} venue={config.receptionVenue} address={config.receptionAddress} time={receptionTime} />
            ) : null}
          </section>
        ) : null}

        {showSchedule ? (
          <section className="pb-16">
            <SectionTitle>{labels.schedule}</SectionTitle>
            <ol className="mx-auto mt-8 max-w-md">
              {config.schedule.map((item, i) => (
                <li key={`${item.time}-${i}`} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-[var(--accent)]/30 py-3 last:border-0">
                  <span className="text-right text-sm tabular-nums text-[var(--accent-ink)]">{timeLabel(item.time, locale, config.date)}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {config.dressCode ? (
          <section className="pb-16 text-center">
            <SectionTitle>{labels.dressCode}</SectionTitle>
            <p className="mt-4 text-lg">{config.dressCode}</p>
          </section>
        ) : null}

        {config.sections.rsvp && slots?.rsvp ? (
          <section id="rsvp" className="scroll-mt-6 pb-20">
            <SectionTitle>{labels.rsvpTitle}</SectionTitle>
            <p className="mt-3 text-center text-[#5E5A55]">{labels.rsvpBody}</p>
            <div className="mx-auto mt-8 max-w-md border border-[var(--accent)]/50 bg-white/70 p-6 sm:p-8">{slots.rsvp}</div>
          </section>
        ) : null}
      </div>
      {slots?.footer}
      <TibebBand />
    </article>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center justify-center gap-4 text-center font-display text-2xl sm:text-3xl">
      <span aria-hidden className="h-px w-10 bg-[var(--accent)]" />
      {children}
      <span aria-hidden className="h-px w-10 bg-[var(--accent)]" />
    </h2>
  );
}

function PlaceCard({
  title,
  venue,
  address,
  time,
  children,
}: {
  title: string;
  venue: string;
  address: string;
  time: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative border border-[var(--accent)]/50 bg-white/60 px-6 py-8 text-center">
      <CornerMarks />
      <p className="text-xs font-medium uppercase tracking-[0.28em] text-[var(--accent-ink)]">{title}</p>
      <p className="mt-3 font-display text-2xl">{venue}</p>
      {address ? <p className="mt-2 text-sm text-[#5E5A55]">{address}</p> : null}
      {time ? <p className="mt-2 text-sm text-[#5E5A55]">{time}</p> : null}
      {children}
    </div>
  );
}

function CornerMarks() {
  const c = "absolute h-3 w-3 border-[var(--accent)]";
  return (
    <>
      <span aria-hidden className={`${c} left-2 top-2 border-l border-t`} />
      <span aria-hidden className={`${c} right-2 top-2 border-r border-t`} />
      <span aria-hidden className={`${c} bottom-2 left-2 border-b border-l`} />
      <span aria-hidden className={`${c} bottom-2 right-2 border-b border-r`} />
    </>
  );
}

/** A woven band inspired by tibeb borders: diamonds, small crosses and stitched rules. */
function TibebBand() {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden className="block h-7 w-full" preserveAspectRatio="none">
      <defs>
        <pattern id={`tibeb-${id}`} width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill="var(--accent-soft)" />
          <path d="M14 3 L25 14 L14 25 L3 14 Z" fill="none" stroke="var(--accent)" strokeWidth="1.4" />
          <path d="M14 9 L19 14 L14 19 L9 14 Z" fill="var(--accent-ink)" opacity="0.85" />
          <path d="M14 11.5v5M11.5 14h5" stroke="#FAF7F2" strokeWidth="1.2" />
          <circle cx="0" cy="14" r="1.3" fill="var(--accent-ink)" />
          <circle cx="28" cy="14" r="1.3" fill="var(--accent-ink)" />
        </pattern>
      </defs>
      <rect width="100%" height="28" fill={`url(#tibeb-${id})`} />
      <line x1="0" y1="0.75" x2="100%" y2="0.75" stroke="var(--accent-ink)" strokeWidth="1.5" />
      <line x1="0" y1="27.25" x2="100%" y2="27.25" stroke="var(--accent-ink)" strokeWidth="1.5" />
    </svg>
  );
}

/** Geometric cross with looped arms between two tapered rules. */
function Ornament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 176 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M2 12 H66" />
      <path d="M110 12 H174" />
      <path d="M66 12 l4 -3 l4 3 l-4 3 z" fill="currentColor" />
      <path d="M102 12 l4 -3 l4 3 l-4 3 z" fill="currentColor" />
      <g transform="translate(88 12)">
        <rect x="-3" y="-3" width="6" height="6" transform="rotate(45)" fill="currentColor" />
        <path d="M0 -4 V-9 M0 4 V9 M-4 0 H-9 M4 0 H9" />
        <circle cx="0" cy="-10.5" r="1.6" />
        <circle cx="0" cy="10.5" r="1.6" />
        <circle cx="-10.5" cy="0" r="1.6" />
        <circle cx="10.5" cy="0" r="1.6" />
        <path d="M-6 -6 l2 2 M6 -6 l-2 2 M-6 6 l2 -2 M6 6 l-2 -2" />
      </g>
    </svg>
  );
}
