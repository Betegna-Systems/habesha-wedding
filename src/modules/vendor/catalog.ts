/**
 * Vendor categories and cities. Keys are stored in the database; labels live in
 * messages/*.json under vendors.cat.<key> and vendors.city.<key>. Adding a key here (and its
 * two labels) is all it takes to add a category or city.
 */
export const VENDOR_CATEGORIES = [
  "photo_video",
  "decor",
  "cars",
  "music",
  "venue",
  "catering",
  "beauty",
  "attire",
  "cake",
  "dancers",
  "mc",
  "planner",
] as const;
export type VendorCategory = (typeof VENDOR_CATEGORIES)[number];

export const VENDOR_CITIES = [
  "addis_ababa",
  "adama",
  "bishoftu",
  "bahir_dar",
  "hawassa",
  "dire_dawa",
  "gondar",
  "mekelle",
  "jimma",
  "dessie",
] as const;
export type VendorCity = (typeof VENDOR_CITIES)[number];

export const isVendorCategory = (v: unknown): v is VendorCategory => VENDOR_CATEGORIES.includes(v as VendorCategory);
export const isVendorCity = (v: unknown): v is VendorCity => VENDOR_CITIES.includes(v as VendorCity);

/** A vendor needs this many portfolio photos before it can be submitted for review. */
export const MIN_PHOTOS_TO_SUBMIT = 3;
export const MAX_VENDOR_PHOTOS = 15;

/** "ETB 40,000" — usable on server and client (unlike billing's server-only helpers). */
export const formatEtbPrice = (santim: number, locale: string) =>
  new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-ET", { style: "currency", currency: "ETB", maximumFractionDigits: 0 }).format(santim / 100);
