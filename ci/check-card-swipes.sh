#!/bin/bash
set -euo pipefail
device=$1
cli="$RUNNER_TEMP/rass-maestro"
mkdir -p "$cli"
curl --fail --silent --show-error --location --retry 3 https://github.com/mobile-dev-inc/Maestro/releases/download/cli-2.14.0/maestro.zip -o "$cli/maestro.zip"
echo "8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500  $cli/maestro.zip" | shasum -a 256 -c -
unzip -q "$cli/maestro.zip" -d "$cli"
export MAESTRO_CLI_NO_ANALYTICS=1
export JAVA_HOME=$(/usr/libexec/java_home -v 17+)
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
export PATH="$JAVA_HOME/bin:$PATH"
xcrun simctl list devices booted
# The last preview is the profile. Keep the running app and its route.
result=0
xcrun simctl io "$device" recordVideo --codec=h264 previews/Rass-swipes.mp4 &
recorder=$!
python3 - "$cli" "$device" <<'PYTHON' || result=$?
import subprocess, sys
cli, device = sys.argv[1:]
command = [cli + "/maestro/bin/maestro", "--device", device, "test",
           "--test-output-dir", cli + "/results", "ci/card-swipes.yaml"]
sys.exit(subprocess.run(command, timeout=900).returncode)
PYTHON
kill -INT "$recorder" || true
wait "$recorder" || true
for name in talk premiumScroll overview graph controls pinnedGraph restored back;do
  shot=$(find "$cli" "$PWD" "$HOME/.maestro" -name "Rass-$name.png" -print -quit 2>/dev/null || true)
  if [[ -n "$shot" && "$shot" != "$PWD/previews/Rass-$name.png" ]]; then
    cp "$shot" "previews/Rass-$name.png"
  fi
done
xcrun simctl io "$device" screenshot previews/Rass-last.png
if [[ "$result" == 0 ]]; then
  node mobile/scripts/preview-ready.cjs --deal-tabs previews/Rass-{overview,controls,pinnedGraph,restored}.png
fi
exit "$result"
