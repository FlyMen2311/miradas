-- Custom SQL migration file: Apple's revocation ends the person's whole permission, not one token. So only that of a
-- deleted account is queued; one replaced by a newer one is just forgotten.
DROP TRIGGER apple_token_queued ON apple_token;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION queue_apple_revocation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pending_apple_revocation (refresh_token) VALUES (OLD.refresh_token) ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER apple_token_queued AFTER DELETE ON apple_token
  FOR EACH ROW EXECUTE FUNCTION queue_apple_revocation();
