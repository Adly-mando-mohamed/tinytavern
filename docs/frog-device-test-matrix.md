# Frog Android device-test matrix

Branch: `integration/frog-device-test`  
Baseline: `c83e562764e344a4fbdc53d72f9d78f06ec0f1ce`  
Current integration scope: preserve every existing screen and stored feature while disabling language-model execution in this Frog build.

## Runtime contract

- Ordinary character chat uses the built-in reply, conversation-question, teaching-question, and shared conversation-library systems. It must not call OpenAI, OpenRouter, Ollama, or a local language-model endpoint.
- Interactive book screens, books, chapters, saved reading history, editing, restart, and illustration controls remain present. Story continuation is paused; no language-model request may be sent from BookChat.
- Provider settings and saved credentials remain stored and visible. They are dormant: no automatic model discovery, connection test, generation request, or Termux Ollama start/stop command is permitted.
- Image generation is a separate feature and remains configurable through its own endpoint. No default temporary ngrok host is assumed.
- Character-card browsing remains visible and uses an explicitly configured library base URL. No temporary ngrok host is assumed.
- No screen or navigation destination is removed by this integration.

## Screen and feature inventory

| Area | Required coverage | Current code/build status | Device verification |
|---|---|---|---|
| Home | Greeting, character/book previews, navigation, built-in conversation-mode notice | Present; provider warning replaced | Pending |
| Character chat | Character selection, per-character history, first/return greeting, reply matching, message edit/delete, attachments | Present; built-in reply path retained; no LLM service import in ChatScreen | Pending |
| Reply factory | Shared/private scopes, draft/pending/approved/disabled/archived lifecycle, review and edit behavior | Present; automated behavioral coverage is insufficient | Pending |
| Conversation library | Openings, return greetings, timing, character isolation | Present | Pending |
| Conversation question bank | Matching and response priority | Present | Pending |
| Teaching question bank | Unknown-question capture, suggested answer review, approval | Present | Pending |
| Character management | List, create, edit, detail, delete, search/filter, PNG import/export | Present | Pending |
| Character cards browser | Browse, pagination, detail, import as character/book | Present; server URL is now configurable | Pending; requires a valid user-provided server |
| Books | List, create, edit, detail, delete, import/export, cover handling | Present | Pending |
| Book chat/reader | Existing chapters, per-book history, message edit/delete, restart, page state | Present; continuation is paused and input disabled | Pending |
| Book illustrations | Generate/insert/regenerate illustrations independently of story continuation | Present; uses image-generation service | Pending; requires configured image service |
| Gallery | Generated-image list, preview, save to device media library | Present | Pending; Android media permission behavior must be checked |
| Image generation | Prompt, orientation, endpoint, auth, model/options calls | Separate from LLM and retained; endpoint no longer has a hard-coded temporary default | Pending; requires configured image service |
| Settings | Provider selector and credentials, image provider, connection controls | Provider UI retained; LLM discovery/tests disabled; image test remains separate | Pending |
| Termux Ollama controls | Existing UI and setup explanation | UI retained but status polling and start/stop/model actions disabled | Pending |
| Profile | User profile and avatar persistence | Present | Pending |
| Navigation | Stack routes and bottom navigation | Existing routes retained | Pending |
| Storage | AsyncStorage settings/messages/profile; document-directory images | Present; legacy settings migration exists | Pending |
| Import rollback | PNG/card/book parsing, file copy and rollback on failure | Best-effort rollback paths exist; failure cases need testing | Pending |
| Animated media | GIF build flag; APNG and Animated WebP rendering | GIF packaging configured; device rendering not proven; APNG/WebP unverified | Pending |
| RTL/layout | Arabic RTL, directional spacing, safe areas, keyboard resizing | Not proven; inspect physical left/right styles and verify on device | Pending |
| Android packaging | Android 16, ARM64-only APK, embedded JS bundle, localhost network policy | CI workflow validates ARM64 and embedded bundle when build completes | Pending |
| Privacy | No API-key logging, no LLM network traffic, character memory separation | LLM paths disabled in current build; verify runtime network behavior | Pending |

## Data-integrity findings to resolve deliberately

- `CharacterStorageService.deleteCharacter` removes the character record and attempts avatar cleanup, but does not currently remove that character's `chat_messages_<characterId>` history or `character_learned_replies_<characterId>` data and learning attachments. This can leave orphaned private data.
- `BookStorageService.deleteBook` removes the book record and attempts cover cleanup, but does not currently clear the book's `chat_messages_<bookId>` history.
- Do not add automatic cascade deletion until the retention/confirmation behavior is explicitly designed. A deletion must not silently destroy learning or conversation data.
- Import rollback is best-effort. Exercise failures after file creation and before metadata persistence.
- Do not merge character-specific knowledge into the shared reply library automatically.

## Android device acceptance checklist

- Install the generated APK on an ARM64 Android 16 device and confirm package `com.virkill.tinytavern`.
- Confirm launch, every navigation route, modal, menu, tab, and bottom-navigation item.
- Confirm edge-to-edge status/navigation bars do not cover content; test top/bottom safe areas, gesture navigation, three-button navigation, keyboard open/close, and screen rotation behavior.
- Test Arabic/RTL layout and directional icons/spacing.
- Test image picker and Gallery media permissions on Android 13+ and Android 16.
- Test image save, file access, large images, app restart, and storage persistence.
- Test GIF playback and explicitly record APNG/Animated WebP as unsupported until proven.
- Verify no LLM-provider network calls occur when opening Settings, switching providers, entering BookChat, or pressing disabled controls.
- Verify image generation calls only the configured image endpoint and character-card browsing only the configured library endpoint.
- Verify character A's history and private replies never appear under character B.
- Verify failed imports do not leave broken records or files.

## Automated checks and known limits

- JavaScript CI: shell syntax, `git diff --check`, `npm ci`, `npx tsc --noEmit`, and Expo Android export.
- Android CI: Expo prebuild, embedded JavaScript bundle, GIF configuration, Gradle `assembleDebug`, APK existence, ARM64 native-library check, embedded bundle check, SHA-256, and artifact upload.
- There is no dedicated behavioral test suite currently defined in `package.json`; CI success is not proof that chat matching, learning, data retention, RTL, permissions, or media playback work on a physical phone.
- Current dependency audit previously reported 50 advisories: 3 critical, 20 high, 25 moderate, and 2 low. Do not run `npm audit fix --force` or perform an Expo/React Native major upgrade without compatibility analysis.
- The Android 16 edge-to-edge behavior must be confirmed on-device. Removing the unsupported `edgeToEdgeEnabled` config avoided a missing theme resource reference; it is not proof that all insets are correct.

## Release gate

Do not describe the APK as device-tested. Do not merge this branch to `main`. Before requesting user testing, require successful CI on the final source commit, verified APK artifact/checksum/ARM64 contents, and a clear list of the device checks still awaiting the user's phone.
