// The installer and the short "can't install" scripts, as text. index.ts serves them.
import { BUNDLE, VERSION } from "./bundle.ts";

export function message(text: string) {
  return `#!/bin/bash\nprintf '\\n\\033[31m%s\\033[0m\\n\\n' ${JSON.stringify(text)} >&2\nexit 1\n`;
}

export function installer(code: string) {
  const bundle = BUNDLE.match(/.{1,76}/g)!.join("\n");
  return `#!/bin/bash
# UNI Advisors engine installer, for one Mac, with a one-time code from the Engine page in the desk.
# Everything goes in one folder; nothing else on the Mac changes. To remove it later:
#   launchctl bootout gui/$(id -u)/com.madmonkey.uni-engine; rm -f ~/Library/LaunchAgents/com.madmonkey.uni-engine.plist
#   rm -rf ~/Library/Application\\ Support/UNI\\ Advisors\\ Engine
set -euo pipefail

CODE="${code}"
VERSION="${VERSION}"
APP="\${UNI_ENGINE_HOME:-$HOME/Library/Application Support/UNI Advisors Engine}"
LABEL="com.madmonkey.uni-engine"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

say() { printf '\\n\\033[1m%s\\033[0m\\n' "$1"; }
fail() { printf '\\n\\033[31m%s\\033[0m\\n\\n' "$1" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || fail "This installer is for a Mac."
say "Setting up the UNI Advisors engine. This takes about a minute."

# An engine already on this Mac stops while it's replaced. Its data (Instagram session, proxy) is kept.
if [ -z "\${UNI_ENGINE_NO_SERVICE:-}" ]; then launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true; fi

mkdir -p "$APP/data" "$APP/bin"
chmod 700 "$APP/data"

# 1. The engine.
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
base64 -D > "$TMP/engine.tgz" <<'B64'
${bundle}
B64
tar -xzf "$TMP/engine.tgz" -C "$APP"

# 2. Python for the engine: its own copy, kept inside its folder, so nothing else on the Mac can break it.
export UV_INSTALL_DIR="$APP/bin" UV_NO_MODIFY_PATH=1 UV_PYTHON_INSTALL_DIR="$APP/python" UV_PYTHON_PREFERENCE=only-managed UV_CACHE_DIR="$APP/cache"
if [ ! -x "$APP/bin/uv" ]; then
  curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null 2>&1 || fail "Couldn't download Python. Check the internet connection, then run the command again."
fi
if [ ! -x "$APP/.venv/bin/python" ]; then
  "$APP/bin/uv" venv --quiet --python 3.12 "$APP/.venv" >/dev/null 2>&1 || fail "Couldn't set up Python. Run the command again."
fi
"$APP/bin/uv" pip install --quiet --python "$APP/.venv/bin/python" -r "$APP/requirements.txt" >/dev/null 2>&1 || fail "Couldn't install the engine's parts. Check the internet connection, then run the command again."
rm -rf "$APP/cache"

# 3. Link it to the desk. This spends the code.
"$APP/.venv/bin/python" "$APP/run.py" pair "$CODE" || fail "Couldn't connect to the desk. Get a new command on the Engine page and try again."

# 4. Keep it running: now, whenever this Mac starts, and again if it ever stops. While it runs, a Mac that's
#    plugged in doesn't go to sleep.
if [ -n "\${UNI_ENGINE_NO_SERVICE:-}" ]; then say "Installed (no background service, as asked)."; exit 0; fi
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/caffeinate</string>
    <string>-s</string>
    <string>$APP/.venv/bin/python</string>
    <string>$APP/run.py</string>
    <string>--service</string>
  </array>
  <key>WorkingDirectory</key><string>$APP</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$APP/data/service.log</string>
  <key>StandardErrorPath</key><string>$APP/data/service.log</string>
</dict>
</plist>
PLIST
launchctl bootstrap "gui/$(id -u)" "$PLIST" || fail "Couldn't start the engine. Restart the Mac and run the command again."

say "Done. The engine is running. Go back to the desk: step 1 turns green in a few seconds."
`;
}
