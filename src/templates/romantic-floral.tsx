import { CouplePhoto, MapLink, accentStyle, timeLabel, weddingDateLines, type TemplateProps } from "./shared";

/** Romantic Floral — blush paper, hand-drawn botanical line art, soft rounded cards. */
export function RomanticFloral({ config, locale, labels, slots, mode = "page" }: TemplateProps) {
  const { dates, time, receptionTime } = weddingDateLines(config, locale);
  const showSchedule = config.sections.schedule && config.schedule.length > 0;

  return (
    <article lang={locale} style={accentStyle(config.accent)} className="relative overflow-hidden bg-[#FBF4F2] text-[#3A2E2C]">
      <Sprig className="pointer-events-none absolute -left-6 -top-4 w-44 text-[#B98A86] sm:w-64" />
      <Sprig className="pointer-events-none absolute -right-6 -top-4 w-44 -scale-x-100 text-[#B98A86] sm:w-64" />
      <div className="relative mx-auto max-w-2xl px-6 sm:px-10">
        <header className={`flex flex-col items-center justify-center text-center ${mode === "page" ? "min-h-[88svh] py-20" : "py-16"}`}>
          <p className="font-display text-lg italic text-[var(--accent-ink)]">{config.headline || labels.weddingOf}</p>
          <CouplePhoto
            photoId={config.photoId}
            alt={`${config.brideName} ${labels.and} ${config.groomName}`}
            className="mt-8 aspect-[4/5] w-48 overflow-hidden rounded-[2rem] shadow-[0_20px_40px_-20px_rgba(58,46,44,0.5)] sm:w-60"
          />
          <h1 className="mt-8 font-display text-[3rem] italic leading-[1.05] sm:text-7xl">
            <span className="block">{config.brideName}</span>
            <span className="my-1 block text-3xl not-italic text-[var(--accent)]">♡</span>
            <span className="block">{config.groomName}</span>
          </h1>
          <Bloom className="mt-6 w-28 text-[#B98A86]" />
          <div className="mt-6 space-y-1">
            {dates.map((line, i) => (
              <p key={line} className={i === 0 ? "text-lg font-medium" : "text-sm text-[#7A6A67]"}>
                {line}
              </p>
            ))}
            <p className="text-sm text-[#7A6A67]">{time}</p>
          </div>
          {config.sections.countdown && slots?.countdown ? <div className="mt-10 w-full">{slots.countdown}</div> : null}
        </header>

        {config.message ? (
          <p className="mx-auto max-w-lg pb-14 text-center font-display text-xl italic leading-relaxed">{config.message}</p>
        ) : null}

        <div className="grid gap-5 pb-14 sm:grid-cols-2">
          {config.ceremonyVenue ? (
            <Card title={labels.ceremony}>
              <p className="font-display text-2xl">{config.ceremonyVenue}</p>
              {config.ceremonyAddress ? <p className="mt-1 text-sm text-[#7A6A67]">{config.ceremonyAddress}</p> : null}
              <p className="mt-1 text-sm text-[#7A6A67]">{time}</p>
              <MapLink href={config.mapUrl} label={labels.openMap} className="mt-3 inline-block rounded-full bg-[var(--accent-soft)] px-4 py-1.5 text-sm font-medium text-[var(--accent-ink)]" />
            </Card>
          ) : null}
          {config.receptionVenue ? (
            <Card title={labels.reception}>
              <p className="font-display text-2xl">{config.receptionVenue}</p>
              {config.receptionAddress ? <p className="mt-1 text-sm text-[#7A6A67]">{config.receptionAddress}</p> : null}
              {receptionTime ? <p className="mt-1 text-sm text-[#7A6A67]">{receptionTime}</p> : null}
            </Card>
          ) : null}
        </div>

        {showSchedule ? (
          <div className="pb-14">
            <Card title={labels.schedule}>
              <ol className="relative mx-auto max-w-xs border-l border-[#B98A86]/50 text-left">
                {config.schedule.map((item, i) => (
                  <li key={`${item.time}-${i}`} className="relative py-2.5 pl-6">
                    <span aria-hidden className="absolute -left-[5px] top-[1.15rem] h-2.5 w-2.5 rounded-full bg-[#B98A86]" />
                    <span className="block text-sm tabular-nums text-[var(--accent-ink)]">{timeLabel(item.time, locale, config.date)}</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        ) : null}

        {config.dressCode ? (
          <div className="pb-14">
            <Card title={labels.dressCode}>
              <p className="text-lg">{config.dressCode}</p>
            </Card>
          </div>
        ) : null}

        {config.sections.rsvp && slots?.rsvp ? (
          <section id="rsvp" className="scroll-mt-6 pb-16">
            <h2 className="text-center font-display text-3xl italic">{labels.rsvpTitle}</h2>
            <p className="mt-2 text-center text-[#7A6A67]">{labels.rsvpBody}</p>
            <div className="mx-auto mt-8 max-w-md rounded-[1.5rem] bg-white p-6 shadow-sm sm:p-8">{slots.rsvp}</div>
          </section>
        ) : null}
      </div>
      {slots?.footer}
      <Sprig className="pointer-events-none mx-auto block w-40 rotate-180 pb-4 text-[#B98A86]" />
    </article>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] bg-white/80 px-6 py-7 text-center shadow-[0_10px_30px_-18px_rgba(58,46,44,0.35)]">
      <h2 className="mb-3 font-display text-lg italic text-[var(--accent-ink)]">{title}</h2>
      {children}
    </section>
  );
}

/** A trailing branch with leaves and two small blossoms, drawn as single-weight line art. */
function Sprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 160" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M8 20c40 10 70 30 92 58s52 52 108 62" />
      <path d="M46 34c-4-14 4-24 16-26-2 12-6 22-16 26z" />
      <path d="M70 52c10-12 22-14 32-8-10 8-20 10-32 8z" />
      <path d="M92 74c-8-14-4-26 6-32 2 12 0 24-6 32z" />
      <path d="M118 98c12-8 24-6 32 2-12 4-22 4-32-2z" />
      <path d="M142 116c-4-14 2-24 14-28 0 12-4 22-14 28z" />
      <g transform="translate(36 52)">
        <circle r="4" />
        <path d="M0-4c-6-10 6-10 0 0M4 0c10-6 10 6 0 0M0 4c6 10-6 10 0 0M-4 0c-10 6-10-6 0 0" />
      </g>
      <g transform="translate(168 132)">
        <circle r="3.5" />
        <path d="M0-3.5c-5-9 5-9 0 0M3.5 0c9-5 9 5 0 0M0 3.5c5 9-5 9 0 0M-3.5 0c-9 5-9-5 0 0" />
      </g>
    </svg>
  );
}

function Bloom({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M4 12h38M78 12h38" />
      <path d="M48 12c4-8 8-8 12 0 4-8 8-8 12 0-4 8-8 8-12 0-4 8-8 8-12 0z" />
    </svg>
  );
}
