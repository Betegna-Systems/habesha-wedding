import { CouplePhoto, MapLink, accentStyle, timeLabel, weddingDateLines, type TemplateProps } from "./shared";

/**
 * Orthodox Blessing — a deep burgundy header with a gold lattice cross (an original drawing
 * in the spirit of Ethiopian processional crosses), formal serif type and framed sections.
 */
export function OrthodoxBlessing({ config, locale, labels, slots, mode = "page" }: TemplateProps) {
  const { dates, time, receptionTime } = weddingDateLines(config, locale);
  const showSchedule = config.sections.schedule && config.schedule.length > 0;
  const gold = "#D4B57A";

  return (
    <article lang={locale} style={accentStyle(config.accent)} className="bg-[#FAF7F2] text-[#282522]">
      <header
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#4A1426] px-6 text-center text-[#F6EBD9] ${
          mode === "page" ? "min-h-[86svh] py-16" : "py-14"
        }`}
      >
        <Lattice className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]" />
        <ProcessionalCross className="relative h-24 w-20" color={gold} />
        <p className="relative mt-6 text-xs font-medium uppercase tracking-[0.34em]" style={{ color: gold }}>
          {config.headline || labels.weddingOf}
        </p>
        <CouplePhoto
          photoId={config.photoId}
          alt={`${config.brideName} ${labels.and} ${config.groomName}`}
          className="relative mt-8 aspect-[4/5] w-44 border p-1.5 sm:w-52"
          imgClassName=""
        />
        <h1 className="relative mt-8 font-display text-[2.6rem] leading-[1.08] sm:text-6xl">
          <span className="block">{config.brideName}</span>
          <span className="my-2 block text-2xl italic" style={{ color: gold }}>
            {labels.and}
          </span>
          <span className="block">{config.groomName}</span>
        </h1>
        <div className="relative mt-8 flex items-center gap-3" aria-hidden>
          <span className="h-px w-14" style={{ background: gold }} />
          <span className="h-2 w-2 rotate-45" style={{ background: gold }} />
          <span className="h-px w-14" style={{ background: gold }} />
        </div>
        <div className="relative mt-6 space-y-1">
          {dates.map((line, i) => (
            <p key={line} className={i === 0 ? "font-display text-xl sm:text-2xl" : "text-sm text-[#E7D8C1]"}>
              {line}
            </p>
          ))}
          <p className="pt-1 text-sm text-[#E7D8C1]">{time}</p>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-6 py-14 sm:px-10">
        {config.sections.countdown && slots?.countdown ? <div className="mb-14">{slots.countdown}</div> : null}

        {config.message ? (
          <Framed>
            <p className="whitespace-pre-line text-center font-display text-lg italic leading-relaxed sm:text-xl">{config.message}</p>
          </Framed>
        ) : null}

        {config.ceremonyVenue || config.receptionVenue ? (
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {config.ceremonyVenue ? (
              <Framed title={labels.ceremony}>
                <p className="font-display text-2xl">{config.ceremonyVenue}</p>
                {config.ceremonyAddress ? <p className="mt-1 text-sm text-[#5E5A55]">{config.ceremonyAddress}</p> : null}
                <p className="mt-1 text-sm text-[#5E5A55]">{time}</p>
                <MapLink href={config.mapUrl} label={labels.openMap} className="mt-3 inline-block text-sm font-medium text-[#641C35] underline underline-offset-4" />
              </Framed>
            ) : null}
            {config.receptionVenue ? (
              <Framed title={labels.reception}>
                <p className="font-display text-2xl">{config.receptionVenue}</p>
                {config.receptionAddress ? <p className="mt-1 text-sm text-[#5E5A55]">{config.receptionAddress}</p> : null}
                {receptionTime ? <p className="mt-1 text-sm text-[#5E5A55]">{receptionTime}</p> : null}
              </Framed>
            ) : null}
          </div>
        ) : null}

        {showSchedule ? (
          <div className="mt-10">
            <Framed title={labels.schedule}>
              <ol className="mx-auto max-w-sm text-left">
                {config.schedule.map((item, i) => (
                  <li key={`${item.time}-${i}`} className="flex gap-5 border-b border-[#641C35]/15 py-2.5 last:border-0">
                    <span className="w-20 shrink-0 tabular-nums text-[#641C35]">{timeLabel(item.time, locale, config.date)}</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ol>
            </Framed>
          </div>
        ) : null}

        {config.dressCode ? (
          <div className="mt-10">
            <Framed title={labels.dressCode}>
              <p className="text-lg">{config.dressCode}</p>
            </Framed>
          </div>
        ) : null}

        {config.sections.rsvp && slots?.rsvp ? (
          <section id="rsvp" className="mt-14 scroll-mt-6">
            <h2 className="text-center font-display text-3xl">{labels.rsvpTitle}</h2>
            <p className="mt-2 text-center text-[#5E5A55]">{labels.rsvpBody}</p>
            <div className="mx-auto mt-8 max-w-md border-t-4 border-[#4A1426] bg-white p-6 shadow-sm sm:p-8">{slots.rsvp}</div>
          </section>
        ) : null}
      </div>
      {slots?.footer}
      <div className="h-3 bg-[#4A1426]" />
    </article>
  );
}

function Framed({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="relative border border-[#641C35]/25 bg-white/70 px-6 pb-7 pt-8 text-center">
      <span aria-hidden className="absolute inset-1.5 border border-[#641C35]/10" />
      {title ? (
        <h2 className="relative mb-4 text-xs font-medium uppercase tracking-[0.3em] text-[#641C35]">{title}</h2>
      ) : null}
      <div className="relative">{children}</div>
    </section>
  );
}

/** Lattice cross: a stepped square cross with looped arm ends and an inner lattice. */
function ProcessionalCross({ className, color }: { className?: string; color: string }) {
  return (
    <svg viewBox="0 0 80 96" className={className} aria-hidden fill="none" stroke={color} strokeWidth="2">
      <path d="M32 6h16v14h14v16H48v14H32V36H18V20h14z" />
      <path d="M36 10h8v14h14v8H44v14h-8V32H22v-8h14z" strokeWidth="1.2" />
      <circle cx="40" cy="4" r="3" />
      <circle cx="14" cy="28" r="3" />
      <circle cx="66" cy="28" r="3" />
      <path d="M40 50v26" />
      <path d="M30 76h20l-4 6h-12z" />
      <path d="M36 28l4-4 4 4-4 4z" fill={color} />
      <path d="M40 58l5 5-5 5-5-5z" />
      <path d="M26 90h28" />
    </svg>
  );
}

function Lattice({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden>
      <defs>
        <pattern id="ob-lattice" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M18 0v36M0 18h36" stroke="#F6EBD9" strokeWidth="1" />
          <path d="M18 9l9 9-9 9-9-9z" fill="none" stroke="#F6EBD9" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ob-lattice)" />
    </svg>
  );
}
