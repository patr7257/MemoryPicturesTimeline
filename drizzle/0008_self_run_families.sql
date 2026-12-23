CREATE TABLE "signup_requests" (
	"email" text PRIMARY KEY NOT NULL,
	"person_name" text NOT NULL,
	"family_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "families" DROP CONSTRAINT "families_name_unique";--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN "self_run" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "family_people" ADD COLUMN "role" text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "people" ADD COLUMN "self_run" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "families_name_managed_unique" ON "families" USING btree ("name") WHERE not "families"."self_run";