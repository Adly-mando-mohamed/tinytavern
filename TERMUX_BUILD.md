# TinyTavern on Android / Termux

This branch keeps the upstream application source and app configuration unchanged. These scripts provide an experimental local-build path; Termux is not an officially supported Expo Android build environment.

## What is checked

- ARM64 Termux, Node.js, npm, Java and Git
- Android SDK platform 35 and build-tools 35.0.0
- Exact NDK 26.1.10909125 while New Architecture is enabled
- An installed CMake executable under the Android SDK
- Installed npm dependencies

The preflight prefers explicit ANDROID_HOME / ANDROID_SDK_ROOT settings. If neither is set, it detects `~/AndroidOpenCLProbe/sdk` (the SDK path used on the target phone), then `~/Android/Sdk`.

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

If preflight stops, follow the first [STOP] message. Do not bypass missing SDK/NDK/CMake checks by editing app configuration or disabling New Architecture without compatibility testing. NDK and CMake must be installed at the versions/locations expected by the generated native project. Set ANDROID_NDK_HOME only to the exact NDK 26.1.10909125 directory.

## Validation boundaries

GitHub Actions validates TypeScript and exports the Android JavaScript bundle. It does not produce an APK. The native Gradle build and final installation must be verified on the target Android phone.

The target phone's previously inspected SDK did not contain platform 35, NDK 26.1.10909125, or an SDK CMake installation. Therefore the preflight may correctly stop until those components are installed; platform 36/37 alone is not treated as a substitute for compile SDK 35.
