import { CouplePhoto, MapLink, accentStyle, timeLabel, weddingDateLines, type TemplateProps } from "./shared";

/** Modern Minimal — white space, large type, hairline rules and one accent colour. */
export function ModernMinimal({ config, locale, labels, slots, mode = "page" }: TemplateProps) {
  const { dates, time, receptionTime } = weddingDateLines(config, locale);
  const showSchedule = config.sections.schedule && config.schedule.length > 0;

  return (
    <article lang={locale} style={accentStyle(config.accent)} className="bg-white text-[#282522]">
      <div className="mx-auto max-w-5xl px-6 sm:px-12">
        <header className={`flex flex-col justify-between ${mode === "page" ? "min-h-[90svh] py-10 sm:py-14" : "py-10"}`}>
          <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-[#6B6762]">{config.headline || labels.weddingOf}</p>
          <div className={`my-12 flex flex-col gap-10 ${mode === "page" ? "sm:flex-row sm:items-end sm:justify-between" : ""}`}>
            <h1 className="font-display text-[3.25rem] leading-[0.95] tracking-tight sm:text-8xl">
              <span className="block">{config.brideName}</span>
              <span className="block pl-[0.6em] text-[0.55em] italic text-[var(--accent-ink)]">{labels.and}</span>
              <span className="block">{config.groomName}</span>
            </h1>
            <CouplePhoto
              photoId={config.photoId}
              alt={`${config.brideName} ${labels.and} ${config.groomName}`}
              className={`aspect-[4/5] w-full max-w-xs shrink-0 overflow-hidden ${mode === "page" ? "sm:w-72" : ""}`}
            />
          </div>
          <dl className="grid gap-6 border-t border-[#282522] pt-6 sm:grid-cols-3">
            <div>
              <dt className="sr-only">{labels.date}</dt>
              {dates.map((line, i) => (
                <dd key={line} className={i === 0 ? "text-base font-medium" : "mt-1 text-sm text-[#6B6762]"}>
                  {line}
                </dd>
              ))}
            </div>
            <div>
              <dt className="sr-only">{labels.time}</dt>
              <dd className="text-base">{time}</dd>
            </div>
            {config.ceremonyVenue ? (
              <div>
                <dt className="sr-only">{labels.ceremony}</dt>
                <dd className="text-base">{config.ceremonyVenue}</dd>
              </div>
            ) : null}
          </dl>
        </header>

        {config.sections.countdown && slots?.countdown ? <div className="border-t border-[#E4E1DC] py-12">{slots.countdown}</div> : null}

        {config.message ? (
          <Row label={labels.invite}>
            <p className="whitespace-pre-line font-display text-2xl leading-snug sm:text-3xl">{config.message}</p>
          </Row>
        ) : null}

        {config.ceremonyVenue ? (
          <Row label={labels.ceremony}>
            <p className="text-xl">{config.ceremonyVenue}</p>
            {config.ceremonyAddress ? <p className="mt-1 text-[#6B6762]">{config.ceremonyAddress}</p> : null}
            <p className="mt-1 text-[#6B6762]">{time}</p>
            <MapLink href={config.mapUrl} label={labels.openMap} className="mt-4 inline-block border-b border-[var(--accent)] pb-0.5 text-sm font-medium text-[var(--accent-ink)]" />
          </Row>
        ) : null}

        {config.receptionVenue ? (
          <Row label={labels.reception}>
            <p className="text-xl">{config.receptionVenue}</p>
            {config.receptionAddress ? <p className="mt-1 text-[#6B6762]">{config.receptionAddress}</p> : null}
            {receptionTime ? <p className="mt-1 text-[#6B6762]">{receptionTime}</p> : null}
          </Row>
        ) : null}

        {showSchedule ? (
          <Row label={labels.schedule}>
            <ol className="divide-y divide-[#E4E1DC]">
              {config.schedule.map((item, i) => (
                <li key={`${item.time}-${i}`} className="flex gap-6 py-3 first:pt-0">
                  <span className="w-24 shrink-0 tabular-nums text-[var(--accent-ink)]">{timeLabel(item.time, locale, config.date)}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ol>
          </Row>
        ) : null}

        {config.dressCode ? (
          <Row label={labels.dressCode}>
            <p className="text-xl">{config.dressCode}</p>
          </Row>
        ) : null}

        {config.sections.rsvp && slots?.rsvp ? (
          <Row label={labels.rsvpTitle} id="rsvp">
            <p className="mb-6 text-[#6B6762]">{labels.rsvpBody}</p>
            <div className="max-w-md">{slots.rsvp}</div>
          </Row>
        ) : null}
        <div className="border-t border-[#E4E1DC]" />
      </div>
      {slots?.footer}
    </article>
  );
}

function Row({ label, id, children }: { label: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-6 gap-4 border-t border-[#E4E1DC] py-12 sm:grid-cols-[12rem_1fr] sm:gap-12">
      <h2 className="text-[11px] font-medium uppercase tracking-[0.3em] text-[#6B6762]">{label}</h2>
      <div>{children}</div>
    </section>
  );
}
