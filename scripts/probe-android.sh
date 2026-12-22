#!/usr/bin/env bash
set -euo pipefail
python3 scripts/probe-server.py > probe.log & server=$!
trap 'echo "== log"; cat probe.log; adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|LocationTaskService|FusedLocation" | tail -30; kill $server' EXIT
adb install app-release.apk
adb shell cmd location set-location-enabled true
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant app.miradas android.permission.$p; done
( i=0; while true; do i=$((i+1)); adb emu geo fix -3.70$((i % 10)) 40.41 > /dev/null || true; sleep 3; done ) & mover=$!
adb shell monkey -p app.miradas -c android.intent.category.LAUNCHER 1 > /dev/null
from=$(date +%s); sleep 75; bash scripts/probe-count.sh "$from" "app open" 1
adb shell input keyevent 223; sleep 3
adb shell dumpsys power | grep -m1 mWakefulness=
from=$(date +%s); sleep 130; adb shell dumpsys power | grep -m1 mWakefulness=
bash scripts/probe-count.sh "$from" "screen off" 3
adb shell dumpsys package app.miradas | grep -E "LOCATION|POST_NOTIFICATIONS" | sort -u
adb shell dumpsys activity services app.miradas | grep -E "isForeground|foregroundServiceType|types=" || true
adb shell am force-stop app.miradas
from=$(date +%s); sleep 45; if bash scripts/probe-count.sh "$from" "after closing by force" 1; then exit 1; fi
kill $mover
