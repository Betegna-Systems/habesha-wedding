import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import {
  EmailTakenError,
  createSession,
  deleteSession,
  getSessionUser,
  registerUser,
  verifyCredentials,
} from "@/modules/identity/service";
import {
  WeddingNotFoundError,
  createWedding,
  getPublishedWedding,
  getWeddingForActor,
  listWeddingsForUser,
  setPublished,
  updateWedding,
} from "@/modules/wedding/service";
import { getRsvpByToken, listRsvps, rsvpsToCsv, submitRsvp } from "@/modules/rsvp/service";

const unique = () => Math.random().toString(36).slice(2, 10);

beforeAll(async () => {
  await db.execute(sql`truncate users, sessions, weddings, wedding_members, guests, invitations, rsvps, messages, reports, media_assets, payments, orders, rate_limits, audit_logs cascade`);
});
afterAll(async () => {
  await db.$client.end();
});

describe("identity", () => {
  it("registers, rejects duplicate emails case-insensitively, and verifies passwords", async () => {
    const email = `hana-${unique()}@example.com`;
    const user = await registerUser({ fullName: "Hana T", email, password: "correct horse battery" });
    await expect(registerUser({ fullName: "X", email: email.toUpperCase(), password: "another password" })).rejects.toBeInstanceOf(EmailTakenError);
    expect(await verifyCredentials(email, "wrong password!")).toBeNull();
    expect((await verifyCredentials(email.toUpperCase(), "correct horse battery"))?.id).toBe(user.id);
  });

  it("stores only a hash of the session token and can revoke it", async () => {
    const user = await registerUser({ fullName: "S", email: `s-${unique()}@example.com`, password: "session password" });
    const { token } = await createSession(user.id, {});
    const rows = await db.execute<{ id_hash: string }>(sql`select id_hash from sessions where user_id = ${user.id}`);
    expect(rows[0].id_hash).not.toBe(token);
    expect((await getSessionUser(token))?.id).toBe(user.id);
    await deleteSession(token);
    expect(await getSessionUser(token)).toBeNull();
  });
});

describe("wedding access isolation", () => {
  let owner: { id: string; role: "couple" };
  let stranger: { id: string; role: "couple" };
  let weddingId: string;
  let slug: string;

  beforeAll(async () => {
    owner = { ...(await registerUser({ fullName: "Owner", email: `o-${unique()}@example.com`, password: "owner password" })), role: "couple" };
    stranger = { ...(await registerUser({ fullName: "Other", email: `x-${unique()}@example.com`, password: "other password" })), role: "couple" };
    ({ id: weddingId, slug } = await createWedding(owner, { brideName: "Hana", groomName: "Abel", date: "2027-01-23", templateKey: "habesha-gold" }));
  });

  it("generates a readable slug", () => {
    expect(slug).toMatch(/^hana-and-abel(-[a-z0-9]{4})?$/);
  });

  it("lets the owner read and update", async () => {
    const w = await getWeddingForActor(owner, weddingId, "editor");
    await updateWedding(owner, weddingId, { templateKey: "modern-minimal", defaultLocale: "am", config: { ...w.config, ceremonyVenue: "St. Gabriel" } });
    const again = await getWeddingForActor(owner, weddingId);
    expect(again.templateKey).toBe("modern-minimal");
    expect(again.config.ceremonyVenue).toBe("St. Gabriel");
    expect(again.startsAt?.toISOString()).toBe("2027-01-23T11:00:00.000Z");
  });

  it("hides the wedding from another couple on every path", async () => {
    await expect(getWeddingForActor(stranger, weddingId)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(updateWedding(stranger, weddingId, {})).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(setPublished(stranger, weddingId, true)).rejects.toBeInstanceOf(WeddingNotFoundError);
    await expect(listRsvps(stranger, weddingId)).rejects.toBeInstanceOf(WeddingNotFoundError);
    expect(await listWeddingsForUser(stranger)).toHaveLength(0);
  });

  it("treats malformed ids as not found rather than erroring", async () => {
    await expect(getWeddingForActor(owner, "not-a-uuid")).rejects.toBeInstanceOf(WeddingNotFoundError);
  });

  it("rejects an invalid config without saving any of it", async () => {
    const w = await getWeddingForActor(owner, weddingId);
    await expect(updateWedding(owner, weddingId, { templateKey: "habesha-gold", defaultLocale: "en", config: { ...w.config, brideName: "" } })).rejects.toThrow();
    expect((await getWeddingForActor(owner, weddingId)).templateKey).toBe("modern-minimal");
  });

  it("only shows published weddings publicly", async () => {
    expect(await getPublishedWedding(slug)).toBeNull();
    await setPublished(owner, weddingId, true);
    expect((await getPublishedWedding(slug))?.id).toBe(weddingId);
    await setPublished(owner, weddingId, false);
    expect(await getPublishedWedding(slug)).toBeNull();
  });
});

describe("rsvp", () => {
  it("creates with a capability token, updates only with that token, and summarises", async () => {
    const owner = { ...(await registerUser({ fullName: "R", email: `r-${unique()}@example.com`, password: "rsvp password" })), role: "couple" as const };
    const other = { ...(await registerUser({ fullName: "Q", email: `q-${unique()}@example.com`, password: "rsvp password" })), role: "couple" as const };
    const a = await createWedding(owner, { brideName: "A", groomName: "B", date: "2027-02-01", templateKey: "habesha-gold" });
    const b = await createWedding(other, { brideName: "C", groomName: "D", date: "2027-02-01", templateKey: "habesha-gold" });

    const first = await submitRsvp(a.id, { guestName: "Mekdes", status: "attending", attendeeCount: 3 });
    expect(first.updated).toBe(false);
    const again = await submitRsvp(a.id, { guestName: "Mekdes", status: "declined", attendeeCount: 3 }, first.token);
    expect(again.updated).toBe(true);
    expect((await getRsvpByToken(a.id, first.token))?.attendeeCount).toBe(0); // declined forces 0

    // A token from wedding A cannot touch wedding B: it creates a fresh RSVP instead.
    const cross = await submitRsvp(b.id, { guestName: "Intruder", status: "attending", attendeeCount: 1 }, first.token);
    expect(cross.updated).toBe(false);
    expect((await getRsvpByToken(a.id, first.token))?.guestName).toBe("Mekdes");

    await submitRsvp(a.id, { guestName: "Yonas", status: "attending", attendeeCount: 2 });
    await submitRsvp(a.id, { guestName: "Selam", status: "maybe", attendeeCount: 1 });
    const { summary, rows } = await listRsvps(owner, a.id);
    expect(summary).toEqual({ responses: 3, attendingPeople: 2, declined: 1, maybe: 1 });

    const csv = rsvpsToCsv(rows, ["Name", "Answer", "People", "With", "Message", "Phone", "Answered"]);
    expect(csv.startsWith("﻿Name,Answer")).toBe(true);
    expect(csv.split("\r\n")).toHaveLength(5);
  });

  it("neutralises spreadsheet formulas in CSV", () => {
    const csv = rsvpsToCsv(
      [{ id: "1", guestName: "=HYPERLINK(\"x\")", phone: null, status: "attending", attendeeCount: 1, companionNames: null, message: "a,b", updatedAt: new Date(0) }],
      ["Name", "Answer", "People", "With", "Message", "Phone", "Answered"],
    );
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"a,b"`);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit within a window", async () => {
    const key = `test:${unique()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(key, 3, 60));
    expect(results).toEqual([true, true, true, false]);
  });
});
