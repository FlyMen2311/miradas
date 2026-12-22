CREATE TABLE "block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blocker" text NOT NULL,
	"blocked" text,
	"blocked_hash" text NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "block_pair" UNIQUE("blocker","blocked")
);
--> statement-breakpoint
CREATE TABLE "coincidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_a" text NOT NULL,
	"person_b" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "coincidence_pair" UNIQUE("person_a","person_b"),
	CONSTRAINT "coincidence_order" CHECK ("coincidence"."person_a" collate "C" < "coincidence"."person_b" collate "C")
);
--> statement-breakpoint
CREATE TABLE "dismissal" (
	"viewer" text NOT NULL,
	"person" text NOT NULL,
	"until" timestamp with time zone NOT NULL,
	CONSTRAINT "dismissal_viewer_person_pk" PRIMARY KEY("viewer","person")
);
--> statement-breakpoint
CREATE TABLE "report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reporter" text,
	"reported" text,
	"reported_hash" text NOT NULL,
	"reason" text NOT NULL,
	"text" text,
	"expires_at" timestamp with time zone,
	CONSTRAINT "report_reason" CHECK ("report"."reason" in ('underage', 'impersonation', 'harassment', 'photo', 'other')),
	CONSTRAINT "report_text" CHECK (char_length("report"."text") <= 500)
);
--> statement-breakpoint
ALTER TABLE "block" ADD CONSTRAINT "block_blocker_user_id_fk" FOREIGN KEY ("blocker") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "block" ADD CONSTRAINT "block_blocked_user_id_fk" FOREIGN KEY ("blocked") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coincidence" ADD CONSTRAINT "coincidence_person_a_user_id_fk" FOREIGN KEY ("person_a") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coincidence" ADD CONSTRAINT "coincidence_person_b_user_id_fk" FOREIGN KEY ("person_b") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dismissal" ADD CONSTRAINT "dismissal_viewer_user_id_fk" FOREIGN KEY ("viewer") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dismissal" ADD CONSTRAINT "dismissal_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_reporter_user_id_fk" FOREIGN KEY ("reporter") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_reported_user_id_fk" FOREIGN KEY ("reported") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "block_blocked" ON "block" USING btree ("blocked");--> statement-breakpoint
CREATE INDEX "block_blocked_hash" ON "block" USING btree ("blocked_hash");--> statement-breakpoint
CREATE INDEX "coincidence_person_b" ON "coincidence" USING btree ("person_b");--> statement-breakpoint
CREATE INDEX "coincidence_expires_at" ON "coincidence" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "report_reporter" ON "report" USING btree ("reporter");--> statement-breakpoint
CREATE INDEX "report_reported" ON "report" USING btree ("reported");--> statement-breakpoint
CREATE INDEX "report_reported_hash" ON "report" USING btree ("reported_hash");