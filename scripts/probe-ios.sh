#!/usr/bin/env bash
set -euo pipefail
python3 scripts/probe-server.py > probe.log & server=$!
# simctl can wait for ever, and macOS has no timeout command.
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
trap 'echo "== log"; head -40 probe.log; kill $server' EXIT
app=$(ls -d apps/app/ios/build/Build/Products/Release-iphonesimulator/*.app)
/usr/libexec/PlistBuddy -c Print "$app/Info.plist" | grep -A2 -E "NSLocation|UIBackgroundModes"
device=$(xcrun simctl list devices available --json | python3 -c "import json,sys; print(next(d['udid'] for r,l in json.load(sys.stdin)['devices'].items() if 'iOS' in r for d in l if 'iPhone' in d['name']))")
xcrun simctl boot "$device"; xcrun simctl bootstatus "$device" -b > /dev/null
xcrun simctl install "$device" "$app"
xcrun simctl privacy "$device" grant location app.miradas
xcrun simctl location "$device" start --speed=3 --interval=2 40.4100,-3.7000 40.4300,-3.7000
xcrun simctl launch "$device" app.miradas
from=$(date +%s); sleep 45; bash scripts/probe-count.sh "$from" "app open" 1
limit 60 xcrun simctl launch "$device" com.apple.Preferences || echo "== opening the other app did not answer"
limit 60 xcrun simctl io "$device" screenshot in-background.png || true
from=$(date +%s); sleep 120; bash scripts/probe-count.sh "$from" "in the background" 3
limit 60 xcrun simctl terminate "$device" app.miradas
from=$(date +%s); sleep 30; if bash scripts/probe-count.sh "$from" "after closing it" 1; then exit 1; fi
