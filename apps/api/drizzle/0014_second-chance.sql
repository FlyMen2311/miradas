CREATE TABLE "mark" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"marker" text NOT NULL,
	"person" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "mark_marker_person_pk" PRIMARY KEY("marker","person"),
	CONSTRAINT "mark_id_unique" UNIQUE("id"),
	CONSTRAINT "mark_two_people" CHECK ("mark"."marker" <> "mark"."person")
);
--> statement-breakpoint
CREATE TABLE "reunion" (
	"person_a" text NOT NULL,
	"person_b" text NOT NULL,
	"arrives_at" timestamp with time zone NOT NULL,
	"latest_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reunion_person_a_person_b_pk" PRIMARY KEY("person_a","person_b"),
	CONSTRAINT "reunion_order" CHECK ("reunion"."person_a" collate "C" < "reunion"."person_b" collate "C")
);
--> statement-breakpoint
ALTER TABLE "mutual" ADD COLUMN "again" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "mark" ADD CONSTRAINT "mark_marker_user_id_fk" FOREIGN KEY ("marker") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mark" ADD CONSTRAINT "mark_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_person_a_user_id_fk" FOREIGN KEY ("person_a") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_person_b_user_id_fk" FOREIGN KEY ("person_b") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mark_person" ON "mark" USING btree ("person");--> statement-breakpoint
CREATE INDEX "mark_expires_at" ON "mark" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "reunion_person_b" ON "reunion" USING btree ("person_b");--> statement-breakpoint
CREATE INDEX "reunion_arrives_at" ON "reunion" USING btree ("arrives_at");