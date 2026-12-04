import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { registerUser } from "@/modules/identity/service";
import { createWedding, getWeddingForActor } from "@/modules/wedding/service";
import { BillingError, createVendorOrder, reviewManualPayment, submitManualReference, listPlans } from "@/modules/billing/service";
import {
  VendorNotFoundError,
  addVendorPhoto,
  createVendor,
  getVendorProfile,
  listApprovedVendors,
  listQuotesForVendor,
  plannerContext,
  requestQuote,
  reviewVendor,
  setQuoteStatus,
  shortlistVendor,
  submitVendorForReview,
  updateWeddingVendor,
  vendorPlanStatus,
} from "@/modules/vendor/service";
import { ReviewNotAllowedError, createReview, listReviewsForAdmin, publicReviews, replyToReview, reportReview, reviewsForVendor, setReviewStatus } from "@/modules/vendor/reviews";
import { busyDates, toggleBusyDate } from "@/modules/vendor/calendar";

const u = () => Math.random().toString(36).slice(2, 10);
const mk = async (name = "Test User") => {
  const r = await registerUser({ fullName: name, email: `pb-${u()}@example.com`, password: "long enough pw" });
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, r.id));
  return { ...r, role: "couple" as const };
};
const jpeg = () => sharp({ create: { width: 800, height: 600, channels: 3, background: "#7a1f3d" } }).jpeg().toBuffer();
const DAY = 86_400_000;

let admin: Awaited<ReturnType<typeof mk>>;
async function approvedVendor(name: string, category = "cars") {
  const owner = await mk(`${name} Owner`);
  const { id, slug } = await createVendor(owner, { name, category, cities: ["addis_ababa"], description: "", priceFromEtb: "", phone: "0911000000", telegram: "", instagram: "", tiktok: "", website: "", licenseNumber: "", tin: "" });
  for (let i = 0; i < 3; i++) await addVendorPhoto(owner, await jpeg(), true);
  await submitVendorForReview(owner);
  await reviewVendor(admin, id, "approve");
  return { owner, id, slug };
}

beforeAll(async () => {
  admin = await mk("Admin");
  await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, admin.id));
  admin = { ...admin, role: "admin" as never };
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.$client.end();
});

describe("vendor plans", () => {
  it("first approval starts a founding period; re-approval doesn't restart it", async () => {
    const v = await approvedVendor(`Founding Cars ${u()}`);
    const s = await vendorPlanStatus(v.owner);
    expect(s.founding).toBe(true);
    expect(s.listedUntil!.getTime()).toBeGreaterThan(Date.now() + 89 * DAY);
    await reviewVendor(admin, v.id, "suspend", "check");
    await reviewVendor(admin, v.id, "approve");
    expect((await vendorPlanStatus(v.owner)).listedUntil!.getTime()).toBe(s.listedUntil!.getTime());
  });

  it("hides lapsed listings only when vendor payments are required", async () => {
    const v = await approvedVendor(`Lapsed Cars ${u()}`);
    await db.update(schema.vendors).set({ listedUntil: new Date(Date.now() - DAY) }).where(eq(schema.vendors.id, v.id));
    expect(await listApprovedVendors({ category: "cars" })).toContainEqual(expect.objectContaining({ id: v.id }));
    vi.stubEnv("VENDOR_PAYMENTS_REQUIRED", "true");
    expect(await listApprovedVendors({ category: "cars" })).not.toContainEqual(expect.objectContaining({ id: v.id }));
    expect(await getVendorProfile(v.slug, null)).toBeNull();
    expect((await getVendorProfile(v.slug, v.owner))?.preview).toBe(true); // the owner still sees it
    expect((await vendorPlanStatus(v.owner)).listed).toBe(false);
    vi.unstubAllEnvs();
  });

  it("vendor orders: only own approved listing, only vendor plans; paying Featured extends listing and featuring", async () => {
    vi.stubEnv("MANUAL_PAYMENT_TELEBIRR", "0911000000");
    const plans = await listPlans({ audience: "vendor" });
    expect(plans.map((p) => p.code)).toEqual(["vendor_standard", "vendor_featured"]);
    expect((await listPlans()).every((p) => p.audience === "wedding")).toBe(true);

    const v = await approvedVendor(`Featured Cars ${u()}`);
    const before = (await vendorPlanStatus(v.owner)).listedUntil!.getTime();
    await expect(createVendorOrder(v.owner, { planCode: "celebration", method: "manual" })).rejects.toBeInstanceOf(BillingError);
    const stranger = await mk();
    await expect(createVendorOrder(stranger, { planCode: "vendor_featured", method: "manual" })).rejects.toBeInstanceOf(BillingError);

    const order = await createVendorOrder(v.owner, { planCode: "vendor_featured", method: "manual" });
    expect(order).toMatchObject({ vendorId: v.id, amountSantim: 150000 });
    await submitManualReference(v.owner, order.id, `TB${u().toUpperCase()}X`);
    await reviewManualPayment(admin, order.id, true);
    const after = await vendorPlanStatus(v.owner);
    expect(after.featured).toBe(true);
    expect(after.listedUntil!.getTime()).toBeGreaterThanOrEqual(before + 30 * DAY - 1000); // stacked on the founding time
    const list = await listApprovedVendors({ category: "cars" });
    expect(list[0]).toMatchObject({ id: v.id, featured: true }); // featured first
    vi.unstubAllEnvs();
  });
});

describe("reviews and calendar", () => {
  it("only a couple who booked can review, after the wedding date, once; vendor replies once; admin moderates", async () => {
    const v = await approvedVendor(`Review Photo ${u()}`, "photo_video");
    const couple = { ...(await mk("Hana Tesfaye")) };
    const { id: weddingId } = await createWedding(couple, { brideName: "Hana", groomName: "Abel", date: "2027-06-12", templateKey: "habesha-gold" });
    const review = { weddingId, vendorId: v.id, rating: 5, body: "Wonderful photos, on time and kind." };

    await shortlistVendor(couple, weddingId, v.id);
    await expect(createReview(couple, review)).rejects.toMatchObject({ reason: "notBooked" });
    await updateWeddingVendor(couple, weddingId, v.id, { status: "booked" });
    await expect(createReview(couple, review)).rejects.toMatchObject({ reason: "tooEarly" });

    // The wedding has happened.
    const w = await getWeddingForActor(couple, weddingId, "editor");
    await db.update(schema.weddings).set({ config: { ...w.config, date: "2025-01-18" } }).where(eq(schema.weddings.id, weddingId));
    await expect(createReview(couple, { ...review, body: "short" })).rejects.toThrow();
    await createReview(couple, review);
    await expect(createReview(couple, review)).rejects.toBeInstanceOf(ReviewNotAllowedError);

    const pub = await publicReviews(v.id);
    expect(pub).toMatchObject({ count: 1, average: 5 });
    expect(pub.reviews[0]).toMatchObject({ authorName: "Hana", weddingMonth: "2025-01" });
    expect((await listApprovedVendors({ category: "photo_video" })).find((x) => x.id === v.id)).toMatchObject({ rating: "5.0", reviewCount: 1 });

    const [mine] = await reviewsForVendor(v.owner);
    const stranger = await mk();
    await expect(replyToReview(stranger, mine.id, "Thanks!")).rejects.toBeInstanceOf(VendorNotFoundError);
    await replyToReview(v.owner, mine.id, "Thank you, it was an honour!");
    await expect(replyToReview(v.owner, mine.id, "Again")).rejects.toBeInstanceOf(VendorNotFoundError);
    expect((await publicReviews(v.id)).reviews[0].vendorReply).toBe("Thank you, it was an honour!");

    await reportReview(v.owner, mine.id, "Wrong wedding");
    const queue = await listReviewsForAdmin(admin);
    expect(queue[0].review).toMatchObject({ id: mine.id, reportReason: "Wrong wedding" });
    await expect(setReviewStatus(v.owner, mine.id, "hidden")).rejects.toBeInstanceOf(VendorNotFoundError);
    await setReviewStatus(admin, mine.id, "hidden");
    expect(await publicReviews(v.id)).toMatchObject({ count: 0, average: null });
  });

  it("busy dates: manual toggles, booked quotes block the day, directory date filter, planner shows it", async () => {
    const v = await approvedVendor(`Calendar Decor ${u()}`, "decor");
    await toggleBusyDate(v.owner, "2027-09-11");
    expect(await busyDates(v.owner, "2027-09-01", "2027-09-30")).toEqual([{ date: "2027-09-11", source: "manual" }]);
    expect(await toggleBusyDate(v.owner, "2027-09-11")).toBe(false);
    await expect(toggleBusyDate(v.owner, "2027-13-01")).rejects.toThrow();

    const couple = await mk("Saba Kebede");
    const { id: weddingId } = await createWedding(couple, { brideName: "Saba", groomName: "Yonas", date: "2027-10-02", templateKey: "habesha-gold" });
    await requestQuote(couple, { weddingId, vendorId: v.id, contactName: "Saba", contactPhone: "0922000000", city: "addis_ababa", guestCount: 200 });
    const [q] = await listQuotesForVendor(v.owner);
    expect((await plannerContext(couple, v.id))[0].busy).toBe(false);

    await setQuoteStatus(v.owner, q.id, "booked");
    expect(await busyDates(v.owner, "2027-10-01", "2027-10-31")).toEqual([{ date: "2027-10-02", source: "booking" }]);
    expect((await plannerContext(couple, v.id))[0].busy).toBe(true);
    expect(await listApprovedVendors({ category: "decor", date: "2027-10-02" })).not.toContainEqual(expect.objectContaining({ id: v.id }));
    expect(await listApprovedVendors({ category: "decor", date: "2027-10-03" })).toContainEqual(expect.objectContaining({ id: v.id }));

    await setQuoteStatus(v.owner, q.id, "replied"); // un-booked → the booking mark goes
    expect(await busyDates(v.owner, "2027-10-01", "2027-10-31")).toEqual([]);
  });
});
