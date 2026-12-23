CREATE TABLE "apart" (
	"person_a" text NOT NULL,
	"person_b" text NOT NULL,
	"until" timestamp with time zone NOT NULL,
	CONSTRAINT "apart_person_a_person_b_pk" PRIMARY KEY("person_a","person_b"),
	CONSTRAINT "apart_order" CHECK ("apart"."person_a" collate "C" < "apart"."person_b" collate "C")
);
--> statement-breakpoint
CREATE TABLE "ended_chat" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keeper" text NOT NULL,
	"person" text NOT NULL,
	"person_hash" text NOT NULL,
	"name" text NOT NULL,
	"messages" jsonb NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message" (
	"id" uuid PRIMARY KEY NOT NULL,
	"mutual" uuid NOT NULL,
	"number" integer NOT NULL,
	"sender" text NOT NULL,
	"body" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "message_number" UNIQUE("mutual","number"),
	CONSTRAINT "message_body" CHECK (char_length("message"."body") between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "mutual" ADD COLUMN "hash_a" text;--> statement-breakpoint
ALTER TABLE "mutual" ADD COLUMN "hash_b" text;--> statement-breakpoint
ALTER TABLE "mutual" ADD COLUMN "read_a" integer;--> statement-breakpoint
ALTER TABLE "mutual" ADD COLUMN "read_b" integer;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "messages" jsonb;--> statement-breakpoint
ALTER TABLE "apart" ADD CONSTRAINT "apart_person_a_user_id_fk" FOREIGN KEY ("person_a") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "apart" ADD CONSTRAINT "apart_person_b_user_id_fk" FOREIGN KEY ("person_b") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ended_chat" ADD CONSTRAINT "ended_chat_keeper_user_id_fk" FOREIGN KEY ("keeper") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_mutual_mutual_id_fk" FOREIGN KEY ("mutual") REFERENCES "public"."mutual"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "apart_person_b" ON "apart" USING btree ("person_b");--> statement-breakpoint
CREATE INDEX "ended_chat_keeper" ON "ended_chat" USING btree ("keeper");--> statement-breakpoint
CREATE INDEX "ended_chat_ends_at" ON "ended_chat" USING btree ("ends_at");--> statement-breakpoint
CREATE INDEX "message_sender" ON "message" USING btree ("sender","sent_at");