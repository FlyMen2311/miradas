#!/usr/bin/env bash
set -euo pipefail
mkdir -p probe-out
python3 scripts/probe-server.py > probe.log & server=$!
trap 'echo "== log"; head -40 probe.log; cp probe.log probe-out/; kill $server' EXIT
# simctl can wait for ever, and macOS has no timeout command.
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
step() { echo "== $(date -u +%H:%M:%S) $*"; }
shot() { limit 60 xcrun simctl io "$device" screenshot "probe-out/$1.png" || step "no screenshot: $1"; }
/usr/libexec/PlistBuddy -c Print Miradas.app/Info.plist | grep -A2 -E "NSLocation|UIBackgroundModes"
device=$(xcrun simctl list devices available --json | python3 -c "import json,sys; print(next(d['udid'] for r,l in json.load(sys.stdin)['devices'].items() if 'iOS' in r for d in l if 'iPhone' in d['name']))")
step boot; limit 1080 xcrun simctl bootstatus "$device" -b | tail -2
step install; limit 240 xcrun simctl install "$device" Miradas.app
limit 60 xcrun simctl privacy "$device" grant location app.miradas
limit 60 xcrun simctl location "$device" start --speed=3 --interval=2 40.4100,-3.7000 40.4300,-3.7000
step launch; limit 180 xcrun simctl launch "$device" app.miradas
from=$(date +%s); sleep 45; bash scripts/probe-count.sh "$from" "app open" 1; shot open
step "opening another app"
limit 180 xcrun simctl launch "$device" com.apple.Preferences || step "Settings did not answer"
shot background
from=$(date +%s); sleep 120; bash scripts/probe-count.sh "$from" "in the background" 3; shot background-end
limit 60 xcrun simctl terminate "$device" app.miradas
from=$(date +%s); sleep 30; if bash scripts/probe-count.sh "$from" "after closing it" 1; then exit 1; fi
step done
