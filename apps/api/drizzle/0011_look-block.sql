-- Custom SQL migration file: a block, by whatever path, erases every look between the two (spec 004, FR-011). The looks go
-- first: whoever is turning them into a mutual one holds them, so by then that one can be seen and goes too.
CREATE FUNCTION erase_looks_of_block() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM look WHERE (sender = NEW.blocker AND recipient = NEW.blocked)
    OR (sender = NEW.blocked AND recipient = NEW.blocker);
  DELETE FROM mutual WHERE (person_a = NEW.blocker AND person_b = NEW.blocked)
    OR (person_a = NEW.blocked AND person_b = NEW.blocker);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER block_erases_looks AFTER INSERT ON block
  FOR EACH ROW WHEN (NEW.blocked IS NOT NULL)
  EXECUTE FUNCTION erase_looks_of_block();
