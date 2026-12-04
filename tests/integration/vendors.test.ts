import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";
import { registerUser } from "@/modules/identity/service";
import { createWedding, deleteWedding, WeddingNotFoundError } from "@/modules/wedding/service";
import { addGuests } from "@/modules/guest/service";
import {
  ConsentRequiredError,
  QuoteExistsError,
  VendorExistsError,
  VendorNotFoundError,
  VendorStateError,
  addVendorPhoto,
  createVendor,
  deleteVendorPhoto,
  getMyVendor,
  getVendorProfile,
  linkTelegramChat,
  listApprovedVendors,
  listQuotesForVendor,
  listWeddingVendors,
  makeCoverPhoto,
  plannerContext,
  readVendorPhoto,
  requestQuote,
  reviewVendor,
  setQuoteStatus,
  shortlistVendor,
  submitVendorForReview,
  telegramConnectLink,
  updateVendor,
  updateWeddingVendor,
  vendorSlugBase,
  weddingCredits,
} from "@/modules/vendor/service";

const u = () => Math.random().toString(36).slice(2, 10);
const user = async () => {
  const r = await registerUser({ fullName: "Vendor Owner", email: `v-${u()}@example.com`, password: "long enough pw" });
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, r.id));
  return { ...r, role: "couple" as const };
};
const jpeg = (color = "#7a1f3d") => sharp({ create: { width: 900, height: 700, channels: 3, background: color } }).jpeg().toBuffer();

const profile = (over: Record<string, unknown> = {}) => ({
  name: "Selam Decor & Events",
  category: "decor",
  cities: ["addis_ababa", "adama"],
  description: "Stage, table and car decor.",
  priceFromEtb: "40000",
  phone: "0911 223344",
  telegram: "@selamdecor",
  instagram: "https://instagram.com/selam.decor/",
  tiktok: "",
  website: "",
  licenseNumber: "AA/14/123456",
  tin: "0012345678",
  ...over,
});

let owner: Awaited<ReturnType<typeof user>>;
let couple: Awaited<ReturnType<typeof user>>;
let stranger: Awaited<ReturnType<typeof user>>;
let admin: Awaited<ReturnType<typeof user>>;
let vendorId: string;
let slug: string;
let weddingId: string;

beforeAll(async () => {
  [owner, couple, stranger, admin] = await Promise.all([user(), user(), user(), user()]);
  await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, admin.id));
  admin = { ...admin, role: "admin" as never };
  ({ id: weddingId } = await createWedding(couple, { brideName: "Hana", groomName: "Abel", date: "2027-03-14", templateKey: "habesha-gold" }));
});
afterAll(async () => db.$client.end());

describe("vendor listing", () => {
  it("makes readable slugs", () => {
    expect(vendorSlugBase("Selam Decor & Events")).toBe("selam-decor-events");
    expect(vendorSlugBase("ሰላም ማስዋቢያ")).toBe("");
  });

  it("validates and normalises the profile", async () => {
    await expect(createVendor(owner, profile({ category: "spaceships" }))).rejects.toThrow();
    await expect(createVendor(owner, profile({ cities: [] }))).rejects.toThrow();
    await expect(createVendor(owner, profile({ tin: "12" }))).rejects.toThrow();
    ({ id: vendorId, slug } = await createVendor(owner, profile()));
    const mine = await getMyVendor(owner);
    expect(mine?.vendor).toMatchObject({
      status: "draft",
      phone: "+251911223344",
      telegram: "selamdecor",
      instagram: "selam.decor",
      tiktok: null,
      priceFromSantim: 4_000_000,
    });
    expect(slug).toMatch(/^selam-decor-events/);
    await expect(createVendor(owner, profile({ name: "Second" }))).rejects.toBeInstanceOf(VendorExistsError);
  });

  it("keeps drafts private, and needs photos and consent before review", async () => {
    expect(await getVendorProfile(slug, null)).toBeNull();
    expect(await getVendorProfile(slug, stranger)).toBeNull();
    expect((await getVendorProfile(slug, owner))?.preview).toBe(true);

    await expect(addVendorPhoto(owner, await jpeg(), false)).rejects.toBeInstanceOf(ConsentRequiredError);
    await expect(addVendorPhoto(stranger, await jpeg(), true)).rejects.toBeInstanceOf(VendorNotFoundError);
    const a = await addVendorPhoto(owner, await jpeg("#111"), true);
    await expect(submitVendorForReview(owner)).rejects.toBeInstanceOf(VendorStateError);
    const b = await addVendorPhoto(owner, await jpeg("#222"), true);
    await addVendorPhoto(owner, await jpeg("#333"), true);

    // Draft photos: owner and admin only.
    expect(await readVendorPhoto(a.id, 600, null)).toBeNull();
    expect(await readVendorPhoto(a.id, 600, stranger)).toBeNull();
    expect((await readVendorPhoto(a.id, 600, owner))?.isPublic).toBe(false);
    expect(await readVendorPhoto(a.id, 600, admin)).not.toBeNull();

    await makeCoverPhoto(owner, b.id);
    expect((await getMyVendor(owner))?.photos[0].id).toBe(b.id);
    await expect(makeCoverPhoto(stranger, b.id)).rejects.toBeInstanceOf(VendorNotFoundError);

    await submitVendorForReview(owner);
    expect((await getMyVendor(owner))?.vendor.status).toBe("pending");
    await expect(submitVendorForReview(owner)).rejects.toBeInstanceOf(VendorStateError);
    expect(await listApprovedVendors()).not.toContainEqual(expect.objectContaining({ id: vendorId }));
  });

  it("only admins review; rejection carries a note; approval publishes", async () => {
    await expect(reviewVendor(owner, vendorId, "approve")).rejects.toBeInstanceOf(VendorNotFoundError);
    await reviewVendor(admin, vendorId, "reject", "Please add photos of a full stage.");
    const rejected = await getMyVendor(owner);
    expect(rejected?.vendor).toMatchObject({ status: "rejected", reviewNote: "Please add photos of a full stage." });
    await submitVendorForReview(owner);
    await reviewVendor(admin, vendorId, "approve");

    const pub = await getVendorProfile(slug, null);
    expect(pub?.preview).toBe(false);
    expect(pub?.vendor).not.toHaveProperty("licenseNumber");
    expect(pub?.vendor).not.toHaveProperty("tin");
    expect(pub?.vendor).not.toHaveProperty("telegramChatId");
    const photo = pub!.photos[0];
    expect((await readVendorPhoto(photo.id, 1200, null))?.isPublic).toBe(true);

    const list = await listApprovedVendors({ category: "decor", city: "adama" });
    expect(list).toContainEqual(expect.objectContaining({ id: vendorId, coverId: photo.id }));
    expect(await listApprovedVendors({ category: "decor", city: "gondar" })).not.toContainEqual(expect.objectContaining({ id: vendorId }));
    expect(await listApprovedVendors({ category: "cars" })).not.toContainEqual(expect.objectContaining({ id: vendorId }));
  });

  it("edits go live; photos are deleted from storage", async () => {
    await updateVendor(owner, profile({ description: "Now with flowers too." }));
    expect((await getVendorProfile(slug, null))?.vendor.description).toBe("Now with flowers too.");
    const extra = await addVendorPhoto(owner, await jpeg("#444"), true);
    await expect(deleteVendorPhoto(stranger, extra.id)).rejects.toBeInstanceOf(VendorNotFoundError);
    await deleteVendorPhoto(owner, extra.id);
    expect(await storage().get(`vendors/${vendorId}/${extra.id}-600.webp`)).toBeNull();
  });
});

describe("couples, shortlists and quotes", () => {
  it("shortlists only approved vendors, only for weddings you edit", async () => {
    await expect(shortlistVendor(stranger, weddingId, vendorId)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await shortlistVendor(couple, weddingId, vendorId);
    await shortlistVendor(couple, weddingId, vendorId); // idempotent
    const rows = await listWeddingVendors(couple, weddingId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ vendorId, status: "shortlisted", quoteStatus: null });
  });

  it("sends one quote request per wedding, with the wedding's date, and notifies Telegram", async () => {
    await addGuests(couple, weddingId, [
      { name: "A", phone: "", householdSize: 4 },
      { name: "B", phone: "", householdSize: 2 },
    ]);
    const ctx = await plannerContext(couple, vendorId);
    expect(ctx).toEqual([expect.objectContaining({ id: weddingId, guestPeople: 6, saved: "shortlisted", quoted: null })]);

    // Connect Telegram through the bot's /start link.
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:test");
    vi.stubEnv("TELEGRAM_BOT_USERNAME", "SelamtaBot");
    const link = await telegramConnectLink(owner);
    const code = new URL(link!).searchParams.get("start")!;
    expect(link).toMatch(/^https:\/\/t\.me\/SelamtaBot\?start=/);
    expect(await linkTelegramChat("not-a-real-code-12345", "999")).toBeNull();
    expect(await linkTelegramChat(code, "555")).toBe("Selam Decor & Events");
    expect(await linkTelegramChat(code, "666")).toBeNull(); // one-time code

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    const input = { weddingId, vendorId, contactName: "Hana", contactPhone: "0922 000111", city: "addis_ababa" as const, guestCount: 250, message: "Stage decor" };
    await expect(requestQuote(stranger, input)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await requestQuote(couple, input);
    await expect(requestQuote(couple, input)).rejects.toBeInstanceOf(QuoteExistsError);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe("https://api.telegram.org/bot123:test/sendMessage");
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body.chat_id).toBe("555");
    expect(body.text).toContain("2027-03-14");
    expect(body.text).toContain("+251922000111");
    fetchSpy.mockRestore();
    vi.unstubAllEnvs();

    const quotes = await listQuotesForVendor(owner);
    expect(quotes[0]).toMatchObject({ eventDate: "2027-03-14", guestCount: 250, contactPhone: "+251922000111", status: "new" });
    await expect(listQuotesForVendor(stranger)).rejects.toBeInstanceOf(VendorNotFoundError);
    await expect(setQuoteStatus(stranger, quotes[0].id, "replied")).rejects.toBeInstanceOf(VendorNotFoundError);
    await setQuoteStatus(owner, quotes[0].id, "replied");
    expect((await listWeddingVendors(couple, weddingId))[0].quoteStatus).toBe("replied");
  });

  it("credits booked vendors on the wedding page, unless hidden or no longer approved", async () => {
    expect(await weddingCredits(weddingId)).toEqual([]);
    await updateWeddingVendor(couple, weddingId, vendorId, { status: "booked" });
    expect(await weddingCredits(weddingId)).toEqual([{ slug, name: "Selam Decor & Events", category: "decor" }]);
    await updateWeddingVendor(couple, weddingId, vendorId, { showOnPage: false });
    expect(await weddingCredits(weddingId)).toEqual([]);
    await updateWeddingVendor(couple, weddingId, vendorId, { showOnPage: true });

    await reviewVendor(admin, vendorId, "suspend", "Complaint under review");
    expect(await weddingCredits(weddingId)).toEqual([]);
    expect(await getVendorProfile(slug, null)).toBeNull();
    await expect(shortlistVendor(couple, weddingId, vendorId)).rejects.toBeInstanceOf(VendorNotFoundError);
    await reviewVendor(admin, vendorId, "approve");
    expect(await weddingCredits(weddingId)).toHaveLength(1);

    await expect(updateWeddingVendor(stranger, weddingId, vendorId, { remove: true })).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("deleting a wedding removes its quote requests and shortlist", async () => {
    await deleteWedding(couple, weddingId);
    expect(await listQuotesForVendor(owner)).toEqual([]);
  });
});
