#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
APP_NAME="UltraCylinder"            # nom de la Web App Safari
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

# checks
[ -f "$ROOT/index.html" ] || { osascript -e 'display alert "index.html introuvable"'; exit 1; }
if lsof -i tcp:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  osascript -e "display alert \"Port $PORT déjà utilisé\""
  exit 1
fi

# -- lancer bun en arrière-plan --
"$BUN" serve "$ROOT" --port "$PORT" --host 127.0.0.1 >/dev/null 2>&1 &
BUN_PID=$!

cleanup() {
  if kill -0 "$BUN_PID" 2>/dev/null; then
    kill "$BUN_PID" 2>/dev/null || true
    sleep 0.4
    kill -9 "$BUN_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# attendre que le serveur réponde
for i in {1..20}; do
  if curl -fsS "$URL" >/dev/null 2>&1; then break; fi
  sleep 1
done

# -- s’assurer que la Web App Safari existe (macOS Sonoma+) --
if [ ! -d "$HOME/Applications/$APP_NAME.app" ]; then
  osascript <<APPLESCRIPT
set APP_NAME to "$APP_NAME"
set URL to "$URL"

tell application "Safari"
  activate
  try
    make new document with properties {URL:URL}
  on error
    make new document
    set URL of document 1 to URL
  end try
end tell
delay 1

tell application "System Events"
  tell process "Safari"
    set frontmost to true
    try
      click menu item "Ajouter au Dock" of menu "Fichier" of menu bar 1
    on error
      click menu item "Add to Dock" of menu "File" of menu bar 1
    end try
  end tell
end tell
delay 0.3
tell application "System Events" to keystroke APP_NAME
tell application "System Events" to key code 36 -- Return
APPLESCRIPT

  # attendre la création de l'app
  for i in {1..20}; do
    [ -d "$HOME/Applications/$APP_NAME.app" ] && break
    sleep 1
  done
fi

# -- ouvrir la Web App et attendre sa fermeture --
open -a "$APP_NAME" || { osascript -e "display alert \"Web App '$APP_NAME' introuvable\""; exit 1; }

# boucle: tant que le process web app existe, on laisse tourner bun
while osascript -e 'tell application "System Events" to return (exists process "'"$APP_NAME"'")' | grep -qi true; do
  sleep 1
done

# trap cleanup tuera bun automatiquement
exit 0
