-- Custom SQL migration file: every photo row that goes, or changes its image, leaves its object queued for removal.
CREATE FUNCTION queue_photo_object() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.object_key <> OLD.object_key THEN
    INSERT INTO pending_object_deletion (object_key) VALUES (OLD.object_key) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER photo_object_queued AFTER DELETE OR UPDATE OF object_key ON photo
  FOR EACH ROW EXECUTE FUNCTION queue_photo_object();
