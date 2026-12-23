CREATE TABLE "age_check" (
	"person" text PRIMARY KEY NOT NULL,
	"state" text NOT NULL,
	"document_key" text,
	"selfie_key" text,
	"expires_at" timestamp with time zone,
	CONSTRAINT "age_check_state" CHECK ("age_check"."state" in ('asked', 'sent', 'proved')),
	CONSTRAINT "age_check_images" CHECK (("age_check"."state" = 'sent') = ("age_check"."document_key" is not null) and ("age_check"."state" = 'sent') = ("age_check"."selfie_key" is not null)),
	CONSTRAINT "age_check_end" CHECK (("age_check"."state" = 'proved') = ("age_check"."expires_at" is null))
);
--> statement-breakpoint
CREATE TABLE "appeal" (
	"measure" uuid PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted" boolean,
	"answer" text,
	"answered_at" timestamp with time zone,
	CONSTRAINT "appeal_text" CHECK (char_length("appeal"."text") between 1 and 1000),
	CONSTRAINT "appeal_answered" CHECK (("appeal"."accepted" is null) = ("appeal"."answered_at" is null) and ("appeal"."accepted" is null) = ("appeal"."answer" is null))
);
--> statement-breakpoint
CREATE TABLE "kept_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report" uuid NOT NULL,
	"moderator" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"told_at" timestamp with time zone,
	"reference" text
);
--> statement-breakpoint
CREATE TABLE "measure" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person" text,
	"person_hash" text NOT NULL,
	"kind" text NOT NULL,
	"rule" text NOT NULL,
	"note" text NOT NULL,
	"automatic" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	"annulled_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	CONSTRAINT "measure_kind" CHECK ("measure"."kind" in ('photo_removed', 'name_removed', 'warning', 'week', 'forever', 'age_check')),
	CONSTRAINT "measure_rule" CHECK ("measure"."rule" in ('underage', 'impersonation', 'harassment', 'photo', 'name', 'other')),
	CONSTRAINT "measure_note" CHECK (char_length("measure"."note") <= 500)
);
--> statement-breakpoint
CREATE TABLE "moderation_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"moderator" text NOT NULL,
	"did" text NOT NULL,
	"report" uuid,
	"measure" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation_session" (
	"hash" text PRIMARY KEY NOT NULL,
	"moderator" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderator" (
	"person" text PRIMARY KEY NOT NULL,
	"totp_secret" text NOT NULL,
	"last_period" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restriction" (
	"person" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"until" timestamp with time zone,
	"why" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restriction_kind" CHECK ("restriction"."kind" in ('hidden', 'suspended')),
	CONSTRAINT "restriction_until_kind" CHECK ("restriction"."until" is null or "restriction"."kind" = 'suspended'),
	CONSTRAINT "restriction_why" CHECK ("restriction"."why" in ('underage', 'impersonation', 'harassment', 'photo', 'name', 'other'))
);
--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "rules_version" integer;--> statement-breakpoint
ALTER TABLE "profile" ADD COLUMN "rules_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "state" text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "answer_seen" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "age_check" ADD CONSTRAINT "age_check_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appeal" ADD CONSTRAINT "appeal_measure_measure_id_fk" FOREIGN KEY ("measure") REFERENCES "public"."measure"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measure" ADD CONSTRAINT "measure_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_session" ADD CONSTRAINT "moderation_session_moderator_moderator_person_fk" FOREIGN KEY ("moderator") REFERENCES "public"."moderator"("person") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderator" ADD CONSTRAINT "moderator_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restriction" ADD CONSTRAINT "restriction_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "age_check_expires" ON "age_check" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "measure_person" ON "measure" USING btree ("person");--> statement-breakpoint
CREATE INDEX "measure_person_hash" ON "measure" USING btree ("person_hash");--> statement-breakpoint
CREATE INDEX "measure_expires" ON "measure" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "moderation_log_created" ON "moderation_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "moderation_session_moderator" ON "moderation_session" USING btree ("moderator");--> statement-breakpoint
CREATE INDEX "restriction_until" ON "restriction" USING btree ("until");--> statement-breakpoint
CREATE INDEX "report_state" ON "report" USING btree ("state","created_at");--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_state_known" CHECK ("report"."state" in ('open', 'dismissed', 'acted'));--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_decided" CHECK (("report"."state" = 'open') = ("report"."decided_at" is null));