"use server";

import { cookies } from "next/headers";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { getPublishedWedding } from "@/modules/wedding/service";
import { guestIdForInvitation } from "@/modules/guest/service";
import { rsvpCookieName } from "./cookie";
import { rsvpInputSchema, submitRsvp } from "./service";

export type RsvpState = {
  status: "idle" | "saved" | "error";
  error?: "rateLimited" | "closed" | "invalid";
  fieldErrors?: Partial<Record<"guestName" | "phone" | "attendeeCount" | "status", true>>;
  name?: string;
  updated?: boolean;
};

export async function submitRsvpAction(_: RsvpState, form: FormData): Promise<RsvpState> {
  const slug = String(form.get("slug") ?? "");
  const wedding = await getPublishedWedding(slug);
  if (!wedding || !wedding.config.sections.rsvp) return { status: "error", error: "closed" };

  const ip = await clientIp();
  const okGuest = await rateLimit(`rsvp:${wedding.id}:${ip}`, 15, 3600);
  const okWedding = await rateLimit(`rsvp-wedding:${wedding.id}`, 1000, 3600);
  if (!okGuest || !okWedding) return { status: "error", error: "rateLimited" };

  const parsed = rsvpInputSchema.safeParse({
    guestName: form.get("guestName"),
    phone: form.get("phone") ?? "",
    status: form.get("status"),
    attendeeCount: form.get("attendeeCount") ?? 1,
    companionNames: form.get("companionNames") ?? "",
    message: form.get("message") ?? "",
  });
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      error: "invalid",
      fieldErrors: {
        guestName: f.guestName ? true : undefined,
        phone: f.phone ? true : undefined,
        attendeeCount: f.attendeeCount ? true : undefined,
        status: f.status ? true : undefined,
      },
    };
  }

  const jar = await cookies();
  const name = rsvpCookieName(wedding.id);
  const invite = String(form.get("invite") ?? "");
  const guestId = invite ? await guestIdForInvitation(invite, wedding.id) : null;
  const result = await submitRsvp(wedding.id, parsed.data, jar.get(name)?.value, guestId ?? undefined);
  jar.set(name, result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/w/${wedding.slug}`,
    maxAge: 60 * 60 * 24 * 400,
  });
  return { status: "saved", name: parsed.data.guestName, updated: result.updated };
}
