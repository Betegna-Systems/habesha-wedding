CREATE TYPE "public"."review_status" AS ENUM('visible', 'hidden');--> statement-breakpoint
CREATE TABLE "vendor_busy_dates" (
	"vendor_id" uuid NOT NULL,
	"date" text NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_busy_dates_vendor_id_date_pk" PRIMARY KEY("vendor_id","date")
);
--> statement-breakpoint
CREATE TABLE "vendor_reviews" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vendor_id" uuid NOT NULL,
	"wedding_id" uuid NOT NULL,
	"author_id" uuid,
	"author_name" text NOT NULL,
	"rating" integer NOT NULL,
	"body" text NOT NULL,
	"wedding_month" text NOT NULL,
	"vendor_reply" text,
	"replied_at" timestamp with time zone,
	"status" "review_status" DEFAULT 'visible' NOT NULL,
	"reported_at" timestamp with time zone,
	"report_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "wedding_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "vendor_id" uuid;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "audience" text DEFAULT 'wedding' NOT NULL;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "duration_days" integer;--> statement-breakpoint
ALTER TABLE "vendors" ADD COLUMN "listed_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vendors" ADD COLUMN "featured_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vendors" ADD COLUMN "founding" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "vendor_busy_dates" ADD CONSTRAINT "vendor_busy_dates_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_reviews" ADD CONSTRAINT "vendor_reviews_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_reviews" ADD CONSTRAINT "vendor_reviews_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_reviews" ADD CONSTRAINT "vendor_reviews_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vendor_busy_dates_date_idx" ON "vendor_busy_dates" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_reviews_vendor_wedding_idx" ON "vendor_reviews" USING btree ("vendor_id","wedding_id");--> statement-breakpoint
CREATE INDEX "vendor_reviews_vendor_idx" ON "vendor_reviews" USING btree ("vendor_id","status");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_vendor_idx" ON "orders" USING btree ("vendor_id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_one_target" CHECK (("wedding_id" IS NULL) <> ("vendor_id" IS NULL));
--> statement-breakpoint
ALTER TABLE "vendor_reviews" ADD CONSTRAINT "vendor_reviews_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
--> statement-breakpoint
-- Vendor plans (prices editable in Admin → Plans). Wedding packages keep audience 'wedding'.
INSERT INTO "plans" ("id", "code", "name_en", "name_am", "price_santim", "currency", "features", "audience", "duration_days", "active", "sort") VALUES
  ('019ac000-0000-7000-8000-000000000011', 'vendor_standard', 'Standard listing', 'መደበኛ ምዝገባ', 60000, 'ETB', '{"featured": false}', 'vendor', 30, 1, 11),
  ('019ac000-0000-7000-8000-000000000012', 'vendor_featured', 'Featured', 'ተመራጭ', 150000, 'ETB', '{"featured": true}', 'vendor', 30, 1, 12)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint
-- Vendors approved before plans existed are founding vendors: 90 free days from their approval.
UPDATE "vendors" SET "founding" = 1, "listed_until" = coalesce("approved_at", now()) + interval '90 days'
  WHERE "status" = 'approved' AND "is_sample" = 0 AND "listed_until" IS NULL;
