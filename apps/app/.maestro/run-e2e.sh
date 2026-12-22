#!/usr/bin/env bash
# The CI's end-to-end run on the emulator (stories 1 and 2 of spec 001, stories 1, 2, 3, 5 and 6 of spec 002), from the repository root, with the compose stack up.
# Maestro's screenshots and view hierarchy, and the phone's log, are kept in e2e-output/ to find the cause of a failure.
set -euo pipefail

out=e2e-output
mkdir -p "$out"
trap 'adb logcat -d > "$out/logcat.txt" || true' EXIT

flow() {
  maestro test --debug-output "$out/$1" "apps/app/.maestro/$1.yaml"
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
flow welcome
docker compose stop api
api_must_be_down
flow server-down
docker compose up --wait api
flow server-back
flow sign-in
flow sign-out
# The same address asks for a second code, which it may do only once a minute.
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "delete from rate_limit"'
flow delete-account
flow underage
