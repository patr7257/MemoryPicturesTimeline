ALTER TABLE "families" ADD COLUMN "plan" text DEFAULT 'free' NOT NULL;--> statement-breakpoint
UPDATE "families" SET "plan" = 'founder';--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "bytes" bigint;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "family_id" uuid;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE restrict ON UPDATE no action;