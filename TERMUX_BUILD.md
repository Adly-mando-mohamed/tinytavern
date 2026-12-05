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

The integration branch now has two GitHub Actions workflows:

- JavaScript validation checks the Termux shell-script syntax, runs `git diff --check`, installs the locked npm dependencies, runs TypeScript validation, and exports the Android JavaScript bundle.
- Android debug APK builds an ARM64-only debug APK in GitHub Actions. It verifies that the APK contains the embedded JavaScript bundle and ARM64 native libraries, calculates a SHA-256 checksum, and uploads the APK artifact.

The GitHub Actions APK build is separate from the experimental on-device Termux build path described above. A successful CI build does not prove that the APK installs or behaves correctly on the target phone. Physical-device checks—including installation, navigation, RTL, permissions, storage, chat behavior, and animated-media playback—remain pending and are tracked in `docs/frog-device-test-matrix.md`.

The Termux preflight still checks for its specifically documented SDK platform 35, build-tools 35.0.0, NDK 26.1.10909125, and CMake installation. Do not assume that a successful GitHub Actions build means those components are installed locally on the phone.
