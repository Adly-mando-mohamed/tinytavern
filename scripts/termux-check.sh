#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

[ -d node_modules ] || { echo "Dependencies missing. Run npm ci first." >&2; exit 1; }
echo "== TypeScript check =="
npx tsc --noEmit
echo
echo "== Expo Android bundle/export check =="
npx expo export --platform android
echo
echo "Checks completed."
