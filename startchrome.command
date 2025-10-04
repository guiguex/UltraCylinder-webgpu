#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"

APP_TITLE="UltraCylinder"
PORT=9090
ROOT="$DIR/public"
URL="http://127.0.0.1:${PORT}/index.html"

# bun local (./bun) sinon PATH
BUN="$DIR/bun"
if [ ! -x "$BUN" ]; then
  BUN="$(command -v bun || true)"
fi
if [ -z "${BUN:-}" ]; then
  osascript -e 'display alert "bun introuvable" message "Placez le binaire « bun » à la racine ou installez Bun."'
  exit 1
fi

# Chrome binaire (préférence stable)
CANDIDATES=(
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"
  "/Applications/Chromium.app/Contents/MacOS/Chromium"
)
CHROME=""
for c in "${CANDIDATES[@]}"; do
  [ -x "$c" ] && CHROME="$c" && break
done
# Dernier recours: PATH (peu probable sur mac)
[ -z "$CHROME" ] && CHROME="$(command -v google-chrome || true)"
if [ -z "${CHROME:-}" ]; then
  osascript -e 'display alert "Google Chrome introuvable" message "Installez Google Chrome pour le mode fenêtre app (--app)."'
  exit 1
fi

# Sanity checks
[ -f "$ROOT/index.html" ] || { osascript -e 'display alert "index.html introuvable" message "Assurez-vous que public/index.html existe."'; exit 1; }
if lsof -i tcp:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  osascript -e "display alert \"Port $PORT déjà utilisé\""
  exit 1
fi

# Lancer bun en arrière-plan
"$BUN" serve "$ROOT" --port "$PORT" --host 127.0.0.1 >/dev/null 2>&1 &
BUN_PID=$!

cleanup() {
  # tuer Chrome app dédié (si on l'a lancé via ce script)
  if [ -n "${CHROME_PID:-}" ] && kill -0 "$CHROME_PID" 2>/dev/null; then
    kill "$CHROME_PID" 2>/dev/null || true
    sleep 0.3
  fi
  # tuer bun
  if [ -n "${BUN_PID:-}" ] && kill -0 "$BUN_PID" 2>/dev/null; then
    kill "$BUN_PID" 2>/dev/null || true
    sleep 0.3
    kill -9 "$BUN_PID" 2>/dev/null || true
  fi
  # nettoyer le profil temporaire
  if [ -n "${PROFILE_DIR:-}" ] && [ -d "$PROFILE_DIR" ]; then
    rm -rf "$PROFILE_DIR" || true
  fi
}
trap cleanup EXIT INT TERM

# Attendre que le serveur réponde
for i in {1..20}; do
  if curl -fsS "$URL" >/dev/null 2>&1; then break; fi
  sleep 1
done

# Lancer Chrome en fenêtre app avec un profil isolé (process dédié)
PROFILE_DIR="$(mktemp -d -t uc-chrome-XXXXXX)"
"$CHROME" \
  --app="$URL" \
  --user-data-dir="$PROFILE_DIR" \
  --no-first-run \
  --no-default-browser-check \
  --new-window \
  --window-size=1280,800 \
  --class="$APP_TITLE" \
  >/dev/null 2>&1 &
CHROME_PID=$!

# Attendre la fermeture de cette fenêtre (process dédié)
wait $CHROME_PID || true

# trap cleanup s'occupe d'arrêter bun + nettoyer
exit 0
