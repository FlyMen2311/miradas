-- Custom SQL migration file: every Apple permission whose row goes, or is replaced, is left queued to be given back.
CREATE FUNCTION queue_apple_revocation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.refresh_token <> OLD.refresh_token THEN
    INSERT INTO pending_apple_revocation (refresh_token) VALUES (OLD.refresh_token) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER apple_token_queued AFTER DELETE OR UPDATE OF refresh_token ON apple_token
  FOR EACH ROW EXECUTE FUNCTION queue_apple_revocation();
