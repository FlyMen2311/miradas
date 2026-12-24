CREATE TABLE "notice" (
	"person" text NOT NULL,
	"kind" text NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"due_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "notice_person_kind_about_pk" PRIMARY KEY("person","kind","about"),
	CONSTRAINT "notice_kind" CHECK ("notice"."kind" in ('look', 'mutual', 'again', 'message', 'coincidence', 'account'))
);
--> statement-breakpoint
CREATE TABLE "notice_setting" (
	"person" text PRIMARY KEY NOT NULL,
	"looks" boolean DEFAULT true NOT NULL,
	"messages" boolean DEFAULT true NOT NULL,
	"coincidences" boolean DEFAULT true NOT NULL,
	"coincidence_told_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "phone" (
	"session_id" text PRIMARY KEY NOT NULL,
	"platform" text NOT NULL,
	"token" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phone_token_unique" UNIQUE("token"),
	CONSTRAINT "phone_platform" CHECK ("phone"."platform" in ('android', 'ios')),
	CONSTRAINT "phone_token" CHECK (char_length("phone"."token") between 1 and 4096)
);
--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notice_setting" ADD CONSTRAINT "notice_setting_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phone" ADD CONSTRAINT "phone_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notice_due_at" ON "notice" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "notice_expires_at" ON "notice" USING btree ("expires_at");