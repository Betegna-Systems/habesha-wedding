/**
 * Turns pasted text into guest rows. One guest per line; fields separated by comma, tab or
 * semicolon: name, phone (optional), household size (optional). Works with columns copied
 * from Excel/Google Sheets and with Amharic names.
 *
 *   Abebe Kebede, 0911 223344, 3
 *   ሰላም ታደሰ	+251922334455
 *   Yonas
 */
export type ParsedGuest = { name: string; phone: string; householdSize: number };

const PHONE = /^\+?[\d\s()-]{7,20}$/;

export function normalizeEthiopianPhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (/^\+2519\d{8}$|^\+2517\d{8}$/.test(digits)) return digits;
  if (/^2519\d{8}$|^2517\d{8}$/.test(digits)) return `+${digits}`;
  if (/^0[79]\d{8}$/.test(digits)) return `+251${digits.slice(1)}`;
  if (/^[79]\d{8}$/.test(digits)) return `+251${digits}`;
  return digits; // international or unknown format: keep as typed (digits only)
}

export function parseGuestPaste(text: string, maxRows = 500): { guests: ParsedGuest[]; skipped: number } {
  const guests: ParsedGuest[] = [];
  let skipped = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/\s*[,;\t]\s*/).map((p) => p.trim()).filter(Boolean);
    const name = parts.shift()?.slice(0, 80) ?? "";
    // A header row ("Name, Phone") or a line with no usable name is skipped.
    if (!name || /^(name|ስም)$/i.test(name)) {
      skipped++;
      continue;
    }
    let phone = "";
    let householdSize = 1;
    for (const p of parts) {
      if (!phone && PHONE.test(p) && p.replace(/\D/g, "").length >= 7) phone = normalizeEthiopianPhone(p);
      else if (/^\d{1,2}$/.test(p)) householdSize = Math.min(20, Math.max(1, Number(p)));
    }
    if (guests.length >= maxRows) {
      skipped++;
      continue;
    }
    guests.push({ name, phone, householdSize });
  }
  return { guests, skipped };
}
