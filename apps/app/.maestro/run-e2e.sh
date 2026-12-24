#!/usr/bin/env bash
# The CI's end-to-end run on the emulator (stories 1 and 2 of spec 001, specs 002 to 005), from the repository root, with the compose stack up.
# Maestro's screenshots and view hierarchy, and the phone's log, are kept in e2e-output/ to find the cause of a failure.
set -euo pipefail

out=e2e-output
mkdir -p "$out"
gps=
trap 'adb logcat -d > "$out/logcat.txt" || true; [ -z "$gps" ] || kill "$gps" 2> /dev/null || true' EXIT

flow() {
  maestro test --debug-output "$out/$1" "apps/app/.maestro/$1.yaml"
}

# Starts from an app without data. Android closes the task of the erased app up to a second later and kills whatever process
# the app has by then, so an app opened at once, as Maestro's clearState does, could die on a white screen.
fresh_flow() {
  adb shell pm clear app.miradas
  sleep 3
  flow "$1"
}

# The API must be unreachable for server-down.yaml to mean anything: from this machine and from the emulator, which
# reaches this machine's 127.0.0.1 at 10.0.2.2.
api_must_be_down() {
  docker compose ps --all
  if curl --silent --max-time 3 http://127.0.0.1:3100/v1/health; then
    echo "The API still answers on 127.0.0.1:3100 after stopping it." >&2
    exit 1
  fi
  if adb shell 'echo | toybox nc -w 3 10.0.2.2 3100 && echo connected'; then
    echo "Something still accepts connections on 10.0.2.2:3100 from the emulator." >&2
    exit 1
  fi
  echo "The API is down from the host and from the emulator."
}

adb logcat -c
adb install app-release.apk
fresh_flow welcome
docker compose stop api
api_must_be_down
fresh_flow server-down
docker compose up --wait api
flow server-back
fresh_flow sign-in
flow photo

# Spec 003, story 1. The emulator's own GPS, moving a few metres: positions from another app would count as made up.
sql() {
  docker compose exec -T postgres sh -c "psql -tA -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -c \"$1\""
}

# The photo that was just sent has to pass the filter, all of it on this machine, before anyone can be visible (SC-005).
published() { [ "$(sql "select count(*) from photo where created_at > now() - interval '10 minutes'")" != 0 ]; }
for _ in $(seq 1 60); do published && break; sleep 1; done
published || { echo "The photo was not published in a minute" >&2; docker compose logs --tail 20 api >&2; exit 1; }

valkey() {
  docker compose exec -T valkey valkey-cli "$@"
}
adb shell cmd location set-location-enabled true
# As swiping it away from the recent apps: the task goes, and the system tells its service.
close_app() {
  local task
  task=$(adb shell am stack list | tr -d '\r' | sed -nE 's/^ *taskId=([0-9]+): app\.miradas.*/\1/p' | head -1)
  adb shell input keyevent 3
  adb shell am stack remove "${task:?the app has no task to close}"
  sleep "${1:-2}"
}
notices() {
  adb shell dumpsys notification --noredact | grep -c "NotificationRecord.*pkg=app.miradas" || true
}
(
  step=0
  while true; do
    step=$(((step + 1) % 10))
    adb emu geo fix "-3.70340$step" 40.416900 > /dev/null || true
    sleep 3
  done
) &
gps=$!
flow visibility
flow notices
# Closed, and then with the phone locked: it goes on (FR-020).
close_app
# Stories 2 to 4: other people come to the same place, while the phone is locked and after. Cleo and Dora are for specs 004 and 005.
node apps/app/.maestro/second-person.mjs Ana:woman:non_binary Bea:woman:non_binary Cleo:woman:non_binary:look &
others=$!
node apps/app/.maestro/second-person.mjs Dora:woman:non_binary:talk > "$out/dora.log" 2>&1 &
dora=$!
adb shell input keyevent 223
sleep 100
locked_at=$(($(date +%s) - 60))
last=$(valkey zrange seen 0 -1 withscores | tail -1)
echo "Last position with the app closed and the phone locked: ${last:-none}"
if [ -z "$last" ] || [ "$((${last%%.*} / 1000))" -lt "$locked_at" ]; then
  echo "The phone sent no position in the last minute with the app closed and locked." >&2
  adb logcat -d | grep -E "ReactNativeJS|LocationTaskService" | tail -30 >&2
  exit 1
fi
adb shell input keyevent 224
adb shell wm dismiss-keyguard
wait "$others"
until grep -q "has met" "$out/dora.log" || ! kill -0 "$dora" 2> /dev/null; do sleep 2; done
flow answer
flow look
flow chat
# Spec 008, FR-009: what Android does when a notice is touched, which is to open the app with what Google brought.
to_background() {
  adb shell input keyevent 3
  # Until it has left, Android gives it the notice and then goes on to the home screen.
  sleep 3
}
touch_notice() {
  adb shell am start -W -n app.miradas/.MainActivity --es google.message_id "e2e-$(date +%s)" --es kind "$1" ${2:+--es chat "$2"}
}
cleo=$(sql "select id from mutual where (select user_id from profile where name = 'Cleo') in (person_a, person_b)")
close_app
touch_notice message "${cleo:?there is no mutual look with Cleo}"
flow notice-message
# Touched while the app is still going away: for a moment there are two in the same process, and the new one opens it.
close_app 0
touch_notice message "$cleo"
flow notice-message
# And opened again from its icon at that moment, it does not stay on «Un momento».
for _ in 1 2 3; do
  close_app 0
  adb shell am start -W -n app.miradas/.MainActivity
  flow reopened
done
to_background
touch_notice coincidence
flow notice-coincidence
to_background
touch_notice message 00000000-0000-4000-8000-000000000000
flow notice-ended
wait "$dora" || { cat "$out/dora.log" >&2; exit 1; }
flow chat-end
# Spec 006. Eva marks this person too, and they meet again: the database says so, and the real clock of the server tells
# both. The rest of the rule, with its times, is tested in apps/api/test/reunion.integration.test.ts.
node apps/app/.maestro/second-person.mjs Eva:woman:non_binary:ready
me="(select user_id from profile where name = 'Prueba')"
eva="(select user_id from profile where name = 'Eva')"
pair="least($me collate \\\"C\\\", $eva), greatest($me collate \\\"C\\\", $eva)"
sql "insert into coincidence (person_a, person_b, expires_at) values ($pair, now() + interval '1 day')"
flow mark
if [ "$(sql "select count(*) from mark where marker = $me and person = $eva")" != 1 ]; then
  echo "The app says that Eva is marked, and the server has no mark." >&2
  exit 1
fi
sql "insert into mark (marker, person, expires_at) values ($eva, $me, now() + interval '1 day')"
sql "insert into reunion values ($pair, now(), now())"
flow again
flow nearby
flow block
flow visibility-hide
# The system kills the app: it starts the service again by itself, and nobody may become visible again that way.
flow visibility-again
adb shell input keyevent 3
adb shell am crash app.miradas
sleep 15
if [ "$(notices)" != 0 ]; then
  echo "After the system killed the app, the notification still says that this person is visible." >&2
  exit 1
fi
flow visibility-killed
# «Ocultarme» in the notification, with the app closed.
flow visibility-again
close_app
flow notification-hide
if [ "$(notices)" != 0 ]; then
  echo "Hidden from the notification, and it is still there." >&2
  exit 1
fi
kill "$gps"
gps=
if [ "$(valkey dbsize)" != 0 ]; then
  echo "Hiding left something in the position store: $(valkey keys '*')" >&2
  exit 1
fi

kept=$(sql "select (select count(*) from coincidence), (select count(*) from block), (select count(*) from report), (select count(*) from mutual), (select count(*) from look where arrives_at is not null), (select count(*) from message), (select jsonb_array_length(messages) from report where messages is not null)")
if [ "$kept" != "0|4|2|0|0|0|5" ]; then
  echo "Expected no coincidence, four blocks, two reports, no mutual look, none pending, no message and the five of the report, and there are: $kept" >&2
  exit 1
fi

# Spec 007. Someone moderates on the page, with its two steps: suspends this person, who reads why and appeals, and then
# accepts the appeal. Before, what came of the own reports is told.
sql "update report set state = 'acted', decided_at = now(), expires_at = now() + interval '1 year' where reporter = $me"
report=$(sql "insert into report (reporter, reported, reported_hash, reason) select (select user_id from profile where name = 'Ana'), $me, 'e2e', 'harassment' returning id" | head -1)
flow report-answers
node apps/app/.maestro/moderator.mjs suspend "$report"
flow suspended
node apps/app/.maestro/moderator.mjs accept
flow appeal-accepted

flow sign-out
# The same address asks for a second code, which it may do only once a minute.
sql "delete from rate_limit"
flow delete-account
fresh_flow underage
