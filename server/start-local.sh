#!/usr/bin/env bash
# Install this Rass checkout on the project host. Only the loopback interface is used.
set -euo pipefail
cd "$(dirname "$0")/.."
runtime="$PWD/.local/rass-runtime"
mkdir -p "$runtime"/{server,mobile/src}
chmod 755 "$runtime" "$runtime"/{server,mobile,mobile/src}
install -m 644 server/{access,api,owner,validate}.mjs "$runtime/server"
install -m 644 mobile/src/{team,commands,store,shops,workday,lifecycle}.mjs "$runtime/mobile/src"
if [[ "$PWD" != /root/projects/Rass ]]; then
  echo 'Adjust BindReadOnlyPaths in rass-api.service for this checkout before deploying.' >&2
  exit 1
fi
install -m 644 server/rass-api.service /etc/systemd/system/rass-api.service
systemctl daemon-reload
systemctl enable rass-api.service
systemctl restart rass-api.service
