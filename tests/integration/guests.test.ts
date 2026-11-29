import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { registerUser } from "@/modules/identity/service";
import { createWedding, setPublished, WeddingNotFoundError } from "@/modules/wedding/service";
import { addGuests, deleteGuest, guestIdForInvitation, listGuests, openInvitation, regenerateInvitation } from "@/modules/guest/service";
import { listRsvps, submitRsvp } from "@/modules/rsvp/service";

const u = () => Math.random().toString(36).slice(2, 10);
const couple = async () => ({ ...(await registerUser({ fullName: "C", email: `c-${u()}@example.com`, password: "long enough pw" })), role: "couple" as const });

let owner: Awaited<ReturnType<typeof couple>>;
let stranger: Awaited<ReturnType<typeof couple>>;
let weddingId: string;

beforeAll(async () => {
  owner = await couple();
  stranger = await couple();
  ({ id: weddingId } = await createWedding(owner, { brideName: "Hana", groomName: "Abel", date: "2027-01-23", templateKey: "habesha-gold" }));
});
afterAll(async () => {
  await db.$client.end();
});

describe("guests and personal invitations", () => {
  it("adds guests with unique links and normalised phones", async () => {
    await addGuests(owner, weddingId, [
      { name: "Abebe", phone: "0911 223344", householdSize: 3 },
      { name: "ሰላም", phone: "", householdSize: 1 },
    ]);
    const list = await listGuests(owner, weddingId);
    expect(list.map((g) => g.name)).toEqual(["Abebe", "ሰላም"]);
    expect(list[0].phone).toBe("+251911223344");
    expect(new Set(list.map((g) => g.token)).size).toBe(2);
    expect(list[0].token).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("keeps guest lists private to the wedding's members", async () => {
    await expect(listGuests(stranger, weddingId)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(addGuests(stranger, weddingId, [{ name: "X" }])).rejects.toBeInstanceOf(WeddingNotFoundError);
    const [g] = await listGuests(owner, weddingId);
    await expect(deleteGuest(stranger, g.id)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(regenerateInvitation(stranger, g.id)).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("only opens links for published weddings, and records the first open", async () => {
    const [g] = await listGuests(owner, weddingId);
    expect(await openInvitation(g.token!)).toBeNull();
    await setPublished(owner, weddingId, true);
    const inv = await openInvitation(g.token!);
    expect(inv?.guestName).toBe("Abebe");
    expect((await listGuests(owner, weddingId))[0].firstOpenedAt).toBeInstanceOf(Date);
    expect(await openInvitation("not-a-real-token-123")).toBeNull();
  });

  it("revokes the old link when a new one is issued", async () => {
    const [before] = await listGuests(owner, weddingId);
    await regenerateInvitation(owner, before.id);
    const [after] = await listGuests(owner, weddingId);
    expect(after.token).not.toBe(before.token);
    expect(await openInvitation(before.token!)).toBeNull();
    expect((await openInvitation(after.token!))?.guestId).toBe(before.id);
  });

  it("records one RSVP per guest and rejects tokens from other weddings", async () => {
    const [g] = await listGuests(owner, weddingId);
    const guestId = await guestIdForInvitation(g.token!, weddingId);
    expect(guestId).toBe(g.id);
    await submitRsvp(weddingId, { guestName: "Abebe", status: "attending", attendeeCount: 3 }, undefined, guestId!);
    await submitRsvp(weddingId, { guestName: "Abebe K", status: "attending", attendeeCount: 2 }, undefined, guestId!);
    const { rows } = await listRsvps(owner, weddingId);
    expect(rows).toHaveLength(1);
    expect(rows[0].attendeeCount).toBe(2);
    expect((await listGuests(owner, weddingId))[0].rsvpStatus).toBe("attending");

    const other = await createWedding(stranger, { brideName: "A", groomName: "B", date: "2027-03-01", templateKey: "habesha-gold" });
    expect(await guestIdForInvitation(g.token!, other.id)).toBeNull();
  });

  it("removes a guest and their link but keeps their RSVP", async () => {
    const [g] = await listGuests(owner, weddingId);
    await deleteGuest(owner, g.id);
    expect(await openInvitation(g.token!)).toBeNull();
    expect((await listRsvps(owner, weddingId)).rows).toHaveLength(1);
  });
});
