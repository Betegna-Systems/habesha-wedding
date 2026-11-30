import "server-only";
import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";
import { registerUser } from "@/modules/identity/service";
import type { Actor } from "@/modules/wedding/service";
import type { VendorCategory, VendorCity } from "./catalog";
import { VendorNotFoundError, addVendorPhoto, createVendor } from "./service";

/**
 * Sample listings so a fresh directory isn't empty. They are deliberately obvious:
 * "Sample …" names, a "Sample listing" badge, generated artwork instead of photos, no contact
 * details shown, and no quote requests or bookings. Remove them once real vendors are live.
 */
type Sample = { key: string; name: string; category: VendorCategory; cities: VendorCity[]; priceFromEtb: number | null; description: string };

export const SAMPLE_VENDORS: Sample[] = [
  { key: "photo", name: "Sample Photo Studio", category: "photo_video", cities: ["addis_ababa", "adama", "bishoftu"], priceFromEtb: 35000, description: "Full-day wedding photography: getting ready, church or mosque ceremony, the melse and the reception. Edited gallery within three weeks and a printed album option." },
  { key: "film", name: "Sample Wedding Films", category: "photo_video", cities: ["addis_ababa"], priceFromEtb: 60000, description: "Cinematic wedding films with drone shots, a 5-minute highlight video for Telegram and TikTok, and the full ceremony edit." },
  { key: "decor", name: "Sample Decor House", category: "decor", cities: ["addis_ababa", "adama"], priceFromEtb: 45000, description: "Stage, table and entrance decor in traditional tilet or modern styles. Fresh and artificial flowers, lighting and the couple's chairs." },
  { key: "flowers", name: "Sample Flower Atelier", category: "decor", cities: ["addis_ababa", "hawassa"], priceFromEtb: 15000, description: "Bridal bouquets, boutonnieres, car flowers and centrepieces. Packages for small family weddings and big receptions." },
  { key: "cars", name: "Sample Wedding Cars", category: "cars", cities: ["addis_ababa", "bishoftu", "adama"], priceFromEtb: 25000, description: "Decorated wedding cars with drivers for the couple and the families: sedans, SUVs and a classic convertible. Half-day and full-day packages." },
  { key: "dj", name: "Sample DJ & Sound", category: "music", cities: ["addis_ababa"], priceFromEtb: 30000, description: "DJ with sound system and lighting. Ethiopian classics, modern Amharic, Oromiffa and Tigrigna hits, and international music — your playlist, your way." },
  { key: "band", name: "Sample Live Band", category: "music", cities: ["addis_ababa", "bahir_dar"], priceFromEtb: 80000, description: "Live band with krar, masinqo and kebero alongside keys and guitar, plus two singers for the ceremony and the reception." },
  { key: "venue", name: "Sample Garden Hall", category: "venue", cities: ["addis_ababa"], priceFromEtb: 120000, description: "Garden and indoor hall for 150–600 guests, with parking, a bridal room and a stage. Catering partners available." },
  { key: "catering", name: "Sample Catering", category: "catering", cities: ["addis_ababa", "adama", "bishoftu"], priceFromEtb: 650, description: "Traditional and international buffets priced per guest: doro wat, tibs, kitfo, fasting menus and cakes. Waiters and serving equipment included." },
  { key: "beauty", name: "Sample Bridal Beauty", category: "beauty", cities: ["addis_ababa"], priceFromEtb: 12000, description: "Bridal hair and makeup, including trial sessions, plus the bridesmaids and the mothers. We come to your home or hotel." },
  { key: "attire", name: "Sample Habesha Kemis Atelier", category: "attire", cities: ["addis_ababa", "gondar"], priceFromEtb: 18000, description: "Hand-woven habesha kemis for the bride and matching tilet for the groom and the wedding party. Made to measure; allow four to six weeks." },
  { key: "cake", name: "Sample Cake Studio", category: "cake", cities: ["addis_ababa"], priceFromEtb: 8000, description: "Tiered wedding cakes, dessert tables and engagement cakes, with tasting sessions before you order." },
  { key: "dancers", name: "Sample Cultural Dancers", category: "dancers", cities: ["addis_ababa", "bahir_dar", "hawassa"], priceFromEtb: 20000, description: "Traditional dance groups for the couple's entrance: eskista, Oromo, Gurage, Tigrinya and Wolaita dances in full costume." },
  { key: "mc", name: "Sample Wedding MC", category: "mc", cities: ["addis_ababa", "adama"], priceFromEtb: 10000, description: "Bilingual Amharic and English master of ceremonies who keeps the programme on time and the guests entertained." },
  { key: "planner", name: "Sample Wedding Planners", category: "planner", cities: ["addis_ababa", "bishoftu", "adama"], priceFromEtb: 50000, description: "Full planning or day-of coordination: budget, vendors, timeline and on-the-day team so the families can enjoy the celebration." },
  { key: "dire", name: "Sample Events Dire Dawa", category: "planner", cities: ["dire_dawa", "jimma", "dessie"], priceFromEtb: null, description: "Planning and decor for weddings in the east and south-west. Ask for a quote with your date and guest count." },
];

const PALETTES = [
  ["#641C35", "#3E1021", "#C6A46A"],
  ["#2F4F4F", "#1E3333", "#C6A46A"],
  ["#C6A46A", "#8A6A2E", "#FAF7F2"],
  ["#6B7F5E", "#4A5A40", "#F3EADB"],
  ["#F3EADB", "#E2D3BA", "#641C35"],
] as const;

/** Simple line drawings per category, drawn in a 400×400 box centred on the canvas. */
const MOTIFS: Record<VendorCategory, string> = {
  photo_video: `<rect x="60" y="120" width="280" height="190" rx="28"/><rect x="140" y="85" width="90" height="40" rx="10"/><circle cx="200" cy="215" r="62"/><circle cx="200" cy="215" r="30"/><circle cx="300" cy="150" r="9"/>`,
  decor: `<g transform="translate(200 190)">${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse rx="34" ry="78" transform="rotate(${r}) translate(0 -70)"/>`).join("")}<circle r="34"/></g><path d="M200 300 C 195 340 205 360 200 390"/>`,
  cars: `<path d="M40 260 L70 200 C 90 165 120 150 160 150 L250 150 C 285 150 305 165 325 200 L360 260 L360 300 L40 300 Z"/><path d="M110 200 L140 170 L260 170 L290 200 Z"/><circle cx="115" cy="305" r="34"/><circle cx="285" cy="305" r="34"/>`,
  music: `<path d="M150 300 L150 110 L300 80 L300 270"/><path d="M150 140 L300 110"/><ellipse cx="120" cy="300" rx="36" ry="26"/><ellipse cx="270" cy="270" rx="36" ry="26"/>`,
  venue: `<path d="M50 340 L350 340"/><path d="M80 340 L80 170 L320 170 L320 340"/><path d="M60 170 L200 70 L340 170"/><path d="M160 340 L160 250 A40 40 0 0 1 240 250 L240 340"/><path d="M110 200 L110 300 M290 200 L290 300"/>`,
  catering: `<circle cx="200" cy="215" r="120"/><circle cx="200" cy="215" r="80"/><path d="M40 110 L40 330 M25 110 L25 175 Q 40 195 55 175 L55 110"/><path d="M360 110 C 335 140 335 200 360 215 L360 330"/>`,
  beauty: `<circle cx="200" cy="160" r="105"/><circle cx="200" cy="160" r="80"/><path d="M200 265 L200 380"/><path d="M180 380 L220 380"/>`,
  attire: `<path d="M150 70 L250 70 L270 150 L345 370 L55 370 L130 150 Z"/><path d="M130 150 L270 150"/><path d="M95 300 L305 300 M80 335 L320 335"/>`,
  cake: `<rect x="90" y="250" width="220" height="90" rx="10"/><rect x="125" y="170" width="150" height="80" rx="10"/><rect x="160" y="105" width="80" height="65" rx="10"/><path d="M200 105 L200 70"/><circle cx="200" cy="62" r="9"/>`,
  dancers: `<circle cx="200" cy="95" r="38"/><path d="M90 175 Q 200 130 310 175"/><path d="M200 140 L200 300 L150 380 M200 300 L250 380"/><path d="M70 150 Q 55 175 70 200 M330 150 Q 345 175 330 200"/>`,
  mc: `<rect x="155" y="60" width="90" height="150" rx="45"/><path d="M120 160 C 120 260 280 260 280 160"/><path d="M200 245 L200 330 M150 335 L250 335"/>`,
  planner: `<circle cx="160" cy="210" r="90"/><circle cx="240" cy="210" r="90"/><path d="M215 105 L240 80 L265 105"/>`,
};

function tiletBand(y: number, width: number, color: string) {
  const step = 48;
  let d = "";
  for (let x = 0; x < width + step; x += step) d += `M${x} ${y} l${step / 2} -14 l${step / 2} 14 l-${step / 2} 14 Z `;
  return `<rect x="0" y="${y - 24}" width="${width}" height="48" fill="${color}" opacity="0.18"/><path d="${d}" fill="none" stroke="${color}" stroke-width="3" opacity="0.85"/>`;
}

/** A 1200×900 illustration for a sample listing (no text, so no font is needed). */
export async function sampleArtwork(category: VendorCategory, variant: number): Promise<Buffer> {
  const [bg, deep, accent] = PALETTES[variant % PALETTES.length];
  const w = 1200;
  const h = 900;
  const scale = 1.25 + (variant % 3) * 0.15;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="g" cx="${30 + variant * 20}%" cy="40%" r="80%">
      <stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${deep}"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  ${tiletBand(70, w, accent)}
  ${tiletBand(h - 70, w, accent)}
  <g transform="translate(${w / 2 - 200 * scale} ${h / 2 - 210 * scale}) scale(${scale})" fill="none" stroke="${accent}" stroke-width="${10 / scale}" stroke-linecap="round" stroke-linejoin="round">
    ${MOTIFS[category]}
  </g>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

const sampleEmail = (key: string) => `sample-vendor-${key}@samples.invalid`;

/** Adds any sample listings that aren't there yet, approved. Returns how many were added. */
export async function addSampleVendors(actor: Actor): Promise<number> {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  const existing = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(inArray(schema.users.email, SAMPLE_VENDORS.map((s) => sampleEmail(s.key))));
  const have = new Set(existing.map((e) => e.email));
  let added = 0;
  for (const [i, s] of SAMPLE_VENDORS.entries()) {
    if (have.has(sampleEmail(s.key))) continue;
    // A real account (one listing per user), with a random password nobody knows.
    const owner = await registerUser({ fullName: s.name, email: sampleEmail(s.key), password: randomBytes(24).toString("base64url") });
    const ownerActor = { ...owner, role: "couple" as const };
    const { id } = await createVendor(ownerActor, {
      name: s.name,
      category: s.category,
      cities: s.cities,
      description: s.description,
      priceFromEtb: s.priceFromEtb === null ? "" : String(s.priceFromEtb),
      phone: `+2519000001${String(i).padStart(2, "0")}`,
      telegram: "",
      instagram: "",
      tiktok: "",
      website: "",
      licenseNumber: "",
      tin: "",
    });
    for (let v = 0; v < 3; v++) await addVendorPhoto(ownerActor, await sampleArtwork(s.category, i + v), true);
    await db
      .update(schema.vendors)
      .set({ isSample: 1, status: "approved", submittedAt: new Date(), approvedAt: new Date(Date.now() - (SAMPLE_VENDORS.length - i) * 60_000) })
      .where(eq(schema.vendors.id, id));
    added++;
  }
  return added;
}

/** Deletes every sample listing, its photos and its placeholder account. */
export async function removeSampleVendors(actor: Actor): Promise<number> {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  const samples = await db
    .select({ id: schema.vendors.id, ownerId: schema.vendors.ownerId })
    .from(schema.vendors)
    .where(eq(schema.vendors.isSample, 1));
  if (samples.length === 0) return 0;
  const photos = await db
    .select({ storageKey: schema.vendorPhotos.storageKey, widths: schema.vendorPhotos.widths })
    .from(schema.vendorPhotos)
    .where(inArray(schema.vendorPhotos.vendorId, samples.map((s) => s.id)));
  // Deleting the owner accounts cascades to vendors, photos rows, shortlists and quotes.
  await db.delete(schema.users).where(inArray(schema.users.id, samples.map((s) => s.ownerId)));
  await storage().deleteMany(photos.flatMap((p) => p.widths.map((w) => `${p.storageKey}-${w}.webp`)));
  return samples.length;
}
