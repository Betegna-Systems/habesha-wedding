# ADR 0003 — Ethiopian calendar via ICU

**Status:** accepted

**Decision.** Convert and format with `Intl.DateTimeFormat` using `calendar: "ethiopic"` (ICU), available in Node 22 and all modern browsers. No hand-written conversion rules (PRD §6). Store instants in UTC computed from Addis Ababa local time.

**Verification.** `src/lib/dates.test.ts` checks New Year, Pagume 5/6, Genna, Timket and midnight boundaries.
