CREATE TABLE "person_initials" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"initials" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "person_initials" ADD CONSTRAINT "person_initials_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;