#!/bin/sh
# Run within an existing graphical session; Chromium supplies the window surface.
set -eu
STRATUM_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
STRATUM_PORT=${STRATUM_PORT:-4173}
STRATUM_BROWSER=''
for candidate in chromium chromium-browser google-chrome; do
  if command -v "$candidate" >/dev/null 2>&1; then
    STRATUM_BROWSER=$candidate
    break
  fi
done
if [ -z "$STRATUM_BROWSER" ]; then
  echo 'Install Chromium first, then run this launcher inside a Linux graphical session.' >&2
  exit 1
fi
python3 "$STRATUM_ROOT/native/host.py" --port "$STRATUM_PORT" &
STRATUM_HOST_PID=$!
trap 'kill "$STRATUM_HOST_PID" 2>/dev/null || true' EXIT HUP INT TERM
python3 - "$STRATUM_PORT" <<'PY'
import sys, time, urllib.request
for attempt in range(30):
    try:
        with urllib.request.urlopen('http://127.0.0.1:' + sys.argv[1] + '/api/state', timeout=1) as r:
            if r.status == 200: break
    except OSError:
        time.sleep(.2)
else:
    raise SystemExit('The local host did not start.')
PY
kill -0 "$STRATUM_HOST_PID" # Never attach to a preexisting, unrelated listener.
"$STRATUM_BROWSER" --user-data-dir="${XDG_DATA_HOME:-$HOME/.local/share}/stratum/browser" --app="http://127.0.0.1:$STRATUM_PORT" --start-fullscreen --no-first-run
