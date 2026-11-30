CREATE TYPE "public"."quote_status" AS ENUM('new', 'replied', 'booked', 'declined');--> statement-breakpoint
CREATE TYPE "public"."vendor_status" AS ENUM('draft', 'pending', 'approved', 'rejected', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."wedding_vendor_status" AS ENUM('shortlisted', 'booked');--> statement-breakpoint
CREATE TABLE "quote_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vendor_id" uuid NOT NULL,
	"wedding_id" uuid NOT NULL,
	"requested_by" uuid,
	"contact_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"event_date" text NOT NULL,
	"city" text NOT NULL,
	"guest_count" integer NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"status" "quote_status" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"vendor_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"widths" jsonb NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"cities" jsonb NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_from_santim" integer,
	"phone" text NOT NULL,
	"telegram" text,
	"instagram" text,
	"tiktok" text,
	"website" text,
	"license_number" text,
	"tin" text,
	"status" "vendor_status" DEFAULT 'draft' NOT NULL,
	"review_note" text,
	"submitted_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"telegram_chat_id" text,
	"telegram_link_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_vendors" (
	"wedding_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"status" "wedding_vendor_status" DEFAULT 'shortlisted' NOT NULL,
	"show_on_page" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wedding_vendors_wedding_id_vendor_id_pk" PRIMARY KEY("wedding_id","vendor_id")
);
--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_photos" ADD CONSTRAINT "vendor_photos_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_vendors" ADD CONSTRAINT "wedding_vendors_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_vendors" ADD CONSTRAINT "wedding_vendors_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "quote_requests_vendor_wedding_idx" ON "quote_requests" USING btree ("vendor_id","wedding_id");--> statement-breakpoint
CREATE INDEX "quote_requests_vendor_idx" ON "quote_requests" USING btree ("vendor_id","created_at");--> statement-breakpoint
CREATE INDEX "vendor_photos_vendor_idx" ON "vendor_photos" USING btree ("vendor_id","sort");--> statement-breakpoint
CREATE UNIQUE INDEX "vendors_slug_idx" ON "vendors" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "vendors_owner_idx" ON "vendors" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vendors_telegram_code_idx" ON "vendors" USING btree ("telegram_link_code");--> statement-breakpoint
CREATE INDEX "vendors_status_category_idx" ON "vendors" USING btree ("status","category");--> statement-breakpoint
CREATE INDEX "wedding_vendors_vendor_idx" ON "wedding_vendors" USING btree ("vendor_id");