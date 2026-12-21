#!/usr/bin/env bash
# The CI's end-to-end run on the emulator (stories 1 and 2), from the repository root, with the compose stack up.
# Maestro's screenshots and view hierarchy, and the phone's log, are kept in e2e-output/ to find the cause of a failure.
set -euo pipefail

out=e2e-output
mkdir -p "$out"
trap 'adb logcat -d > "$out/logcat.txt" || true' EXIT

flow() {
  maestro test --debug-output "$out/$1" "apps/app/.maestro/$1.yaml"
}

adb logcat -c
adb install app-release.apk
flow welcome
docker compose stop api
flow server-down
docker compose up --wait api
flow server-back
