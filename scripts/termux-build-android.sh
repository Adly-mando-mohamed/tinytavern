#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "== TinyTavern Android debug build on Termux =="
bash scripts/termux-preflight.sh

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/35.0.0:$PATH"

echo
echo "[1/3] Generating native Android project (Expo prebuild)"
npx expo prebuild --platform android

[ -x android/gradlew ] || chmod +x android/gradlew
echo
echo "[2/3] Building debug APK with the generated Gradle wrapper"
cd android
./gradlew --no-daemon --stacktrace assembleDebug
cd "$ROOT"

APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
[ -s "$APK" ] || { echo "[ERROR] Gradle completed but APK was not found." >&2; exit 1; }

echo
echo "[3/3] APK created:"
ls -lh "$APK"
if command -v sha256sum >/dev/null 2>&1; then sha256sum "$APK"; fi
echo
echo "Install with: adb install -r \"$APK\""
