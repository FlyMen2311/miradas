CREATE TABLE "preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"seeks" text[],
	"consent_at" timestamp with time zone,
	"consent_version" text,
	"age_min" integer,
	"age_max" integer
);
--> statement-breakpoint
ALTER TABLE "preference" ADD CONSTRAINT "preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;