-- Custom SQL migration file: when the account of someone blocked or reported is deleted, by whatever path, what is kept
-- about it gets its end: one year (spec 003, FR-015).
CREATE FUNCTION give_safety_row_its_end() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.expires_at := now() + interval '1 year';
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER block_account_gone BEFORE UPDATE OF blocked ON block
  FOR EACH ROW WHEN (OLD.blocked IS NOT NULL AND NEW.blocked IS NULL)
  EXECUTE FUNCTION give_safety_row_its_end();
--> statement-breakpoint
CREATE TRIGGER report_account_gone BEFORE UPDATE OF reported ON report
  FOR EACH ROW WHEN (OLD.reported IS NOT NULL AND NEW.reported IS NULL)
  EXECUTE FUNCTION give_safety_row_its_end();
