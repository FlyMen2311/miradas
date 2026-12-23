ALTER TABLE "age_check" ADD COLUMN "notified" text DEFAULT 'no' NOT NULL;--> statement-breakpoint
ALTER TABLE "appeal" ADD COLUMN "notified" text DEFAULT 'no' NOT NULL;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "notified" text DEFAULT 'no' NOT NULL;