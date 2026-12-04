import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";
import { storage } from "@/lib/storage";
import { getTranslator, isLocale } from "@/lib/i18n";
import { assertWeddingAccess, type Actor } from "@/modules/wedding/service";
import { weddingConfigSchema } from "@/modules/template/config";
import { normalizeEthiopianPhone } from "@/modules/guest/parse";
import { PHOTO_WIDTHS, processPhoto } from "@/modules/media/process";
import { slugSuffix } from "@/modules/wedding/slug";
import {
  MAX_VENDOR_PHOTOS,
  MIN_PHOTOS_TO_SUBMIT,
  VENDOR_CATEGORIES,
  VENDOR_CITIES,
  isVendorCity,
  type VendorCategory,
} from "./catalog";
import { sendTelegram, telegramBotUsername, telegramEnabled } from "./telegram";
import { billingConfig } from "@/modules/billing/service";

// ── Listing visibility ────────────────────────────────────────────────────────

/**
 * Approved vendors are public. When VENDOR_PAYMENTS_REQUIRED=true they also need listing time
 * left (founding period or a paid plan); sample listings are exempt.
 */
const listedSql = () =>
  billingConfig().vendorRequired ? sql`(${schema.vendors.isSample} = 1 or ${schema.vendors.listedUntil} > now())` : sql`true`;
const isListed = (v: { isSample: number; listedUntil: Date | null }) =>
  !billingConfig().vendorRequired || v.isSample === 1 || (!!v.listedUntil && v.listedUntil > new Date());
const featuredSql = sql<boolean>`coalesce(${schema.vendors.featuredUntil} > now(), false)`;
const ratingSql = sql<string | null>`(select round(avg(r.rating)::numeric, 1)::text from vendor_reviews r where r.vendor_id = "vendors"."id" and r.status = 'visible')`;
const reviewCountSql = sql<number>`(select count(*)::int from vendor_reviews r where r.vendor_id = "vendors"."id" and r.status = 'visible')`;

/** Thrown for missing vendors AND vendors the actor may not see, so existence never leaks. */
export class VendorNotFoundError extends Error {}
export class VendorExistsError extends Error {}
export class VendorStateError extends Error {
  constructor(readonly reason: "photos" | "status" | "email") {
    super(reason);
  }
}
export class PhotoLimitError extends Error {}
export class ConsentRequiredError extends Error {}
export class QuoteExistsError extends Error {}

// ── Validation ────────────────────────────────────────────────────────────────

const optionalHandle = (pattern: RegExp) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?[^/]+\//i, "").replace(/\/+$/, ""))
    .refine((v) => v === "" || pattern.test(v))
    .transform((v) => v || null);

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d\s()-]{7,25}$/)
  .transform(normalizeEthiopianPhone);

export const vendorProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(VENDOR_CATEGORIES),
  cities: z.array(z.enum(VENDOR_CITIES)).min(1).max(VENDOR_CITIES.length),
  description: z.string().trim().max(2000).default(""),
  /** Whole birr from the form; stored in santim. Empty = "ask for a quote". */
  priceFromEtb: z.union([z.literal(""), z.coerce.number().int().min(0).max(10_000_000)]).transform((v) => (v === "" ? null : v)),
  phone: phoneSchema,
  telegram: optionalHandle(/^[A-Za-z][A-Za-z0-9_]{4,31}$/),
  instagram: optionalHandle(/^[A-Za-z0-9._]{1,30}$/),
  tiktok: optionalHandle(/^@?[A-Za-z0-9._]{2,24}$/),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v))
    .transform((v) => v || null),
  licenseNumber: z.string().trim().max(60).transform((v) => v || null),
  tin: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{10}$/.test(v))
    .transform((v) => v || null),
});
/** Raw form values; always validated with vendorProfileSchema inside the service. */
export type VendorProfileInput = Record<string, unknown>;

// ── Helpers ───────────────────────────────────────────────────────────────────

const variantKey = (prefix: string, w: number) => `${prefix}-${w}.webp`;

/** "Selam Decor & Events" → "selam-decor-events". Names in Ge'ez script fall back to "vendor-xxxx". */
export function vendorSlugBase(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

async function uniqueVendorSlug(name: string): Promise<string> {
  const base = vendorSlugBase(name);
  const root = base.length >= 3 ? base : "vendor";
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 && root !== "vendor" ? root : `${root}-${slugSuffix()}`;
    const [taken] = await db.select({ id: schema.vendors.id }).from(schema.vendors).where(eq(schema.vendors.slug, candidate)).limit(1);
    if (!taken) return candidate;
  }
  return `vendor-${slugSuffix(8)}`;
}

async function ownVendor(actor: Actor) {
  const [v] = await db.select().from(schema.vendors).where(eq(schema.vendors.ownerId, actor.id)).limit(1);
  return v ?? null;
}

async function requireOwnVendor(actor: Actor) {
  const v = await ownVendor(actor);
  if (!v) throw new VendorNotFoundError();
  return v;
}

async function photosOf(vendorId: string) {
  return db
    .select({ id: schema.vendorPhotos.id, width: schema.vendorPhotos.width, height: schema.vendorPhotos.height, sort: schema.vendorPhotos.sort })
    .from(schema.vendorPhotos)
    .where(eq(schema.vendorPhotos.vendorId, vendorId))
    .orderBy(asc(schema.vendorPhotos.sort), asc(schema.vendorPhotos.createdAt));
}

// ── Vendor owner ──────────────────────────────────────────────────────────────

export async function getMyVendor(actor: Actor) {
  const v = await ownVendor(actor);
  if (!v) return null;
  return { vendor: v, photos: await photosOf(v.id) };
}

export async function createVendor(actor: Actor, input: VendorProfileInput) {
  const data = vendorProfileSchema.parse(input);
  if (await ownVendor(actor)) throw new VendorExistsError();
  const id = newId();
  const slug = await uniqueVendorSlug(data.name);
  const { priceFromEtb, ...rest } = data;
  try {
    await db.insert(schema.vendors).values({ id, ownerId: actor.id, slug, ...rest, priceFromSantim: priceFromEtb === null ? null : priceFromEtb * 100 });
  } catch (e) {
    // Two tabs submitting at once: the unique owner index wins.
    if (String((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === "23505") throw new VendorExistsError();
    throw e;
  }
  return { id, slug };
}

/**
 * Edits go live straight away for approved vendors (an admin can suspend a listing that
 * changes into something it shouldn't be). A rejected vendor stays rejected until resubmitted.
 */
export async function updateVendor(actor: Actor, input: VendorProfileInput) {
  const v = await requireOwnVendor(actor);
  const data = vendorProfileSchema.parse(input);
  const { priceFromEtb, ...rest } = data;
  await db
    .update(schema.vendors)
    .set({ ...rest, priceFromSantim: priceFromEtb === null ? null : priceFromEtb * 100, updatedAt: new Date() })
    .where(eq(schema.vendors.id, v.id));
}

export async function submitVendorForReview(actor: Actor) {
  const v = await requireOwnVendor(actor);
  if (v.status !== "draft" && v.status !== "rejected") throw new VendorStateError("status");
  const photos = await photosOf(v.id);
  if (photos.length < MIN_PHOTOS_TO_SUBMIT) throw new VendorStateError("photos");
  // A confirmed email keeps throwaway sign-ups out of the review queue.
  const [owner] = await db.select({ verified: schema.users.emailVerifiedAt }).from(schema.users).where(eq(schema.users.id, actor.id)).limit(1);
  if (!owner?.verified) throw new VendorStateError("email");
  await db
    .update(schema.vendors)
    .set({ status: "pending", submittedAt: new Date(), reviewNote: null, updatedAt: new Date() })
    .where(eq(schema.vendors.id, v.id));
}

export async function addVendorPhoto(actor: Actor, file: Buffer, consent: boolean) {
  const v = await requireOwnVendor(actor);
  if (!consent) throw new ConsentRequiredError();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.vendorPhotos)
    .where(eq(schema.vendorPhotos.vendorId, v.id));
  if (count >= MAX_VENDOR_PHOTOS) throw new PhotoLimitError();

  const processed = await processPhoto(file, null);
  const id = newId();
  const prefix = `vendors/${v.id}/${id}`;
  await Promise.all(processed.variants.map((p) => storage().put(variantKey(prefix, p.width), p.data, "image/webp")));
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${schema.vendorPhotos.sort}), 0)::int` })
    .from(schema.vendorPhotos)
    .where(eq(schema.vendorPhotos.vendorId, v.id));
  await db.insert(schema.vendorPhotos).values({
    id,
    vendorId: v.id,
    storageKey: prefix,
    widths: [...PHOTO_WIDTHS],
    width: processed.width,
    height: processed.height,
    bytes: processed.variants.reduce((s, p) => s + p.data.byteLength, 0),
    sha256: createHash("sha256").update(file).digest("hex"),
    sort: count === 0 ? 0 : max + 1,
  });
  return { id, width: processed.width, height: processed.height };
}

export async function deleteVendorPhoto(actor: Actor, photoId: string) {
  if (!z.uuid().safeParse(photoId).success) throw new VendorNotFoundError();
  const v = await requireOwnVendor(actor);
  const [p] = await db
    .select({ storageKey: schema.vendorPhotos.storageKey, widths: schema.vendorPhotos.widths })
    .from(schema.vendorPhotos)
    .where(and(eq(schema.vendorPhotos.id, photoId), eq(schema.vendorPhotos.vendorId, v.id)))
    .limit(1);
  if (!p) throw new VendorNotFoundError();
  await db.delete(schema.vendorPhotos).where(eq(schema.vendorPhotos.id, photoId));
  await storage().deleteMany(p.widths.map((w) => variantKey(p.storageKey, w)));
}

export async function makeCoverPhoto(actor: Actor, photoId: string) {
  if (!z.uuid().safeParse(photoId).success) throw new VendorNotFoundError();
  const v = await requireOwnVendor(actor);
  const [{ min }] = await db
    .select({ min: sql<number>`coalesce(min(${schema.vendorPhotos.sort}), 0)::int` })
    .from(schema.vendorPhotos)
    .where(eq(schema.vendorPhotos.vendorId, v.id));
  const updated = await db
    .update(schema.vendorPhotos)
    .set({ sort: min - 1 })
    .where(and(eq(schema.vendorPhotos.id, photoId), eq(schema.vendorPhotos.vendorId, v.id)))
    .returning({ id: schema.vendorPhotos.id });
  if (updated.length === 0) throw new VendorNotFoundError();
}

/** Deep link that connects the vendor's Telegram chat: t.me/<bot>?start=<code>. */
export async function telegramConnectLink(actor: Actor): Promise<string | null> {
  if (!telegramEnabled()) return null;
  const v = await requireOwnVendor(actor);
  let code = v.telegramLinkCode;
  if (!code) {
    code = randomBytes(18).toString("base64url"); // Telegram allows [A-Za-z0-9_-], up to 64 chars
    await db.update(schema.vendors).set({ telegramLinkCode: code }).where(eq(schema.vendors.id, v.id));
  }
  return `https://t.me/${telegramBotUsername()}?start=${code}`;
}

export async function disconnectTelegram(actor: Actor) {
  const v = await requireOwnVendor(actor);
  await db.update(schema.vendors).set({ telegramChatId: null, telegramLinkCode: null }).where(eq(schema.vendors.id, v.id));
}

/** Called by the bot webhook for "/start <code>". Returns the vendor's name when linked. */
export async function linkTelegramChat(code: string, chatId: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(code)) return null;
  const rows = await db
    .update(schema.vendors)
    .set({ telegramChatId: chatId, telegramLinkCode: null, updatedAt: new Date() })
    .where(eq(schema.vendors.telegramLinkCode, code))
    .returning({ name: schema.vendors.name });
  return rows[0]?.name ?? null;
}

// ── Public directory ──────────────────────────────────────────────────────────

export type VendorCard = {
  id: string;
  slug: string;
  name: string;
  category: VendorCategory;
  cities: string[];
  priceFromSantim: number | null;
  coverId: string | null;
  isSample: number;
  featured: boolean;
  founding: number;
  rating: string | null;
  reviewCount: number;
};

const coverSql = sql<string | null>`(
  select vp.id from vendor_photos vp where vp.vendor_id = "vendors"."id" order by vp.sort, vp.created_at limit 1
)`;

export async function listApprovedVendors(filter: { category?: string; city?: string; date?: string } = {}): Promise<VendorCard[]> {
  const where = [eq(schema.vendors.status, "approved"), listedSql()];
  // "Free on my date": no busy mark on that day (a wedding date is a calendar day).
  if (filter.date && /^\d{4}-\d{2}-\d{2}$/.test(filter.date))
    where.push(sql`not exists (select 1 from vendor_busy_dates b where b.vendor_id = ${schema.vendors.id} and b.date = ${filter.date})`);
  if (filter.category && (VENDOR_CATEGORIES as readonly string[]).includes(filter.category)) where.push(eq(schema.vendors.category, filter.category));
  if (filter.city && isVendorCity(filter.city)) where.push(sql`${schema.vendors.cities} @> ${JSON.stringify([filter.city])}::jsonb`);
  const rows = await db
    .select({
      id: schema.vendors.id,
      slug: schema.vendors.slug,
      name: schema.vendors.name,
      category: schema.vendors.category,
      cities: schema.vendors.cities,
      priceFromSantim: schema.vendors.priceFromSantim,
      coverId: coverSql,
      isSample: schema.vendors.isSample,
      featured: featuredSql,
      founding: schema.vendors.founding,
      rating: ratingSql,
      reviewCount: reviewCountSql,
    })
    .from(schema.vendors)
    .where(and(...where))
    // Featured first, then real vendors; sample listings only fill the space after them.
    .orderBy(asc(schema.vendors.isSample), desc(featuredSql), desc(schema.vendors.approvedAt))
    .limit(120);
  return rows as VendorCard[];
}

/** Category → number of approved vendors, for the directory filter chips. */
export async function approvedCountsByCategory(): Promise<Record<string, number>> {
  const rows = await db
    .select({ category: schema.vendors.category, n: sql<number>`count(*)::int` })
    .from(schema.vendors)
    .where(and(eq(schema.vendors.status, "approved"), listedSql()))
    .groupBy(schema.vendors.category);
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

/** An approved vendor's public profile, or the owner's/admin's preview of any status. */
export async function getVendorProfile(slug: string, viewer: Actor | null) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const [v] = await db.select().from(schema.vendors).where(eq(schema.vendors.slug, slug)).limit(1);
  if (!v) return null;
  const isOwner = viewer?.id === v.ownerId;
  const isAdmin = viewer?.role === "admin";
  const live = v.status === "approved" && isListed(v);
  if (!live && !isOwner && !isAdmin) return null;
  // Only public fields leave this function: never license/TIN, Telegram chat or review notes.
  const pub = {
    id: v.id,
    slug: v.slug,
    name: v.name,
    category: v.category,
    cities: v.cities,
    description: v.description,
    priceFromSantim: v.priceFromSantim,
    phone: v.phone,
    telegram: v.telegram,
    instagram: v.instagram,
    tiktok: v.tiktok,
    website: v.website,
    status: v.status,
    isSample: v.isSample === 1,
    featured: !!v.featuredUntil && v.featuredUntil > new Date(),
    founding: v.founding === 1,
  };
  return { vendor: pub, photos: await photosOf(v.id), isOwner, preview: !live };
}

/** Serves a portfolio image: public once the vendor is approved, else owner/admin only. */
export async function readVendorPhoto(photoId: string, width: number, viewer: Actor | null) {
  if (!z.uuid().safeParse(photoId).success) return null;
  const [row] = await db
    .select({
      storageKey: schema.vendorPhotos.storageKey,
      widths: schema.vendorPhotos.widths,
      status: schema.vendors.status,
      ownerId: schema.vendors.ownerId,
    })
    .from(schema.vendorPhotos)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.vendorPhotos.vendorId))
    .where(eq(schema.vendorPhotos.id, photoId))
    .limit(1);
  if (!row) return null;
  const isPublic = row.status === "approved";
  if (!isPublic && viewer?.id !== row.ownerId && viewer?.role !== "admin") return null;
  const w = row.widths.includes(width) ? width : Math.max(...row.widths);
  const data = await storage().get(variantKey(row.storageKey, w));
  return data ? { data, isPublic } : null;
}

// ── Couples: shortlist and quote requests ─────────────────────────────────────

async function approvedVendorById(vendorId: string) {
  if (!z.uuid().safeParse(vendorId).success) throw new VendorNotFoundError();
  const [v] = await db.select().from(schema.vendors).where(and(eq(schema.vendors.id, vendorId), eq(schema.vendors.status, "approved"))).limit(1);
  // Sample listings (and lapsed ones) can't be saved, asked for quotes or booked.
  if (!v || v.isSample || !isListed(v)) throw new VendorNotFoundError();
  return v;
}

export async function shortlistVendor(actor: Actor, weddingId: string, vendorId: string) {
  await assertWeddingAccess(actor, weddingId, "editor");
  await approvedVendorById(vendorId);
  await db.insert(schema.weddingVendors).values({ weddingId, vendorId }).onConflictDoNothing();
}

export async function updateWeddingVendor(
  actor: Actor,
  weddingId: string,
  vendorId: string,
  change: { status: "shortlisted" | "booked" } | { showOnPage: boolean } | { remove: true },
) {
  await assertWeddingAccess(actor, weddingId, "editor");
  if (!z.uuid().safeParse(vendorId).success) throw new VendorNotFoundError();
  const key = and(eq(schema.weddingVendors.weddingId, weddingId), eq(schema.weddingVendors.vendorId, vendorId));
  if ("remove" in change) {
    await db.delete(schema.weddingVendors).where(key);
    return;
  }
  const set = "status" in change ? { status: change.status } : { showOnPage: change.showOnPage ? 1 : 0 };
  await db.update(schema.weddingVendors).set({ ...set, updatedAt: new Date() }).where(key);
}

/** The couple's vendor list for one wedding, with their quote request status per vendor. */
export async function listWeddingVendors(actor: Actor, weddingId: string) {
  await assertWeddingAccess(actor, weddingId, "viewer");
  return db
    .select({
      vendorId: schema.vendors.id,
      slug: schema.vendors.slug,
      name: schema.vendors.name,
      category: schema.vendors.category,
      phone: schema.vendors.phone,
      telegram: schema.vendors.telegram,
      vendorStatus: schema.vendors.status,
      status: schema.weddingVendors.status,
      showOnPage: schema.weddingVendors.showOnPage,
      coverId: coverSql,
      quoteStatus: schema.quoteRequests.status,
      quoteAt: schema.quoteRequests.createdAt,
    })
    .from(schema.weddingVendors)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.weddingVendors.vendorId))
    .leftJoin(
      schema.quoteRequests,
      and(eq(schema.quoteRequests.vendorId, schema.vendors.id), eq(schema.quoteRequests.weddingId, schema.weddingVendors.weddingId)),
    )
    .where(eq(schema.weddingVendors.weddingId, weddingId))
    .orderBy(desc(schema.weddingVendors.status), asc(schema.vendors.category), asc(schema.vendors.name));
}

/** Weddings the user can plan for, each with the vendor's state in it (for the profile page). */
export async function plannerContext(actor: Actor, vendorId: string) {
  const rows = await db
    .select({
      id: schema.weddings.id,
      config: schema.weddings.config,
      guestPeople: sql<number>`(select coalesce(sum(g.household_size), 0)::int from guests g where g.wedding_id = "weddings"."id")`,
      saved: sql<string | null>`(select wv.status::text from wedding_vendors wv where wv.wedding_id = "weddings"."id" and wv.vendor_id = ${vendorId})`,
      quoted: sql<string | null>`(select q.status::text from quote_requests q where q.wedding_id = "weddings"."id" and q.vendor_id = ${vendorId})`,
      busy: sql<boolean>`exists (select 1 from vendor_busy_dates b where b.vendor_id = ${vendorId} and b.date = "weddings"."config"->>'date')`,
    })
    .from(schema.weddingMembers)
    .innerJoin(schema.weddings, eq(schema.weddings.id, schema.weddingMembers.weddingId))
    .where(and(eq(schema.weddingMembers.userId, actor.id), inArray(schema.weddingMembers.role, ["owner", "editor"])))
    .orderBy(desc(schema.weddings.createdAt));
  return rows.map((r) => {
    const c = weddingConfigSchema.parse(r.config);
    return { id: r.id, couple: `${c.brideName} & ${c.groomName}`, date: c.date, guestPeople: r.guestPeople, saved: r.saved, quoted: r.quoted, busy: r.busy };
  });
}

export const quoteRequestSchema = z.object({
  weddingId: z.uuid(),
  vendorId: z.uuid(),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: phoneSchema,
  city: z.enum(VENDOR_CITIES),
  guestCount: z.coerce.number().int().min(1).max(5000),
  message: z.string().trim().max(1000).default(""),
});

export async function requestQuote(actor: Actor, input: z.input<typeof quoteRequestSchema>) {
  const data = quoteRequestSchema.parse(input);
  await assertWeddingAccess(actor, data.weddingId, "editor");
  const vendor = await approvedVendorById(data.vendorId);
  const [w] = await db.select({ config: schema.weddings.config }).from(schema.weddings).where(eq(schema.weddings.id, data.weddingId)).limit(1);
  const config = weddingConfigSchema.parse(w.config);
  const id = newId();
  const inserted = await db
    .insert(schema.quoteRequests)
    .values({
      id,
      vendorId: vendor.id,
      weddingId: data.weddingId,
      requestedBy: actor.id,
      contactName: data.contactName,
      contactPhone: data.contactPhone,
      eventDate: config.date,
      city: data.city,
      guestCount: data.guestCount,
      message: data.message,
    })
    .onConflictDoNothing()
    .returning({ id: schema.quoteRequests.id });
  if (inserted.length === 0) throw new QuoteExistsError();
  await db.insert(schema.weddingVendors).values({ weddingId: data.weddingId, vendorId: vendor.id }).onConflictDoNothing();

  if (vendor.telegramChatId) {
    const [owner] = await db.select({ locale: schema.users.locale }).from(schema.users).where(eq(schema.users.id, vendor.ownerId)).limit(1);
    const t = getTranslator(isLocale(owner?.locale) ? owner.locale : "en");
    const base = process.env.APP_URL ?? "http://localhost:3000";
    const text = [
      t("vendors.tgNewQuote", { name: vendor.name }),
      `${t("vendors.qDate")}: ${config.date}`,
      `${t("vendors.qCity")}: ${t(`vendors.city.${data.city}`)}`,
      `${t("vendors.qGuests")}: ${data.guestCount}`,
      `${t("vendors.qContact")}: ${data.contactName} · ${data.contactPhone}`,
      data.message ? `\n“${data.message}”` : "",
      `\n${base}/${owner?.locale === "am" ? "am" : "en"}/dashboard/business/requests`,
    ].join("\n");
    await sendTelegram(vendor.telegramChatId, text);
  }
  return { id };
}

export async function listQuotesForVendor(actor: Actor) {
  const v = await requireOwnVendor(actor);
  return db
    .select({
      id: schema.quoteRequests.id,
      contactName: schema.quoteRequests.contactName,
      contactPhone: schema.quoteRequests.contactPhone,
      eventDate: schema.quoteRequests.eventDate,
      city: schema.quoteRequests.city,
      guestCount: schema.quoteRequests.guestCount,
      message: schema.quoteRequests.message,
      status: schema.quoteRequests.status,
      createdAt: schema.quoteRequests.createdAt,
    })
    .from(schema.quoteRequests)
    .where(eq(schema.quoteRequests.vendorId, v.id))
    .orderBy(desc(schema.quoteRequests.createdAt))
    .limit(300);
}

export async function setQuoteStatus(actor: Actor, quoteId: string, status: "new" | "replied" | "booked" | "declined") {
  if (!z.uuid().safeParse(quoteId).success) throw new VendorNotFoundError();
  const v = await requireOwnVendor(actor);
  const rows = await db
    .update(schema.quoteRequests)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(schema.quoteRequests.id, quoteId), eq(schema.quoteRequests.vendorId, v.id)))
    .returning({ id: schema.quoteRequests.id, eventDate: schema.quoteRequests.eventDate });
  if (rows.length === 0) throw new VendorNotFoundError();
  await syncBookingDate(v.id, rows[0].eventDate, status === "booked");
}

/** Keeps the calendar in step when a quote is marked booked (or un-booked). */
async function syncBookingDate(vendorId: string, date: string, booked: boolean) {
  if (booked) {
    await db.insert(schema.vendorBusyDates).values({ vendorId, date, source: "booking" }).onConflictDoNothing();
    return;
  }
  // Only remove a mark the booking itself added, and only if no other booking holds that day.
  const [other] = await db
    .select({ id: schema.quoteRequests.id })
    .from(schema.quoteRequests)
    .where(and(eq(schema.quoteRequests.vendorId, vendorId), eq(schema.quoteRequests.eventDate, date), eq(schema.quoteRequests.status, "booked")))
    .limit(1);
  if (other) return;
  await db
    .delete(schema.vendorBusyDates)
    .where(and(eq(schema.vendorBusyDates.vendorId, vendorId), eq(schema.vendorBusyDates.date, date), eq(schema.vendorBusyDates.source, "booking")));
}

/** Booked vendors the couple chose to credit, for the published wedding page. */
export async function weddingCredits(weddingId: string) {
  return db
    .select({ slug: schema.vendors.slug, name: schema.vendors.name, category: schema.vendors.category })
    .from(schema.weddingVendors)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.weddingVendors.vendorId))
    .where(
      and(
        eq(schema.weddingVendors.weddingId, weddingId),
        eq(schema.weddingVendors.status, "booked"),
        eq(schema.weddingVendors.showOnPage, 1),
        eq(schema.vendors.status, "approved"),
        eq(schema.vendors.isSample, 0),
        listedSql(),
      ),
    )
    .orderBy(asc(schema.vendors.category), asc(schema.vendors.name));
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export async function listVendorsForAdmin(actor: Actor) {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  return db
    .select({
      vendor: schema.vendors,
      email: schema.users.email,
      photos: sql<number>`(select count(*)::int from vendor_photos vp where vp.vendor_id = "vendors"."id")`,
      quotes: sql<number>`(select count(*)::int from quote_requests q where q.vendor_id = "vendors"."id")`,
    })
    .from(schema.vendors)
    .innerJoin(schema.users, eq(schema.users.id, schema.vendors.ownerId))
    .orderBy(
      sql`case ${schema.vendors.status} when 'pending' then 0 when 'approved' then 1 when 'suspended' then 2 when 'rejected' then 3 else 4 end`,
      desc(schema.vendors.submittedAt),
    )
    .limit(500);
}

export async function reviewVendor(actor: Actor, vendorId: string, decision: "approve" | "reject" | "suspend", note = "") {
  if (actor.role !== "admin") throw new VendorNotFoundError();
  if (!z.uuid().safeParse(vendorId).success) throw new VendorNotFoundError();
  const [v] = await db
    .select({ status: schema.vendors.status, approvedAt: schema.vendors.approvedAt, listedUntil: schema.vendors.listedUntil })
    .from(schema.vendors)
    .where(eq(schema.vendors.id, vendorId))
    .limit(1);
  if (!v) throw new VendorNotFoundError();
  // First approval ever: the founding period (VENDOR_FOUNDING_DAYS) starts now.
  const { foundingDays } = billingConfig();
  const founding = decision === "approve" && !v.approvedAt && foundingDays > 0;
  const allowed = { approve: ["pending", "suspended", "rejected"], reject: ["pending"], suspend: ["approved"] }[decision];
  if (!allowed.includes(v.status)) throw new VendorStateError("status");
  const status = { approve: "approved", reject: "rejected", suspend: "suspended" }[decision] as "approved" | "rejected" | "suspended";
  await db
    .update(schema.vendors)
    .set({
      status,
      reviewNote: note.trim().slice(0, 500) || null,
      ...(status === "approved" ? { approvedAt: new Date() } : {}),
      ...(founding ? { founding: 1, listedUntil: new Date(Math.max(Date.now(), v.listedUntil?.getTime() ?? 0) + foundingDays * 86_400_000) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.vendors.id, vendorId));
  return status;
}

/** What the vendor's plan tab shows. */
export async function vendorPlanStatus(actor: Actor) {
  const v = await requireOwnVendor(actor);
  const now = new Date();
  return {
    required: billingConfig().vendorRequired,
    founding: v.founding === 1,
    listedUntil: v.listedUntil,
    featuredUntil: v.featuredUntil,
    listed: isListed(v),
    featured: !!v.featuredUntil && v.featuredUntil > now,
    status: v.status,
    isSample: v.isSample === 1,
  };
}
