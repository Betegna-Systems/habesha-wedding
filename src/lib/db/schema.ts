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
export type PlanFeatures = { premiumTemplates: boolean; personalLinks: boolean; cards: boolean; print: boolean };
export const plans = pgTable("plans", {
  id: uuid("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameAm: text("name_am").notNull(),
  /** Money is stored in santim (1 ETB = 100 santim) to avoid floating point. */
  priceSantim: integer("price_santim").notNull(),
  currency: text("currency").notNull().default("ETB"),
  features: jsonb("features").$type<PlanFeatures>().notNull(),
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
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "restrict" }),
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
  (t) => [index("orders_wedding_idx").on(t.weddingId), index("orders_status_idx").on(t.status)],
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
