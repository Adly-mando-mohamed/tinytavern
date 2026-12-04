# TinyTavern on Android / Termux

This branch keeps the upstream application source and app configuration unchanged. The scripts here are a local-build path, not a claim that Termux is an officially supported Expo environment.

## What is checked

- Node.js, npm, Java and Git
- Android SDK platform 35 and build-tools 35.0.0
- NDK 26.1.10909125 and CMake while New Architecture remains enabled
- Expo native project generation and Gradle debug APK output

The scripts intentionally do not turn off New Architecture, change dependency versions, or use EAS/cloud APK builds as a workaround.

## Commands

From the repository root in Termux:

```sh
npm ci
bash scripts/termux-check.sh
bash scripts/termux-preflight.sh
bash scripts/termux-build-android.sh
```

Expected APK:
`android/app/build/outputs/apk/debug/app-debug.apk`

Install (with ADB available and a connected device):
`adb install -r android/app/build/outputs/apk/debug/app-debug.apk`

If preflight stops, read the first [STOP] message. Do not bypass missing SDK/NDK/CMake checks by editing app configuration. The Android SDK path can be supplied with ANDROID_HOME and ANDROID_SDK_ROOT; the NDK path can be supplied with ANDROID_NDK_HOME.

## Validation boundaries

GitHub Actions validates the TypeScript project and exports the Android JavaScript bundle. It does not produce an APK. The native Gradle build and final installation must be verified on the target Android phone.
