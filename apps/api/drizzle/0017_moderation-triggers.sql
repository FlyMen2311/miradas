-- Custom SQL migration file: what moderation may never forget to do, by any path (spec 007, FR-003, FR-010, FR-017).
CREATE FUNCTION queue_age_images() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pending_object_deletion (object_key)
    SELECT key FROM unnest(ARRAY[OLD.document_key, OLD.selfie_key]) AS key
    WHERE key IS NOT NULL
      AND (TG_OP = 'DELETE' OR key NOT IN (coalesce(NEW.document_key, ''), coalesce(NEW.selfie_key, '')))
    ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER age_images_queued AFTER DELETE OR UPDATE ON age_check
  FOR EACH ROW EXECUTE FUNCTION queue_age_images();
--> statement-breakpoint
CREATE TRIGGER measure_account_gone BEFORE UPDATE OF person ON measure
  FOR EACH ROW WHEN (OLD.person IS NOT NULL AND NEW.person IS NULL AND OLD.expires_at IS NULL)
  EXECUTE FUNCTION give_safety_row_its_end();
--> statement-breakpoint
CREATE FUNCTION keep_moderation_log() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.created_at < now() - interval '1 year' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'moderation_log cannot be changed';
END $$;
--> statement-breakpoint
CREATE TRIGGER moderation_log_kept BEFORE UPDATE OR DELETE ON moderation_log
  FOR EACH ROW EXECUTE FUNCTION keep_moderation_log();
--> statement-breakpoint
CREATE FUNCTION keep_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.told_at IS NULL THEN
    RAISE EXCEPTION 'evidence is kept until it is handed over';
  END IF;
  RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER evidence_kept BEFORE DELETE ON kept_evidence
  FOR EACH ROW EXECUTE FUNCTION keep_evidence();
--> statement-breakpoint
-- Being suspended leaves the others with what a deleted account leaves them (FR-007). In its turn with what is being
-- written between two people, which holds the same lock.
CREATE FUNCTION end_what_is_shared() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.person, 0));
  PERFORM end_contact(NEW.person, other) FROM (
    SELECT CASE WHEN person_a = NEW.person THEN person_b ELSE person_a END AS other
    FROM mutual WHERE NEW.person IN (person_a, person_b) ORDER BY 1
  ) others;
  DELETE FROM mark WHERE NEW.person IN (marker, person);
  DELETE FROM reunion WHERE NEW.person IN (person_a, person_b);
  DELETE FROM look WHERE NEW.person IN (sender, recipient);
  DELETE FROM coincidence WHERE NEW.person IN (person_a, person_b);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER suspension_ends_what_is_shared AFTER INSERT OR UPDATE OF kind ON restriction
  FOR EACH ROW WHEN (NEW.kind = 'suspended')
  EXECUTE FUNCTION end_what_is_shared();
