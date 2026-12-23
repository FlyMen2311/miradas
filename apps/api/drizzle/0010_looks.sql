CREATE TABLE "look" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sender" text NOT NULL,
	"recipient" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	"arrives_at" timestamp with time zone,
	"passed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "look_sender_recipient_pk" PRIMARY KEY("sender","recipient"),
	CONSTRAINT "look_id_unique" UNIQUE("id"),
	CONSTRAINT "look_two_people" CHECK ("look"."sender" <> "look"."recipient")
);
--> statement-breakpoint
CREATE TABLE "look_spent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person" text NOT NULL,
	"spent_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mutual" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_a" text NOT NULL,
	"person_b" text NOT NULL,
	"seen_a" boolean DEFAULT false NOT NULL,
	"seen_b" boolean DEFAULT false NOT NULL,
	CONSTRAINT "mutual_pair" UNIQUE("person_a","person_b"),
	CONSTRAINT "mutual_order" CHECK ("mutual"."person_a" collate "C" < "mutual"."person_b" collate "C")
);
--> statement-breakpoint
ALTER TABLE "look" ADD CONSTRAINT "look_sender_user_id_fk" FOREIGN KEY ("sender") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "look" ADD CONSTRAINT "look_recipient_user_id_fk" FOREIGN KEY ("recipient") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "look_spent" ADD CONSTRAINT "look_spent_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mutual" ADD CONSTRAINT "mutual_person_a_user_id_fk" FOREIGN KEY ("person_a") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mutual" ADD CONSTRAINT "mutual_person_b_user_id_fk" FOREIGN KEY ("person_b") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "look_recipient" ON "look" USING btree ("recipient");--> statement-breakpoint
CREATE INDEX "look_sent_at" ON "look" USING btree ("sent_at");--> statement-breakpoint
CREATE INDEX "look_spent_person" ON "look_spent" USING btree ("person");--> statement-breakpoint
CREATE INDEX "look_spent_spent_at" ON "look_spent" USING btree ("spent_at");--> statement-breakpoint
CREATE INDEX "mutual_person_b" ON "mutual" USING btree ("person_b");