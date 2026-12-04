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
have java || fail "Java is missing. Install a supported OpenJDK package in Termux."
have git || fail "Git is missing. Install it with: pkg install git"
[ "$(uname -m)" = "aarch64" ] || fail "This Termux build path currently targets ARM64 (aarch64)."

# Prefer explicit user configuration; otherwise detect the SDK path known on this device.
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ]; then
  if [ -d "$HOME/AndroidOpenCLProbe/sdk" ]; then
    SDK="$HOME/AndroidOpenCLProbe/sdk"
  elif [ -d "$HOME/Android/Sdk" ]; then
    SDK="$HOME/Android/Sdk"
  else
    fail "Android SDK not found. Set ANDROID_HOME to the SDK directory."
  fi
fi
SDK="$(cd "$SDK" 2>/dev/null && pwd)" || fail "Android SDK directory does not exist: $SDK"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
printf 'Android SDK: %s\n' "$SDK"

[ -f "$SDK/platforms/android-35/android.jar" ] || fail "Android SDK platform 35 is missing. This Expo SDK 53 project expects compile SDK 35; platform 36/37 is not an automatic substitute."
[ -x "$SDK/build-tools/35.0.0/aapt2" ] || [ -f "$SDK/build-tools/35.0.0/aapt2" ] || fail "Android build-tools 35.0.0 (aapt2) are missing."

if [ "${NEW_ARCH_ENABLED:-true}" = "true" ]; then
  NDK="${ANDROID_NDK_HOME:-${ANDROID_NDK_ROOT:-$SDK/ndk/26.1.10909125}}"
  [ -f "$NDK/source.properties" ] || fail "NDK 26.1.10909125 is missing. Expected it at $NDK."
  NDK_REV="$(sed -n 's/^Pkg.Revision[[:space:]]*=[[:space:]]*//p' "$NDK/source.properties" | head -n 1)"
  [ "$NDK_REV" = "26.1.10909125" ] || fail "Wrong NDK version at $NDK (found: ${NDK_REV:-unknown}; required: 26.1.10909125)."
  export ANDROID_NDK_HOME="$NDK"
  export ANDROID_NDK_ROOT="$NDK"

  CMAKE=""
  if [ -n "${CMAKE_HOME:-}" ] && [ -x "$CMAKE_HOME/bin/cmake" ]; then
    CMAKE="$CMAKE_HOME"
  elif [ -n "${CMAKE_HOME:-}" ] && [ -x "$CMAKE_HOME" ]; then
    CMAKE="$(dirname "$(dirname "$CMAKE_HOME")")"
  elif [ -d "$SDK/cmake" ]; then
    while IFS= read -r candidate; do
      if [ -x "$candidate/bin/cmake" ]; then CMAKE="$candidate"; fi
    done < <(find "$SDK/cmake" -mindepth 1 -maxdepth 1 -type d | sort -V)
  fi
  [ -n "$CMAKE" ] || fail "Android CMake is missing. Expected an executable at $SDK/cmake/<version>/bin/cmake."
  export CMAKE_HOME="$CMAKE"
  printf 'NDK: %s (%s)\n' "$NDK" "$NDK_REV"
  printf 'CMake: %s\n' "$CMAKE"
fi

[ -f package.json ] || fail "Run this script from the TinyTavern project."
[ -f package-lock.json ] || fail "package-lock.json is missing."
[ -d node_modules ] || fail "Dependencies are not installed. Run npm ci first."

printf '\n[OK] Required SDK/NDK/CMake paths and project dependencies detected.\n'
