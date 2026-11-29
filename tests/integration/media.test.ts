import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { registerUser } from "@/modules/identity/service";
import { createWedding, deleteWedding, getWeddingForActor, setPublished, WeddingNotFoundError } from "@/modules/wedding/service";
import { ConsentRequiredError, readMedia, removeCouplePhoto, setCouplePhoto } from "@/modules/media/service";

const u = () => Math.random().toString(36).slice(2, 10);
const couple = async () => ({ ...(await registerUser({ fullName: "C", email: `m-${u()}@example.com`, password: "long enough pw" })), role: "couple" as const });
const jpeg = () => sharp({ create: { width: 1000, height: 1250, channels: 3, background: "#a0522d" } }).jpeg().toBuffer();

let owner: Awaited<ReturnType<typeof couple>>;
let stranger: Awaited<ReturnType<typeof couple>>;
let weddingId: string;
beforeAll(async () => {
  owner = await couple();
  stranger = await couple();
  ({ id: weddingId } = await createWedding(owner, { brideName: "Hana", groomName: "Abel", date: "2027-01-23", templateKey: "habesha-gold" }));
});
afterAll(async () => db.$client.end());

describe("couple photo", () => {
  it("requires consent and membership", async () => {
    await expect(setCouplePhoto(owner, weddingId, await jpeg(), null, false)).rejects.toBeInstanceOf(ConsentRequiredError);
    await expect(setCouplePhoto(stranger, weddingId, await jpeg(), null, true)).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("stores the photo on the wedding and hides drafts from the public", async () => {
    const { id } = await setCouplePhoto(owner, weddingId, await jpeg(), null, true);
    expect((await getWeddingForActor(owner, weddingId)).config.photoId).toBe(id);
    expect(await readMedia(id, 600, null)).toBeNull();
    expect(await readMedia(id, 600, stranger)).toBeNull();
    const own = await readMedia(id, 600, owner);
    expect(own?.isPublic).toBe(false);
    expect((await sharp(own!.data).metadata()).width).toBe(600);

    await setPublished(owner, weddingId, true);
    expect((await readMedia(id, 1200, null))?.isPublic).toBe(true);
  });

  it("deletes the old files when the photo is replaced or removed", async () => {
    const first = (await getWeddingForActor(owner, weddingId)).config.photoId;
    const { id: second } = await setCouplePhoto(owner, weddingId, await jpeg(), { x: 0, y: 0, width: 800, height: 1000 }, true);
    expect(await readMedia(first, 600, owner)).toBeNull();
    expect(await storage().get(`weddings/${weddingId}/${first}-600.webp`)).toBeNull();
    await removeCouplePhoto(owner, weddingId);
    expect((await getWeddingForActor(owner, weddingId)).config.photoId).toBe("");
    expect(await readMedia(second, 600, owner)).toBeNull();
  });
});

describe("deleting a wedding", () => {
  it("removes it and its files; strangers can't", async () => {
    const { id } = await createWedding(owner, { brideName: "To", groomName: "Delete", date: "2027-02-02", templateKey: "habesha-gold" });
    const { id: photoId } = await setCouplePhoto(owner, id, await jpeg(), null, true);
    await expect(deleteWedding(stranger, id)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await deleteWedding(owner, id);
    await expect(getWeddingForActor(owner, id)).rejects.toBeInstanceOf(WeddingNotFoundError);
    expect(await storage().get(`weddings/${id}/${photoId}-600.webp`)).toBeNull();
  });
});
