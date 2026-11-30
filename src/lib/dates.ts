/**
 * Wedding dates. Conversion between Gregorian and Ethiopian calendars is done by ICU
 * (Intl.DateTimeFormat with the "ethiopic" calendar), never by hand-written rules.
 *
 * Storage rule: a wedding's date and time are entered as local values in the wedding's
 * time zone and stored as an instant (timestamptz). Ethiopia has no daylight saving time.
 */

export const WEDDING_TIME_ZONE = "Africa/Addis_Ababa";
export type Locale = "en" | "am";
export type CalendarDisplay = "ethiopian" | "gregorian" | "both";

const ADDIS_OFFSET_MINUTES = 180; // UTC+03:00 all year.

/** Combine a local date ("2027-01-23") and time ("14:30") in Addis Ababa into an instant. */
export function localToInstant(date: string, time = "12:00"): Date {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) throw new Error(`Invalid date/time: ${date} ${time}`);
  const utc = Date.UTC(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2]);
  return new Date(utc - ADDIS_OFFSET_MINUTES * 60_000);
}

type Parts = { weekday: string; day: string; month: string; year: string };

function parts(instant: Date, locale: string): Parts {
  const fmt = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: WEDDING_TIME_ZONE,
  });
  const out: Partial<Parts> = {};
  for (const p of fmt.formatToParts(instant)) {
    if (p.type === "weekday" || p.type === "day" || p.type === "month" || p.type === "year") {
      out[p.type] = p.value;
    }
  }
  return out as Parts;
}

/** The Ethiopian calendar date as numbers, e.g. { year: 2019, month: 1, day: 1 } for 11 Sep 2026. */
export function toEthiopian(instant: Date): { year: number; month: number; day: number } {
  const fmt = new Intl.DateTimeFormat("en-u-ca-ethiopic", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: WEDDING_TIME_ZONE,
  });
  const p = Object.fromEntries(fmt.formatToParts(instant).map((x) => [x.type, x.value]));
  return { year: Number(p.year), month: Number(p.month), day: Number(p.day) };
}

/** "Saturday, Tir 15, 2019 E.C." / "ቅዳሜ፣ 15 ጥር 2019 ዓ.ም." */
export function formatEthiopianDate(instant: Date, locale: Locale): string {
  if (locale === "am") {
    const p = parts(instant, "am-ET-u-ca-ethiopic");
    return `${p.weekday}፣ ${p.day} ${p.month} ${p.year} ዓ.ም.`;
  }
  const p = parts(instant, "en-u-ca-ethiopic");
  return `${p.weekday}, ${p.month} ${p.day}, ${p.year} E.C.`;
}

/** "Saturday, 23 January 2027" / Amharic month names for the Gregorian calendar. */
export function formatGregorianDate(instant: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: WEDDING_TIME_ZONE,
  }).format(instant);
}

/** "2:30 PM" in Addis Ababa time. Amharic uses its own day-period words (ጥዋት/ከሰዓት). */
export function formatTime(instant: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: WEDDING_TIME_ZONE,
  }).format(instant);
}

/** Lines to show for a wedding date, primary first, according to the couple's choice. */
export function formatWeddingDate(instant: Date, locale: Locale, display: CalendarDisplay): string[] {
  const eth = formatEthiopianDate(instant, locale);
  const greg = formatGregorianDate(instant, locale);
  if (display === "ethiopian") return [eth];
  if (display === "gregorian") return [greg];
  return locale === "am" ? [eth, greg] : [greg, eth];
}

/** Today's calendar date in Addis Ababa as "YYYY-MM-DD" (wedding dates are compared as days there). */
export function todayInAddis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: WEDDING_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
