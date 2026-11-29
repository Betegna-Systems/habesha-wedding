"use server";

import { refresh } from "next/cache";
import { currentUser } from "@/modules/identity";
import { WeddingNotFoundError } from "@/modules/wedding/service";
import { audit } from "@/modules/audit";
import { GuestLimitError, addGuests, deleteGuest, guestInputSchema, regenerateInvitation } from "./service";
import { parseGuestPaste } from "./parse";

export type GuestFormState = { status: "idle" | "added" | "error"; added?: number; skipped?: number; error?: "invalid" | "limit" | "generic" };

async function actor() {
  const user = await currentUser();
  if (!user) throw new WeddingNotFoundError();
  return user;
}

export async function addGuestAction(_: GuestFormState, form: FormData): Promise<GuestFormState> {
  try {
    const user = await actor();
    const weddingId = String(form.get("weddingId") ?? "");
    const parsed = guestInputSchema.safeParse({
      name: form.get("name"),
      phone: form.get("phone") ?? "",
      householdSize: form.get("householdSize") || 1,
    });
    if (!parsed.success) return { status: "error", error: "invalid" };
    await addGuests(user, weddingId, [parsed.data]);
    refresh();
    return { status: "added", added: 1 };
  } catch (e) {
    return failure(e);
  }
}

export async function pasteGuestsAction(_: GuestFormState, form: FormData): Promise<GuestFormState> {
  try {
    const user = await actor();
    const weddingId = String(form.get("weddingId") ?? "");
    const { guests, skipped } = parseGuestPaste(String(form.get("list") ?? "").slice(0, 100_000));
    if (guests.length === 0) return { status: "error", error: "invalid", skipped };
    const added = await addGuests(user, weddingId, guests);
    await audit({ actorId: user.id, action: "guests.import", targetType: "wedding", targetId: weddingId, details: { added, skipped } });
    refresh();
    return { status: "added", added, skipped };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteGuestAction(guestId: string): Promise<{ ok: boolean }> {
  try {
    await deleteGuest(await actor(), guestId);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function regenerateInvitationAction(guestId: string): Promise<{ ok: boolean }> {
  try {
    await regenerateInvitation(await actor(), guestId);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function failure(e: unknown): GuestFormState {
  if (e instanceof GuestLimitError) return { status: "error", error: "limit" };
  if (!(e instanceof WeddingNotFoundError)) console.error(e);
  return { status: "error", error: "generic" };
}
