CREATE TABLE "apple_token" (
	"user_id" text PRIMARY KEY NOT NULL,
	"refresh_token" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_apple_revocation" (
	"refresh_token" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "apple_token" ADD CONSTRAINT "apple_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;