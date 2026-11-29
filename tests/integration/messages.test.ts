import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { db } from "@/lib/db";
import { registerUser } from "@/modules/identity/service";
import { createWedding, setPublished, WeddingNotFoundError } from "@/modules/wedding/service";
import { addGuests, listGuests } from "@/modules/guest/service";
import { readMedia } from "@/modules/media/service";
import {
  ConsentRequiredError,
  deleteMessage,
  listMessages,
  moderateMessage,
  pendingCounts,
  publicWall,
  reportMessage,
  submitMessage,
} from "@/modules/message/service";

const u = () => Math.random().toString(36).slice(2, 10);
const couple = async () => ({ ...(await registerUser({ fullName: "C", email: `w-${u()}@example.com`, password: "long enough pw" })), role: "couple" as const });
const photo = () => sharp({ create: { width: 800, height: 800, channels: 3, background: "#7b4" } }).jpeg().toBuffer();

let owner: Awaited<ReturnType<typeof couple>>;
let stranger: Awaited<ReturnType<typeof couple>>;
let weddingId: string;
let slug: string;
beforeAll(async () => {
  owner = await couple();
  stranger = await couple();
  ({ id: weddingId, slug } = await createWedding(owner, { brideName: "Hana", groomName: "Abel", date: "2027-01-23", templateKey: "habesha-gold" }));
});
afterAll(async () => db.$client.end());

const card = (over: Record<string, string> = {}) => ({ kind: "card" as const, senderName: "Mekdes", body: "Congratulations!", cardTemplateKey: "habesha", visibility: "public" as const, locale: "en", ...over });

describe("cards and wishes", () => {
  it("can't be sent to an unpublished wedding", async () => {
    await expect(submitMessage(slug, card())).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("are pending until approved, and only public ones reach the wall", async () => {
    await setPublished(owner, weddingId, true);
    const pub = await submitMessage(slug, card());
    const priv = await submitMessage(slug, card({ visibility: "private", senderName: "Aunt" }));
    const wish = await submitMessage(slug, { kind: "wish", senderName: "Yonas", body: "መልካም ጋብቻ!", visibility: "public", locale: "am" });
    expect(await publicWall(weddingId)).toHaveLength(0);
    expect((await pendingCounts([weddingId]))[weddingId]).toBe(3);

    for (const m of [pub, priv, wish]) await moderateMessage(owner, m.id, "approve");
    const wall = await publicWall(weddingId);
    expect(wall.map((m) => m.senderName).sort()).toEqual(["Mekdes", "Yonas"]);
    expect(wall.find((m) => m.senderName === "Aunt")).toBeUndefined();

    await moderateMessage(owner, pub.id, "hide");
    expect((await publicWall(weddingId)).map((m) => m.senderName)).toEqual(["Yonas"]);
  });

  it("rejects bad input", async () => {
    await expect(submitMessage(slug, card({ cardTemplateKey: "nope" }))).rejects.toThrow();
    await expect(submitMessage(slug, card({ body: "x".repeat(601) }))).rejects.toThrow();
    await expect(submitMessage(slug, card({ senderName: "  " }))).rejects.toThrow();
  });

  it("keeps the inbox and moderation to the couple", async () => {
    await expect(listMessages(stranger, weddingId)).rejects.toBeInstanceOf(WeddingNotFoundError);
    const [m] = await listMessages(owner, weddingId);
    await expect(moderateMessage(stranger, m.id, "approve")).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(deleteMessage(stranger, m.id)).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("links a card to the guest when sent from a personal link", async () => {
    await addGuests(owner, weddingId, [{ name: "Selam" }]);
    const [g] = await listGuests(owner, weddingId);
    const { id } = await submitMessage(slug, card({ senderName: "Selam" }), { inviteToken: g.token! });
    const [row] = await db.execute<{ guest_id: string }>(`select guest_id from messages where id = '${id}'` as never);
    expect(row.guest_id).toBe(g.id);
  });

  it("keeps a guest's card photo private until that card is approved as public", async () => {
    await expect(submitMessage(slug, card(), { photo: await photo(), photoConsent: false })).rejects.toBeInstanceOf(ConsentRequiredError);
    const { id } = await submitMessage(slug, card({ senderName: "Photo friend" }), { photo: await photo(), photoConsent: true });
    const [m] = (await listMessages(owner, weddingId)).filter((x) => x.id === id);
    expect(m.photoAssetId).toBeTruthy();
    expect(await readMedia(m.photoAssetId!, 600, null)).toBeNull();
    expect(await readMedia(m.photoAssetId!, 600, owner)).not.toBeNull();
    await moderateMessage(owner, id, "approve");
    expect((await readMedia(m.photoAssetId!, 600, null))?.isPublic).toBe(true);
    await deleteMessage(owner, id);
    expect(await readMedia(m.photoAssetId!, 600, owner)).toBeNull();
  });

  it("accepts reports only for messages on the public wall", async () => {
    const wall = await publicWall(weddingId);
    expect(await reportMessage(wall[0].id, "spam")).toBe(true);
    const all = await listMessages(owner, weddingId);
    expect(all.find((m) => m.id === wall[0].id)?.openReports).toBe(1);
    const privateOne = all.find((m) => m.visibility === "private")!;
    expect(await reportMessage(privateOne.id, "spam")).toBe(false);
    // Hiding resolves open reports.
    await moderateMessage(owner, wall[0].id, "hide");
    expect((await listMessages(owner, weddingId)).find((m) => m.id === wall[0].id)?.openReports).toBe(0);
  });
});
