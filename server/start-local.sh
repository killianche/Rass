#!/usr/bin/env bash
# Install this Rass checkout on the project host. Only the loopback interface is used.
set -euo pipefail
cd "$(dirname "$0")/.."
runtime="$PWD/.local/rass-runtime"
if [[ ${1:-} == --check ]]; then
  runtime="$(mktemp -d)"
  trap 'rm -rf -- "$runtime"' EXIT
fi
mkdir -p "$runtime"/{server,mobile/src}
chmod 755 "$runtime" "$runtime"/{server,mobile,mobile/src}
install -m 644 server/{access,api,owner,validate,notifications}.mjs "$runtime/server"
install -m 644 mobile/src/{team,commands,store,shops,workday,lifecycle,timeline,bulk,market,models,notifications}.mjs "$runtime/mobile/src"
# Import the exact runtime before touching systemd. Check mode uses an empty
# directory so leftover modules from a previous installation cannot mask gaps.
(cd "$runtime" && node --input-type=module -e 'import "./server/api.mjs"')
if [[ ${1:-} == --check ]]; then
  exit 0
fi
if [[ "$PWD" != /root/projects/Rass ]]; then
  echo 'Adjust BindReadOnlyPaths in rass-api.service for this checkout before deploying.' >&2
  exit 1
fi
install -m 644 server/rass-api.service /etc/systemd/system/rass-api.service
systemctl daemon-reload
systemctl enable rass-api.service
systemctl restart rass-api.service
