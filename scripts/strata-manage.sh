#!/usr/bin/env bash
# strata-manage.sh — Install, run, maintain, and remove Strata local AI on macOS (Apple Silicon).
set -euo pipefail

STRATA_BIN="${STRATA_BIN:-$HOME/.local/bin/strata}"
STRATA_PORT="${STRATA_PORT:-30083}"
STRATA_FAMILY="${STRATA_FAMILY:-inkling-2-mini}"
STRATA_MODEL="${STRATA_MODEL:-sq-10}"
STRATA_CONTEXT="${STRATA_CONTEXT:-128k}"

usage() {
  cat <<EOF
Usage: $(basename "$0") <command>

Commands:
  install     Download and verify Strata Terminal (~/.local/bin/strata)
  plan        Preview model download & memory fit without changing anything
  run         Launch Strata inference server in background on port $STRATA_PORT
  serve       Serve the Control Deck UI + same-origin /api/strata proxy on port 30082
  bridge      Connect this MacBook Pro to the Fly.io Control Deck over WebSocket
  hello       Send a Hello World prompt to http://127.0.0.1:$STRATA_PORT/v1/chat/completions
  status      Show running server status and installed components
  maintain    Run doctor, check for updates, and inspect logs
  update      Safely update Strata engine & terminal
  stop        Stop the running Strata server
  uninstall   Stop Strata and remove binaries, components, models, and state
EOF
}

cmd_install() {
  echo "Installing Strata Terminal..."
  tmp_script="$(mktemp /tmp/strata-install.XXXXXX.sh)"
  curl -fsSL --connect-timeout 15 --max-time 120 \
    https://github.com/Niko1221/Strata/releases/latest/download/install.sh \
    -o "$tmp_script"
  sh "$tmp_script"
  rm -f "$tmp_script"
  "$STRATA_BIN" --version
}

cmd_plan() {
  "$STRATA_BIN" launch --plan \
    --family "$STRATA_FAMILY" \
    --model "$STRATA_MODEL" \
    --context "$STRATA_CONTEXT" \
    --vision off \
    --port "$STRATA_PORT"
}

cmd_run() {
  "$STRATA_BIN" launch \
    --family "$STRATA_FAMILY" \
    --model "$STRATA_MODEL" \
    --context "$STRATA_CONTEXT" \
    --vision off \
    --tune skip \
    --access local \
    --port "$STRATA_PORT" \
    --yes --no-tui
}

cmd_serve() {
  python3 "$(dirname "$0")/serve-ui.py" "${1:-30082}"
}

cmd_bridge() {
  node "$(dirname "$0")/bridge.mjs"
}

cmd_hello() {
  curl -fsSL "http://127.0.0.1:${STRATA_PORT}/v1/chat/completions" \
    -H "Content-Type: application/json" \
    -d '{
      "messages": [
        {"role": "user", "content": "Hello World! Introduce yourself in two sentences and confirm you are running locally on Apple Silicon."}
      ],
      "max_tokens": 180,
      "temperature": 0.2
    }'
  echo ""
}

cmd_status() {
  "$STRATA_BIN" launch --status || true
  "$STRATA_BIN" components || true
}

cmd_maintain() {
  "$STRATA_BIN" doctor
  "$STRATA_BIN" update --check || true
  "$STRATA_BIN" logs --lines 20 || true
}

cmd_update() {
  "$STRATA_BIN" update --yes --stop-model --start-again
}

cmd_stop() {
  "$STRATA_BIN" launch --stop
}

cmd_uninstall() {
  echo "Stopping any running Strata instance..."
  "$STRATA_BIN" launch --stop 2>/dev/null || true
  echo "Removing Strata binary, components, models, and state..."
  rm -f "$HOME/.local/bin/strata"
  rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/strata"
  rm -rf "$HOME/.strata"
  echo "Strata has been completely removed."
}

case "${1:-}" in
  install)   cmd_install ;;
  plan)      cmd_plan ;;
  run)       cmd_run ;;
  serve)     cmd_serve "${2:-30082}" ;;
  bridge)    cmd_bridge ;;
  hello)     cmd_hello ;;
  status)    cmd_status ;;
  maintain)  cmd_maintain ;;
  update)    cmd_update ;;
  stop)      cmd_stop ;;
  uninstall) cmd_uninstall ;;
  *)         usage; exit 1 ;;
esac
