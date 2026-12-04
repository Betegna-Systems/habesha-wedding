import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  integer,
  pgEnum,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRole = pgEnum("user_role", ["couple", "admin"]);
export const weddingStatus = pgEnum("wedding_status", ["draft", "published"]);
export const memberRole = pgEnum("member_role", ["owner", "editor", "viewer"]);
export const rsvpStatus = pgEnum("rsvp_status", ["attending", "declined", "maybe"]);
export const messageKind = pgEnum("message_kind", ["card", "wish"]);
export const messageVisibility = pgEnum("message_visibility", ["public", "private"]);
export const moderationStatus = pgEnum("moderation_status", ["pending", "approved", "hidden"]);
export const orderStatus = pgEnum("order_status", ["pending", "awaiting_verification", "paid", "failed", "cancelled"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    locale: text("locale").notNull().default("en"),
    role: userRole("role").notNull().default("couple"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the opaque token stored in the cookie. The raw token is never stored. */
    idHash: text("id_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const weddings = pgTable(
  "weddings",
  {
    id: uuid("id").primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    status: weddingStatus("status").notNull().default("draft"),
    templateKey: text("template_key").notNull(),
    /** Template field values, validated by weddingConfigSchema on every write. */
    config: jsonb("config").notNull(),
    defaultLocale: text("default_locale").notNull().default("en"),
    /** Ceremony start as an instant; derived from config date/time in Africa/Addis_Ababa. */
    startsAt: timestamp("starts_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** The plan the couple paid for (null until paid). */
    planId: uuid("plan_id"),
    ...timestamps,
  },
  (t) => [uniqueIndex("weddings_slug_idx").on(t.slug), index("weddings_owner_idx").on(t.ownerId)],
);

export const weddingMembers = pgTable(
  "wedding_members",
  {
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.weddingId, t.userId] }), index("wedding_members_user_idx").on(t.userId)],
);

export const guests = pgTable(
  "guests",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    /** How many people this invitation covers (a person or a household). */
    householdSize: integer("household_size").notNull().default(1),
    note: text("note"),
    ...timestamps,
  },
  (t) => [index("guests_wedding_idx").on(t.weddingId)],
);

/**
 * One personal link per guest: /i/<token>. The token is stored in plain text (not hashed)
 * because couples need to copy the link again at any time. It only grants viewing that
 * wedding's published page and answering as that guest; revoking issues a new token.
 */
export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    guestId: uuid("guest_id")
      .notNull()
      .references(() => guests.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    /** A signal that the link was opened, never proof the guest read it. */
    firstOpenedAt: timestamp("first_opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("invitations_token_idx").on(t.token), index("invitations_guest_idx").on(t.guestId)],
);

export const rsvps = pgTable(
  "rsvps",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    /** Set when the answer came through a personal invitation link; one RSVP per guest. */
    guestId: uuid("guest_id").references(() => guests.id, { onDelete: "set null" }),
    guestName: text("guest_name").notNull(),
    phone: text("phone"),
    status: rsvpStatus("status").notNull(),
    attendeeCount: integer("attendee_count").notNull(),
    companionNames: text("companion_names"),
    message: text("message"),
    /** SHA-256 of the guest's edit token. Only the holder of the token can change this RSVP. */
    editTokenHash: text("edit_token_hash").notNull(),
    ...timestamps,
  },
  (t) => [
    index("rsvps_wedding_idx").on(t.weddingId),
    uniqueIndex("rsvps_edit_token_idx").on(t.editTokenHash),
    uniqueIndex("rsvps_guest_idx").on(t.guestId),
  ],
);

/**
 * Uploaded images. Only processed variants are stored (resized, re-encoded, metadata
 * stripped); the original upload is never kept.
 */
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "couple_photo"
    /** Storage key prefix; variants are <prefix>-<width>.webp */
    storageKey: text("storage_key").notNull(),
    widths: jsonb("widths").$type<number[]>().notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: integer("bytes").notNull(),
    sha256: text("sha256").notNull(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("media_assets_wedding_idx").on(t.weddingId)],
);

/**
 * Congratulation cards and wishes from guests (one model: a wish is a card with no design).
 * Everything starts "pending"; nothing a guest sends is public until the couple approves it.
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    kind: messageKind("kind").notNull(),
    senderName: text("sender_name").notNull(),
    body: text("body").notNull(),
    cardTemplateKey: text("card_template_key"),
    locale: text("locale").notNull().default("en"),
    photoAssetId: uuid("photo_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    /** Set when sent through a personal invitation link. */
    guestId: uuid("guest_id").references(() => guests.id, { onDelete: "set null" }),
    visibility: messageVisibility("visibility").notNull(),
    status: moderationStatus("status").notNull().default("pending"),
    isFavorite: integer("is_favorite").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("messages_wedding_status_idx").on(t.weddingId, t.status)],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    messageId: uuid("message_id").references(() => messages.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("open"), // open | resolved
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reports_status_idx").on(t.status)],
);

/** Packages couples can buy, one-time per wedding. Prices are admin-editable. */
export type PlanFeatures = { premiumTemplates?: boolean; personalLinks?: boolean; cards?: boolean; print?: boolean; /** Vendor plans: top of the category + badge. */ featured?: boolean };
export const plans = pgTable("plans", {
  id: uuid("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameAm: text("name_am").notNull(),
  /** Money is stored in santim (1 ETB = 100 santim) to avoid floating point. */
  priceSantim: integer("price_santim").notNull(),
  currency: text("currency").notNull().default("ETB"),
  features: jsonb("features").$type<PlanFeatures>().notNull(),
  /** "wedding" packages are one-off per wedding; "vendor" plans buy listing time. */
  audience: text("audience").notNull().default("wedding"),
  /** Vendor plans: days of listing each purchase adds. */
  durationDays: integer("duration_days"),
  active: integer("active").notNull().default(1),
  sort: integer("sort").notNull().default(0),
  ...timestamps,
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    /** Exactly one of wedding_id / vendor_id is set (check constraint in migration 0008). */
    weddingId: uuid("wedding_id").references(() => weddings.id, { onDelete: "restrict" }),
    vendorId: uuid("vendor_id").references(() => vendors.id, { onDelete: "restrict" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id),
    /** Snapshot at order time: later price changes don't affect this order. */
    amountSantim: integer("amount_santim").notNull(),
    currency: text("currency").notNull().default("ETB"),
    provider: text("provider").notNull(), // chapa | manual
    /** Our reference sent to the provider; unique and unguessable. */
    txRef: text("tx_ref").notNull().unique(),
    /** Manual payments: the Telebirr transaction ID the couple typed. */
    manualReference: text("manual_reference"),
    status: orderStatus("status").notNull().default("pending"),
    ...timestamps,
  },
  (t) => [index("orders_wedding_idx").on(t.weddingId), index("orders_vendor_idx").on(t.vendorId), index("orders_status_idx").on(t.status)],
);

/** Verified payment records. Written only after server-side verification. */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    provider: text("provider").notNull(),
    providerRef: text("provider_ref").notNull(),
    amountSantim: integer("amount_santim").notNull(),
    raw: jsonb("raw"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
    /** Admin who verified a manual payment; null for automatic verification. */
    verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("payments_provider_ref_idx").on(t.provider, t.providerRef), uniqueIndex("payments_order_idx").on(t.orderId)],
);

/** Fixed-window counters for rate limiting, keyed by action + subject (IP, account, wedding). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    ip: text("ip"),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_target_idx").on(t.targetType, t.targetId)],
);

// ── Vendors (marketplace, Phase A) ─────────────────────────────────────────────

export const vendorStatus = pgEnum("vendor_status", ["draft", "pending", "approved", "rejected", "suspended"]);
export const weddingVendorStatus = pgEnum("wedding_vendor_status", ["shortlisted", "booked"]);
export const quoteStatus = pgEnum("quote_status", ["new", "replied", "booked", "declined"]);

/**
 * A wedding business (decor house, photographer, car rental, …). Owned by one user account.
 * Only "approved" vendors are visible to the public; an admin reviews every submission.
 */
export const vendors = pgTable(
  "vendors",
  {
    id: uuid("id").primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    /** One of VENDOR_CATEGORIES (validated in code so the list can grow without a migration). */
    category: text("category").notNull(),
    /** Cities served, from VENDOR_CITIES. */
    cities: jsonb("cities").$type<string[]>().notNull(),
    description: text("description").notNull().default(""),
    /** "Packages from" price in santim; null = ask for a quote. */
    priceFromSantim: integer("price_from_santim"),
    phone: text("phone").notNull(),
    telegram: text("telegram"),
    instagram: text("instagram"),
    tiktok: text("tiktok"),
    website: text("website"),
    /** Seen only by admins, for verification. */
    licenseNumber: text("license_number"),
    tin: text("tin"),
    status: vendorStatus("status").notNull().default("draft"),
    reviewNote: text("review_note"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    /** Telegram chat that receives new quote requests; set via the bot's /start link. */
    telegramChatId: text("telegram_chat_id"),
    /** One-time code in the t.me/<bot>?start=<code> link; cleared once linked. */
    telegramLinkCode: text("telegram_link_code"),
    /** 1 = demo listing added by an admin to fill an empty directory; shown with a "Sample" badge, takes no quotes. */
    isSample: integer("is_sample").notNull().default(0),
    /** Shown in the directory until then (founding period or paid plan); only enforced when VENDOR_PAYMENTS_REQUIRED=true. */
    listedUntil: timestamp("listed_until", { withTimezone: true }),
    /** Top of the category with a "Featured" badge until then. */
    featuredUntil: timestamp("featured_until", { withTimezone: true }),
    /** Got the free founding period on first approval. */
    founding: integer("founding").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("vendors_slug_idx").on(t.slug),
    uniqueIndex("vendors_owner_idx").on(t.ownerId),
    uniqueIndex("vendors_telegram_code_idx").on(t.telegramLinkCode),
    index("vendors_status_category_idx").on(t.status, t.category),
  ],
);

/** Portfolio photos: processed WebP variants like media_assets, but owned by a vendor. */
export const vendorPhotos = pgTable(
  "vendor_photos",
  {
    id: uuid("id").primaryKey(),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    widths: jsonb("widths").$type<number[]>().notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: integer("bytes").notNull(),
    sha256: text("sha256").notNull(),
    /** Lowest sort is the cover photo. */
    sort: integer("sort").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("vendor_photos_vendor_idx").on(t.vendorId, t.sort)],
);

/** A couple's shortlist for one wedding. "booked" vendors can be credited on the wedding page. */
export const weddingVendors = pgTable(
  "wedding_vendors",
  {
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    status: weddingVendorStatus("status").notNull().default("shortlisted"),
    /** Show "Decor by …" on the published wedding page (booked vendors only). */
    showOnPage: integer("show_on_page").notNull().default(1),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.weddingId, t.vendorId] }), index("wedding_vendors_vendor_idx").on(t.vendorId)],
);

/**
 * A couple asking a vendor for a quote. Date, city and guest count are copied from the wedding
 * at request time so the vendor sees exactly what was asked even if the wedding changes later.
 * One request per vendor per wedding.
 */
export const quoteRequests = pgTable(
  "quote_requests",
  {
    id: uuid("id").primaryKey(),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    eventDate: text("event_date").notNull(),
    city: text("city").notNull(),
    guestCount: integer("guest_count").notNull(),
    message: text("message").notNull().default(""),
    status: quoteStatus("status").notNull().default("new"),
    ...timestamps,
  },
  (t) => [uniqueIndex("quote_requests_vendor_wedding_idx").on(t.vendorId, t.weddingId), index("quote_requests_vendor_idx").on(t.vendorId, t.createdAt)],
);

export const reviewStatus = pgEnum("review_status", ["visible", "hidden"]);

/**
 * A review from a couple who booked the vendor, written after the wedding date.
 * One per vendor per wedding; the vendor may reply once.
 */
export const vendorReviews = pgTable(
  "vendor_reviews",
  {
    id: uuid("id").primaryKey(),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    /** Shown publicly: e.g. "Hana" — first name only. */
    authorName: text("author_name").notNull(),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    /** "YYYY-MM" of the wedding, shown as "Wedding in March 2027". */
    weddingMonth: text("wedding_month").notNull(),
    vendorReply: text("vendor_reply"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    status: reviewStatus("status").notNull().default("visible"),
    /** Set when the vendor asks an admin to look at it. */
    reportedAt: timestamp("reported_at", { withTimezone: true }),
    reportReason: text("report_reason"),
    ...timestamps,
  },
  (t) => [uniqueIndex("vendor_reviews_vendor_wedding_idx").on(t.vendorId, t.weddingId), index("vendor_reviews_vendor_idx").on(t.vendorId, t.status)],
);

/** Dates a vendor can't take a booking: marked by hand, or added when a quote is marked booked. */
export const vendorBusyDates = pgTable(
  "vendor_busy_dates",
  {
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    /** "YYYY-MM-DD" (wedding dates are calendar days in Addis Ababa). */
    date: text("date").notNull(),
    source: text("source").notNull().default("manual"), // manual | booking
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.vendorId, t.date] }), index("vendor_busy_dates_date_idx").on(t.date)],
);

export const authTokenPurpose = pgEnum("auth_token_purpose", ["password_reset", "email_verify"]);

/**
 * One-time links sent by email. Only the SHA-256 of the token is stored; a token works once,
 * until it expires (reset: 1 hour, verify: 7 days).
 */
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: authTokenPurpose("purpose").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auth_tokens_hash_idx").on(t.tokenHash), index("auth_tokens_user_idx").on(t.userId, t.purpose)],
);
