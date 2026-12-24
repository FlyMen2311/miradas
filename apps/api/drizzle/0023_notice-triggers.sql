-- Custom SQL migration file: whatever is announced leaves its notice pending in its own transaction, by any path
-- (spec 008, research D3). Whether it is told is decided when its time comes, not here.
CREATE FUNCTION leave_notice(who text, what text, which text, due timestamptz, ends timestamptz) RETURNS void LANGUAGE sql AS $$
  INSERT INTO notice (person, kind, about, due_at, expires_at) VALUES (who, what, which, due, ends)
  ON CONFLICT (person, kind, about) DO UPDATE SET
    due_at = excluded.due_at, expires_at = greatest(notice.expires_at, excluded.expires_at), tries = 0;
$$;
--> statement-breakpoint
-- A look that waits for them to be apart moves its arrival, and its notice moves with it: never before (FR-005).
CREATE FUNCTION look_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.arrives_at IS NOT NULL THEN
    PERFORM leave_notice(NEW.recipient, 'look', NEW.id::text, NEW.arrives_at, NEW.arrives_at + interval '3 days');
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER look_noticed AFTER INSERT OR UPDATE OF arrives_at ON look
  FOR EACH ROW EXECUTE FUNCTION look_notice();
--> statement-breakpoint
CREATE FUNCTION mutual_notice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  what text := CASE WHEN NEW.again THEN 'again' ELSE 'mutual' END;
BEGIN
  PERFORM leave_notice(NEW.person_a, what, NEW.id::text, now(), now() + interval '7 days');
  PERFORM leave_notice(NEW.person_b, what, NEW.id::text, now(), now() + interval '7 days');
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER mutual_noticed AFTER INSERT ON mutual
  FOR EACH ROW EXECUTE FUNCTION mutual_notice();
--> statement-breakpoint
CREATE FUNCTION message_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM leave_notice(
    CASE WHEN person_a = NEW.sender THEN person_b ELSE person_a END,
    'message', NEW.mutual::text, NEW.sent_at, NEW.sent_at + interval '7 days')
  FROM mutual WHERE id = NEW.mutual;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER message_noticed AFTER INSERT ON message
  FOR EACH ROW EXECUTE FUNCTION message_notice();
--> statement-breakpoint
-- A coincidence lasts 24 hours since they were last together: its notice is first looked at 15 minutes after that. One for
-- each pair and not one for each person, so that groups that meet at once do not wait for each other in a circle; they
-- are told together (research D5).
CREATE FUNCTION coincidence_notice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  due timestamptz := NEW.expires_at - interval '23 hours 45 minutes';
BEGIN
  PERFORM leave_notice(NEW.person_a, 'coincidence', NEW.id::text, due, NEW.expires_at);
  PERFORM leave_notice(NEW.person_b, 'coincidence', NEW.id::text, due, NEW.expires_at);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER coincidence_noticed AFTER INSERT ON coincidence
  FOR EACH ROW EXECUTE FUNCTION coincidence_notice();
--> statement-breakpoint
-- One that had ended and was not cleaned up yet is a new one when they meet again.
CREATE TRIGGER coincidence_renewed AFTER UPDATE OF expires_at ON coincidence
  FOR EACH ROW WHEN (NEW.expires_at - interval '24 hours' > OLD.expires_at) EXECUTE FUNCTION coincidence_notice();
--> statement-breakpoint
-- What happens with one's own account: a measure, the answer to an appeal, and a photo decided by a person.
CREATE FUNCTION account_notice(who text) RETURNS void LANGUAGE sql AS $$
  -- Not when the account itself is going, which takes all these rows with it.
  SELECT leave_notice(id, 'account', '', now(), now() + interval '14 days') FROM "user" WHERE id = who;
$$;
--> statement-breakpoint
CREATE FUNCTION measure_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM account_notice(NEW.person);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER measure_noticed AFTER INSERT ON measure
  FOR EACH ROW EXECUTE FUNCTION measure_notice();
--> statement-breakpoint
CREATE FUNCTION appeal_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM account_notice(person) FROM measure WHERE id = NEW.measure;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER appeal_noticed AFTER UPDATE OF accepted ON appeal
  FOR EACH ROW WHEN (OLD.accepted IS NULL AND NEW.accepted IS NOT NULL) EXECUTE FUNCTION appeal_notice();
--> statement-breakpoint
CREATE FUNCTION photo_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM account_notice(OLD.person);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER photo_refused_noticed AFTER UPDATE OF state ON photo_candidate
  FOR EACH ROW WHEN (OLD.state = 'review' AND NEW.state = 'rejected') EXECUTE FUNCTION photo_notice();
--> statement-breakpoint
-- A published one leaves the candidates.
CREATE TRIGGER photo_published_noticed AFTER DELETE ON photo_candidate
  FOR EACH ROW WHEN (OLD.state = 'review') EXECUTE FUNCTION photo_notice();
--> statement-breakpoint
-- A single reminder, two days before the time to prove one's age ends.
CREATE FUNCTION age_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM leave_notice(NEW.person, 'account', 'age', NEW.expires_at - interval '2 days', NEW.expires_at);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER age_noticed AFTER INSERT OR UPDATE OF state, expires_at ON age_check
  FOR EACH ROW WHEN (NEW.state = 'asked') EXECUTE FUNCTION age_notice();
