"use server";

import { refresh } from "next/cache";
import { currentUser } from "@/modules/identity";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/modules/audit";
import { WeddingNotFoundError } from "@/modules/wedding/service";
import {
  QuoteExistsError,
  VendorExistsError,
  VendorNotFoundError,
  VendorStateError,
  createVendor,
  deleteVendorPhoto,
  disconnectTelegram,
  getMyVendor,
  makeCoverPhoto,
  requestQuote,
  reviewVendor,
  setQuoteStatus,
  shortlistVendor,
  submitVendorForReview,
  updateVendor,
  updateWeddingVendor,
  vendorProfileSchema,
} from "./service";
import { addSampleVendors, removeSampleVendors } from "./samples";
import { ReviewNotAllowedError, createReview, replyToReview, reportReview, setReviewStatus } from "./reviews";
import { toggleBusyDate } from "./calendar";

export type VendorFormState = {
  status: "idle" | "saved" | "created" | "error";
  error?: "invalid" | "exists" | "rateLimited" | "generic";
  fields?: string[];
  /** What was submitted, so a failed save doesn't wipe the form (React resets forms after actions). */
  values?: ReturnType<typeof profileInput>;
  /** Changes on every submit; the form uses it as a key so all fields re-mount with `values`. */
  at?: number;
};

function profileInput(form: FormData) {
  return {
    name: String(form.get("name") ?? ""),
    category: String(form.get("category") ?? ""),
    cities: form.getAll("cities").map(String),
    description: String(form.get("description") ?? ""),
    priceFromEtb: String(form.get("priceFromEtb") ?? "").replace(/[,\s]/g, ""),
    phone: String(form.get("phone") ?? ""),
    telegram: String(form.get("telegram") ?? ""),
    instagram: String(form.get("instagram") ?? ""),
    tiktok: String(form.get("tiktok") ?? ""),
    website: String(form.get("website") ?? ""),
    licenseNumber: String(form.get("licenseNumber") ?? ""),
    tin: String(form.get("tin") ?? ""),
  };
}

/** Creates the user's listing on first save, updates it afterwards. */
export async function saveVendorProfileAction(prev: VendorFormState, form: FormData): Promise<VendorFormState> {
  return { ...(await saveVendorProfile(form)), at: Date.now() };
}

async function saveVendorProfile(form: FormData): Promise<VendorFormState> {
  const user = await currentUser();
  if (!user) return { status: "error", error: "generic" };
  const input = profileInput(form);
  const parsed = vendorProfileSchema.safeParse(input);
  if (!parsed.success) return { status: "error", error: "invalid", values: input, fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] };
  try {
    if (await getMyVendor(user)) {
      await updateVendor(user, input);
      refresh();
      return { status: "saved" };
    }
    if (!(await rateLimit(`vendor-create:${user.id}`, 3, 86400))) return { status: "error", error: "rateLimited", values: input };
    const { id } = await createVendor(user, input);
    await audit({ actorId: user.id, action: "vendor.create", targetType: "vendor", targetId: id });
    refresh();
    return { status: "created" };
  } catch (e) {
    if (e instanceof VendorExistsError) return { status: "error", error: "exists", values: input };
    console.error(e);
    return { status: "error", error: "generic", values: input };
  }
}

export async function submitVendorAction(): Promise<{ ok: boolean; error?: "photos" | "status" | "email" }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await submitVendorForReview(user);
    const mine = await getMyVendor(user);
    await audit({ actorId: user.id, action: "vendor.submit", targetType: "vendor", targetId: mine?.vendor.id });
    refresh();
    return { ok: true };
  } catch (e) {
    if (e instanceof VendorStateError) return { ok: false, error: e.reason };
    return { ok: false };
  }
}

export async function vendorPhotoAction(photoId: string, op: "cover" | "delete"): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    if (op === "cover") await makeCoverPhoto(user, photoId);
    else await deleteVendorPhoto(user, photoId);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function disconnectTelegramAction(): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await disconnectTelegram(user);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function setQuoteStatusAction(quoteId: string, status: "new" | "replied" | "booked" | "declined"): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user || !["new", "replied", "booked", "declined"].includes(status)) return { ok: false };
  try {
    await setQuoteStatus(user, quoteId, status);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ── Couples ───────────────────────────────────────────────────────────────────

export async function shortlistAction(weddingId: string, vendorId: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await shortlistVendor(user, weddingId, vendorId);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export type QuoteFormState = {
  status: "idle" | "sent" | "error";
  error?: "invalid" | "exists" | "rateLimited" | "generic";
  values?: { contactName: string; contactPhone: string; city: string; guestCount: string; message: string };
  at?: number;
};

export async function requestQuoteAction(prev: QuoteFormState, form: FormData): Promise<QuoteFormState> {
  return { ...(await requestQuoteFromForm(form)), at: Date.now() };
}

async function requestQuoteFromForm(form: FormData): Promise<QuoteFormState> {
  const values = {
    contactName: String(form.get("contactName") ?? ""),
    contactPhone: String(form.get("contactPhone") ?? ""),
    city: String(form.get("city") ?? ""),
    guestCount: String(form.get("guestCount") ?? ""),
    message: String(form.get("message") ?? ""),
  };
  const user = await currentUser();
  if (!user) return { status: "error", error: "generic", values };
  if (!(await rateLimit(`quote:${user.id}`, 30, 86400))) return { status: "error", error: "rateLimited", values };
  try {
    await requestQuote(user, {
      weddingId: String(form.get("weddingId") ?? ""),
      vendorId: String(form.get("vendorId") ?? ""),
      ...values,
      city: values.city as "addis_ababa",
    });
    refresh();
    return { status: "sent" };
  } catch (e) {
    if (e instanceof QuoteExistsError) return { status: "error", error: "exists", values };
    if (e instanceof WeddingNotFoundError || e instanceof VendorNotFoundError) return { status: "error", error: "generic", values };
    if (e && typeof e === "object" && "issues" in e) return { status: "error", error: "invalid", values };
    console.error(e);
    return { status: "error", error: "generic", values };
  }
}

export async function updateWeddingVendorAction(
  weddingId: string,
  vendorId: string,
  change: { status: "shortlisted" | "booked" } | { showOnPage: boolean } | { remove: true },
): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await updateWeddingVendor(user, weddingId, vendorId, change);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export async function reviewVendorAction(vendorId: string, decision: "approve" | "reject" | "suspend", note = ""): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (user?.role !== "admin") return { ok: false };
  try {
    const status = await reviewVendor(user, vendorId, decision, note);
    await audit({ actorId: user.id, action: `vendor.${decision}`, targetType: "vendor", targetId: vendorId, details: { status, note: note.slice(0, 200) } });
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function sampleVendorsAction(op: "add" | "remove"): Promise<{ ok: boolean; count?: number }> {
  const user = await currentUser();
  if (user?.role !== "admin") return { ok: false };
  try {
    const count = op === "add" ? await addSampleVendors(user) : await removeSampleVendors(user);
    await audit({ actorId: user.id, action: `vendor.samples.${op}`, targetType: "vendor", details: { count } });
    refresh();
    return { ok: true, count };
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}

// ── Phase B: reviews and calendar ─────────────────────────────────────────────

export type ReviewFormState = { status: "idle" | "posted" | "error"; error?: "invalid" | "tooEarly" | "exists" | "generic"; at?: number };

export async function createReviewAction(_: ReviewFormState, form: FormData): Promise<ReviewFormState> {
  const user = await currentUser();
  if (!user) return { status: "error", error: "generic", at: Date.now() };
  if (!(await rateLimit(`review:${user.id}`, 20, 86400))) return { status: "error", error: "generic", at: Date.now() };
  try {
    await createReview(user, {
      weddingId: String(form.get("weddingId") ?? ""),
      vendorId: String(form.get("vendorId") ?? ""),
      rating: String(form.get("rating") ?? ""),
      body: String(form.get("body") ?? ""),
    });
    await audit({ actorId: user.id, action: "review.create", targetType: "vendor", targetId: String(form.get("vendorId")) });
    refresh();
    return { status: "posted", at: Date.now() };
  } catch (e) {
    if (e instanceof ReviewNotAllowedError) return { status: "error", error: e.reason === "tooEarly" ? "tooEarly" : e.reason === "exists" ? "exists" : "generic", at: Date.now() };
    if (e && typeof e === "object" && "issues" in e) return { status: "error", error: "invalid", at: Date.now() };
    console.error(e);
    return { status: "error", error: "generic", at: Date.now() };
  }
}

export async function replyReviewAction(reviewId: string, reply: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await replyToReview(user, reviewId, reply);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function reportReviewAction(reviewId: string, reason: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    await reportReview(user, reviewId, reason);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function setReviewStatusAction(reviewId: string, status: "visible" | "hidden"): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (user?.role !== "admin" || !["visible", "hidden"].includes(status)) return { ok: false };
  try {
    await setReviewStatus(user, reviewId, status);
    await audit({ actorId: user.id, action: `review.${status === "hidden" ? "hide" : "show"}`, targetType: "review", targetId: reviewId });
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function toggleBusyDateAction(date: string): Promise<{ ok: boolean; busy?: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    const busy = await toggleBusyDate(user, date);
    return { ok: true, busy };
  } catch {
    return { ok: false };
  }
}
