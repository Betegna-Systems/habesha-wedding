/** "Hana Tesfaye" + "Abel Girma" → "hana-and-abel". Non-Latin names fall back to "wedding". */
export function baseSlug(brideName: string, groomName: string): string {
  const first = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .split(/\s+/)[0]
      .replace(/[^a-z0-9]/g, "");
  const a = first(brideName);
  const b = first(groomName);
  if (a && b) return `${a}-and-${b}`.slice(0, 48);
  return a || b || "wedding";
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function slugSuffix(length = 4): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
export const RESERVED_SLUGS = new Set(["demo", "admin", "api", "new", "edit", "login", "register"]);
