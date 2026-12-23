CREATE TABLE "photo_candidate" (
	"person" text PRIMARY KEY NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"object_key" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"state" text DEFAULT 'checking' NOT NULL,
	"reason" text,
	"final" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"review_at" timestamp with time zone,
	"notified" text DEFAULT 'no' NOT NULL,
	CONSTRAINT "photo_candidate_id_unique" UNIQUE("id"),
	CONSTRAINT "photo_candidate_state" CHECK ("photo_candidate"."state" in ('checking', 'review', 'rejected')),
	CONSTRAINT "photo_candidate_reason" CHECK ("photo_candidate"."reason" in ('nudity', 'violence', 'no_face')),
	CONSTRAINT "photo_candidate_why" CHECK (("photo_candidate"."state" = 'checking') = ("photo_candidate"."reason" is null) and ("photo_candidate"."state" = 'review') = ("photo_candidate"."review_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "kept_evidence" ALTER COLUMN "report" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "moderation_log" ADD COLUMN "photo" uuid;--> statement-breakpoint
ALTER TABLE "photo_candidate" ADD CONSTRAINT "photo_candidate_person_user_id_fk" FOREIGN KEY ("person") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "photo_candidate_state" ON "photo_candidate" USING btree ("state","created_at");--> statement-breakpoint
-- As with `photo`: every image that is no longer needed is queued, but not the one that has just been published.
CREATE FUNCTION queue_candidate_object() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pending_object_deletion (object_key)
    SELECT OLD.object_key WHERE NOT EXISTS (SELECT 1 FROM photo WHERE object_key = OLD.object_key)
    ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER candidate_object_queued AFTER DELETE OR UPDATE OF object_key ON photo_candidate
  FOR EACH ROW EXECUTE FUNCTION queue_candidate_object();
--> statement-breakpoint
-- The photos of before are checked too (FR-012), and until then nobody else sees them.
INSERT INTO photo_candidate (person, object_key, width, height, bytes, created_at)
  SELECT user_id, object_key, width, height, bytes, created_at FROM photo;
--> statement-breakpoint
DELETE FROM photo;
--> statement-breakpoint
DELETE FROM pending_object_deletion WHERE object_key IN (SELECT object_key FROM photo_candidate);
