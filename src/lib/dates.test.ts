import { describe, expect, it } from "vitest";
import {
  formatEthiopianDate,
  formatWeddingDate,
  localToInstant,
  toEthiopian,
} from "./dates";

// Known conversions, checked against published Ethiopian calendars.
const known: Array<[string, { year: number; month: number; day: number }, string]> = [
  ["2026-09-11", { year: 2019, month: 1, day: 1 }, "Enkutatash (New Year) 2019"],
  ["2027-09-11", { year: 2019, month: 13, day: 6 }, "Pagume 6, leap day before 2028"],
  ["2027-09-12", { year: 2020, month: 1, day: 1 }, "New Year after a leap year"],
  ["2026-01-07", { year: 2018, month: 4, day: 29 }, "Genna (Christmas), Tahsas 29"],
  ["2026-01-19", { year: 2018, month: 5, day: 11 }, "Timket, Tir 11"],
  ["2025-09-11", { year: 2018, month: 1, day: 1 }, "New Year 2018"],
  ["2026-09-10", { year: 2018, month: 13, day: 5 }, "Pagume 5, last day of a common year"],
];

describe("toEthiopian", () => {
  it.each(known)("%s → %o (%s)", (date, expected) => {
    expect(toEthiopian(localToInstant(date))).toEqual(expected);
  });

  it("uses the Addis Ababa day, not the UTC day, near midnight", () => {
    // 23:30 on 10 Sep 2026 in Addis is still Pagume 5; 00:30 on 11 Sep is Meskerem 1.
    expect(toEthiopian(localToInstant("2026-09-10", "23:30"))).toEqual({ year: 2018, month: 13, day: 5 });
    expect(toEthiopian(localToInstant("2026-09-11", "00:30"))).toEqual({ year: 2019, month: 1, day: 1 });
  });
});

describe("localToInstant", () => {
  it("treats input as UTC+3", () => {
    expect(localToInstant("2027-01-23", "14:30").toISOString()).toBe("2027-01-23T11:30:00.000Z");
  });
  it("rejects malformed input", () => {
    expect(() => localToInstant("23/01/2027")).toThrow();
  });
});

describe("formatting", () => {
  const instant = localToInstant("2026-09-11", "10:00");
  it("formats English Ethiopian dates with E.C.", () => {
    expect(formatEthiopianDate(instant, "en")).toBe("Friday, Meskerem 1, 2019 E.C.");
  });
  it("formats Amharic Ethiopian dates with ዓ.ም.", () => {
    expect(formatEthiopianDate(instant, "am")).toBe("ዓርብ፣ 1 መስከረም 2019 ዓ.ም.");
  });
  it("orders both calendars by locale", () => {
    const en = formatWeddingDate(instant, "en", "both");
    const am = formatWeddingDate(instant, "am", "both");
    expect(en[1]).toContain("E.C.");
    expect(am[0]).toContain("ዓ.ም.");
  });
});
