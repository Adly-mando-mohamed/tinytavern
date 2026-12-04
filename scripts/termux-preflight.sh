#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

fail() { printf '\n[STOP] %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

printf '%s\n' 'TinyTavern / Termux preflight' '-----------------------------'
printf 'Project: %s\n' "$ROOT"
printf 'Architecture: %s\n' "$(uname -m)"
printf 'Node: '; node --version 2>/dev/null || echo missing
printf 'npm: '; npm --version 2>/dev/null || echo missing
printf 'Java: '; java -version 2>&1 | head -n 1 || true

have node || fail "Node.js is missing. Install it with: pkg install nodejs"
have npm || fail "npm is missing."
have java || fail "Java is missing. Install it with: pkg install openjdk-17"
have git || fail "Git is missing. Install it with: pkg install git"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
printf 'Android SDK: %s\n' "$SDK"
[ -d "$SDK" ] || fail "Android SDK directory not found. Set ANDROID_HOME to your SDK directory."
[ -f "$SDK/platforms/android-35/android.jar" ] || fail "Android platform 35 is missing. Expo SDK 53's generated Android project expects compile SDK 35."
[ -x "$SDK/build-tools/35.0.0/aapt2" ] || [ -x "$SDK/build-tools/35.0.0/aapt" ] || fail "Android build-tools 35.0.0 are missing."
if [ "${NEW_ARCH_ENABLED:-true}" = "true" ]; then
  [ -n "${ANDROID_NDK_HOME:-}" ] || [ -n "${ANDROID_NDK_ROOT:-}" ] || [ -d "$SDK/ndk/26.1.10909125" ] || fail "NDK 26.1.10909125 is missing. New Architecture is enabled; do not disable it blindly."
  [ -n "${CMAKE_HOME:-}" ] || [ -d "$SDK/cmake" ] || fail "Android CMake is missing."
fi

[ -f package.json ] || fail "Run this script from the TinyTavern project."
[ -f package-lock.json ] || fail "package-lock.json is missing."
[ -d node_modules ] || fail "Dependencies are not installed. Run npm ci first."
printf '\n[OK] Basic Termux and Android build prerequisites detected.\n'
