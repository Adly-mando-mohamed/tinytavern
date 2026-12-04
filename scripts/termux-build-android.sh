#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "== TinyTavern Android debug build on Termux =="
bash scripts/termux-preflight.sh

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ]; then
  if [ -d "$HOME/AndroidOpenCLProbe/sdk" ]; then SDK="$HOME/AndroidOpenCLProbe/sdk"; else SDK="$HOME/Android/Sdk"; fi
fi
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/35.0.0:$PATH"

if [ "${NEW_ARCH_ENABLED:-true}" = "true" ]; then
  export ANDROID_NDK_HOME="${ANDROID_NDK_HOME:-${ANDROID_NDK_ROOT:-$SDK/ndk/26.1.10909125}}"
  export ANDROID_NDK_ROOT="$ANDROID_NDK_HOME"
fi

echo
echo "[1/3] Generating native Android project (Expo prebuild)"
npx expo prebuild --platform android
# Enable animated GIF rendering in React Native Image on Android.
if [ -f android/gradle.properties ] && ! grep -q '^expo\.gif\.enabled=' android/gradle.properties; then
  printf '\nexpo.gif.enabled=true\n' >> android/gradle.properties
fi
node scripts/enable-debug-js-bundle.cjs

# Termux uses its native aapt2 wrapper when available; keep any existing
# project-specific override untouched.
if [ -n "${PREFIX:-}" ] && [ -x "$PREFIX/bin/aapt2" ] && [ -f android/gradle.properties ]; then
  if ! grep -q '^android\.aapt2FromMavenOverride=' android/gradle.properties; then
    printf '\nandroid.aapt2FromMavenOverride=%s\n' "$PREFIX/bin/aapt2" >> android/gradle.properties
  fi
fi

[ -x android/gradlew ] || chmod +x android/gradlew
echo
echo "[2/3] Building debug APK with the generated Gradle wrapper (max 2 workers)"
cd android
./gradlew --no-daemon --max-workers=2 --stacktrace -PreactNativeArchitectures=arm64-v8a assembleDebug
cd "$ROOT"

APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
[ -s "$APK" ] || { echo "[ERROR] Gradle completed but APK was not found." >&2; exit 1; }

echo
echo "[3/3] APK created:"
ls -lh "$APK"
if command -v sha256sum >/dev/null 2>&1; then sha256sum "$APK"; fi
echo
echo "Install with: adb install -r \"$APK\""
