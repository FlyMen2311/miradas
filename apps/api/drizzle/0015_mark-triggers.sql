-- Custom SQL migration file: a mark ends by several paths, and none may forget it (spec 006, FR-009; research D4).
CREATE FUNCTION erase_marks_when_off() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM mark WHERE marker = NEW.user_id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER second_chance_off AFTER UPDATE OF second_chance ON profile
  FOR EACH ROW WHEN (OLD.second_chance AND NOT NEW.second_chance)
  EXECUTE FUNCTION erase_marks_when_off();
--> statement-breakpoint
CREATE FUNCTION erase_mark_of_dismissal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM mark WHERE marker = NEW.viewer AND person = NEW.person;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER dismissal_erases_mark AFTER INSERT OR UPDATE ON dismissal
  FOR EACH ROW EXECUTE FUNCTION erase_mark_of_dismissal();
--> statement-breakpoint
CREATE FUNCTION erase_marks_of_mutual() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM mark WHERE (marker = NEW.person_a AND person = NEW.person_b)
    OR (marker = NEW.person_b AND person = NEW.person_a);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER mutual_erases_marks AFTER INSERT ON mutual
  FOR EACH ROW EXECUTE FUNCTION erase_marks_of_mutual();
--> statement-breakpoint
-- Without both marks there is nothing to tell.
CREATE FUNCTION erase_reunion_of_mark() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM reunion WHERE (person_a = OLD.marker AND person_b = OLD.person)
    OR (person_a = OLD.person AND person_b = OLD.marker);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER mark_erases_reunion AFTER DELETE ON mark
  FOR EACH ROW EXECUTE FUNCTION erase_reunion_of_mark();
--> statement-breakpoint
-- As in 0013_end-contact.sql, and the marks. Before the contact: whoever is turning two marks into a mutual one holds them,
-- so by then that one can be seen and ends too.
CREATE OR REPLACE FUNCTION erase_looks_of_block() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- In the same order as whoever tells them, so that neither waits for the other in a circle.
  PERFORM 1 FROM mark WHERE (marker = NEW.blocker AND person = NEW.blocked)
    OR (marker = NEW.blocked AND person = NEW.blocker) ORDER BY marker FOR UPDATE;
  DELETE FROM mark WHERE (marker = NEW.blocker AND person = NEW.blocked)
    OR (marker = NEW.blocked AND person = NEW.blocker);
  DELETE FROM look WHERE (sender = NEW.blocker AND recipient = NEW.blocked)
    OR (sender = NEW.blocked AND recipient = NEW.blocker);
  PERFORM end_contact(NEW.blocker, NEW.blocked);
  RETURN NULL;
END $$;
