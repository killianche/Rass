#!/usr/bin/env bash
set -euo pipefail
mkdir -p previews
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices=json.load(sys.stdin)["devices"]
phones=[d for runtime,items in devices.items() if "SimRuntime.iOS" in runtime
        for d in items if d["name"].startswith("iPhone")]
phone=next((d for d in phones if d["name"] in ("iPhone 17","iPhone 16","iPhone 15")),phones[0])
print(phone["name"],file=sys.stderr)
print(phone["udid"])')
xcrun simctl boot "$device"
trap 'xcrun simctl shutdown "$device" || true' EXIT
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$RUNNER_TEMP/DD/Build/Products/Release-iphonesimulator/Rass.app"
for scale in large accessibility-extra-large; do
  xcrun simctl ui "$device" content_size "$scale"
  for screen in home late calendar clients plans; do
    xcrun simctl launch --terminate-running-process "$device" app.rass.mobile -RassScreen "$screen"
    sleep 10
    xcrun simctl io "$device" screenshot "previews/Rass-iPhone-$scale-$screen.png"
  done
done
