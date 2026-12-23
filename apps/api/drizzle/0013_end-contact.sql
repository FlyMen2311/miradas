-- Custom SQL migration file: ending a contact, by whatever path, is one and the same operation (spec 005, FR-008).
-- The last 50 messages of a pair, as they are kept for a report; null if they never wrote.
CREATE FUNCTION last_messages(pair uuid, reported text) RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT jsonb_agg(
    jsonb_build_object('reported', sender = last_messages.reported, 'text', body, 'sentAt', sent_at) ORDER BY number)
  FROM (SELECT * FROM message WHERE mutual = pair ORDER BY number DESC LIMIT 50) latest;
$$;
--> statement-breakpoint
-- Who stays keeps a hidden copy for 7 days, only to report. The account of who stays is held first: one being deleted
-- holds it too before it reaches the pair.
CREATE FUNCTION end_contact(leaver text, keeper text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  pair mutual;
  stays boolean;
BEGIN
  PERFORM 1 FROM "user" WHERE id = end_contact.keeper FOR KEY SHARE;
  stays := FOUND;
  SELECT * INTO pair FROM mutual
    WHERE (person_a = leaver AND person_b = end_contact.keeper)
      OR (person_a = end_contact.keeper AND person_b = leaver)
    FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF stays THEN
    INSERT INTO ended_chat (keeper, person, person_hash, name, messages, ends_at)
    SELECT end_contact.keeper, leaver, CASE WHEN pair.person_a = leaver THEN pair.hash_a ELSE pair.hash_b END,
      coalesce((SELECT profile.name FROM profile WHERE user_id = leaver), ''), kept, now() + interval '7 days'
    FROM last_messages(pair.id, leaver) kept WHERE kept IS NOT NULL;
  END IF;
  DELETE FROM mutual WHERE id = pair.id;
END $$;
--> statement-breakpoint
-- Instead of the one of 0011, which erased the pair and nothing else.
CREATE OR REPLACE FUNCTION erase_looks_of_block() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM look WHERE (sender = NEW.blocker AND recipient = NEW.blocked)
    OR (sender = NEW.blocked AND recipient = NEW.blocker);
  PERFORM end_contact(NEW.blocker, NEW.blocked);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE FUNCTION end_contacts_of_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM end_contact(OLD.id, other) FROM (
    SELECT CASE WHEN person_a = OLD.id THEN person_b ELSE person_a END AS other
    FROM mutual WHERE OLD.id IN (person_a, person_b) ORDER BY 1
  ) others;
  RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER user_ends_contacts BEFORE DELETE ON "user"
  FOR EACH ROW EXECUTE FUNCTION end_contacts_of_user();
