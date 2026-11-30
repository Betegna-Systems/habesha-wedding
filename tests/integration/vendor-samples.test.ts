import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";
import { registerUser } from "@/modules/identity/service";
import { createWedding } from "@/modules/wedding/service";
import { VendorNotFoundError, getVendorProfile, listApprovedVendors, requestQuote, shortlistVendor } from "@/modules/vendor/service";
import { SAMPLE_VENDORS, addSampleVendors, removeSampleVendors, sampleArtwork } from "@/modules/vendor/samples";
import { VENDOR_CATEGORIES } from "@/modules/vendor/catalog";

const u = () => Math.random().toString(36).slice(2, 10);
let admin: { id: string; role: "admin" };
let couple: Awaited<ReturnType<typeof registerUser>> & { role: "couple" };

beforeAll(async () => {
  const a = await registerUser({ fullName: "Admin", email: `sa-${u()}@example.com`, password: "long enough pw" });
  await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, a.id));
  admin = { ...a, role: "admin" } as never;
  couple = { ...(await registerUser({ fullName: "Couple", email: `sc-${u()}@example.com`, password: "long enough pw" })), role: "couple" };
  await removeSampleVendors(admin); // clean slate if a previous run left some
});
afterAll(async () => db.$client.end());

describe("sample vendors", () => {
  it("covers every category and draws artwork without fonts", async () => {
    expect(new Set(SAMPLE_VENDORS.map((s) => s.category))).toEqual(new Set(VENDOR_CATEGORIES));
    const img = await sampleArtwork("cars", 2);
    expect(img.subarray(0, 2).toString("hex")).toBe("ffd8"); // JPEG
  });

  it("only admins add them; adding twice is a no-op", { timeout: 120_000 }, async () => {
    await expect(addSampleVendors({ ...couple })).rejects.toBeInstanceOf(VendorNotFoundError);
    expect(await addSampleVendors(admin)).toBe(SAMPLE_VENDORS.length);
    expect(await addSampleVendors(admin)).toBe(0);
  });

  it("are listed, badged, take no quotes, and never appear before real vendors", async () => {
    const list = await listApprovedVendors();
    const samples = list.filter((v) => v.isSample);
    expect(samples).toHaveLength(SAMPLE_VENDORS.length);
    expect(samples.every((s) => s.coverId)).toBe(true);
    const firstSample = list.findIndex((v) => v.isSample);
    expect(list.slice(firstSample).every((v) => v.isSample)).toBe(true);

    const decor = samples.find((s) => s.name === "Sample Decor House")!;
    const profile = await getVendorProfile(decor.slug, null);
    expect(profile?.vendor.isSample).toBe(true);
    expect(profile?.photos).toHaveLength(3);

    const { id: weddingId } = await createWedding(couple, { brideName: "A", groomName: "B", date: "2027-01-01", templateKey: "habesha-gold" });
    await expect(shortlistVendor(couple, weddingId, decor.id)).rejects.toBeInstanceOf(VendorNotFoundError);
    await expect(
      requestQuote(couple, { weddingId, vendorId: decor.id, contactName: "Abebe", contactPhone: "0911000000", city: "addis_ababa", guestCount: 100 }),
    ).rejects.toBeInstanceOf(VendorNotFoundError);
  });

  it("removal deletes the listings, accounts and image files", async () => {
    const [one] = (await listApprovedVendors()).filter((v) => v.isSample);
    const [photo] = await db.select().from(schema.vendorPhotos).where(eq(schema.vendorPhotos.id, one.coverId!));
    expect(await removeSampleVendors(admin)).toBe(SAMPLE_VENDORS.length);
    expect((await listApprovedVendors()).filter((v) => v.isSample)).toEqual([]);
    expect(await storage().get(`${photo.storageKey}-600.webp`)).toBeNull();
    const left = await db.select().from(schema.users).where(eq(schema.users.email, "sample-vendor-decor@samples.invalid"));
    expect(left).toEqual([]);
  });
});
