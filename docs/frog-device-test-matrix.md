# Frog Android device-test matrix

Branch: `integration/frog-device-test`  
Current integration scope: built-in character conversation systems, local data, books and previously saved media. Model-provider, image-generation, and runtime Termux integrations are removed.

## Runtime contract

- Ordinary character chat uses the built-in reply, conversation-question, teaching-question, and shared conversation-library systems. It must not call OpenAI, OpenRouter, Ollama, or any local language-model endpoint.
- No model-provider service, API-key entry, model discovery, connection test, or model-generation path is part of this Frog build.
- Existing legacy provider settings may remain in old local storage, but Frog no longer reads them for network connections or exposes them in Settings. They are not migrated into active provider configuration.
- Interactive book screens, books, chapters, saved reading history, editing, and restart remain available. Story continuation is paused.
- Previously saved story illustrations remain visible. Users may remove an attached illustration through the existing manual delete action; no insert, generate, or regenerate action is available.
- Image generation, its service, settings, and generation screen are removed. Existing gallery records and files are retained for viewing and manual management.
- Character and book images already saved by earlier versions remain readable. This change does not delete or migrate those files.
- The optional Character Cards Library browser remains available and uses only an explicitly configured base URL.
- Online conversation search is deferred and excluded from the current release. No search composer, per-request approval, WebView, or automatic external lookup should appear in the normal chat flow.
- Termux is a build environment only. The app contains no Termux runtime module, status check, permission request, or command execution.

## Screen and feature inventory

| Area | Required coverage | Current source status | Device verification |
|---|---|---|---|
| Home | Greeting, character/book previews, navigation, built-in conversation-mode notice | Present; no provider setup prompts | Pending |
| Character chat | Character selection, per-character history, greetings, reply matching, message edit/delete, attachments | Local replies; natural fallback on miss; no inline teaching/search form; edited fallback becomes private pending-review suggestion | Pending |
| Reply factory | Shared/private scopes, draft/pending/approved/disabled/archived lifecycle, review and edit behavior | Present; behavioral coverage requires validation | Pending |
| Conversation library | Openings, return greetings, timing, character isolation | Present | Pending |
| Conversation question bank | Matching and response priority | Present | Pending |
| Teaching question bank | Manage teaching prompt templates and review suggestions outside live chat | Factory management/review surfaces remain; no live-chat teaching interruption | Pending |
| Character management | List, create, edit, detail, delete, search/filter, PNG import/export | Present | Pending |
| Character cards browser | Browse, pagination, detail, import as character/book | Present; server URL is configurable | Pending; requires a valid user-provided server |
| Books | List, create, edit, detail, delete, import/export, cover handling | Present | Pending |
| Book chat/reader | Existing chapters, per-book history, message edit/delete, restart, page state | Present; continuation is paused and input disabled | Pending |
| Existing story illustrations | Display old attachments and allow manual deletion | Present; no insert/generate/regenerate UI or service | Pending |
| Gallery | Display and manage previously saved gallery images | Present; no image generation or download-to-gallery action | Pending |
| Settings | Character Cards Library base URL only | Present; model and image-generation provider settings removed | Pending |
| Online conversation search | Deferred; normal chat remains uninterrupted and local | Excluded from current release; no composer, approvals, WebView, or network lookup | Not applicable |
| Termux runtime | No app-to-Termux interaction | Native module, controls, and service removed; Termux remains optional build environment | Confirm no runtime permission or command request |
| Profile | User profile and avatar persistence | Present | Pending |
| Navigation | Stack routes and bottom navigation | Existing app routes retained; generation route absent | Pending |
| Storage | AsyncStorage settings/messages/profile; app-private images | Existing user data and image references retained | Pending |
| Import rollback | PNG/card/book parsing, file copy and rollback on failure | Best-effort rollback paths exist; failure cases need testing | Pending |
| Animated media | GIF build flag; APNG and Animated WebP rendering | GIF packaging configured; device rendering not proven; APNG/WebP unverified | Pending |
| RTL/layout | Arabic RTL, directional spacing, safe areas, keyboard resizing | Not proven; verify on device | Pending |
| Android packaging | Android 16, ARM64-only APK, embedded JS bundle, localhost network policy | CI workflow defines these checks; no current verification run | Pending |
| Privacy | No model API traffic, no Termux commands, character-memory separation | Source paths removed; runtime network behavior still needs device verification | Pending |
| Deletion integrity | Character/book logical deletion, stale-write barrier, private-data retention, shared-media references | Persistent per-ID markers hide deleted records; book-list and chat-history stale writes are blocked. Private reply/history data is retained, not erased. Runtime failure paths remain untested | Pending |

## Data-integrity findings to resolve deliberately

- `CharacterStorageService.deleteCharacter` currently removes the character record and attempts avatar cleanup. It does not currently remove that character's `chat_messages_<characterId>` history or `character_learned_replies_<characterId>` data and learning attachments. This can leave orphaned private data.
- `BookStorageService.deleteBook` currently removes the book record and attempts cover cleanup, but does not currently clear the book's `chat_messages_<bookId>` history.
- The private-review branch's character-deletion sequence removes private replies/learning and transcript data before writing the updated character list. If the final character-list write fails, private data may already be lost while the character record remains. Do not transplant this sequence.
- The private-review branch's book-deletion implementation includes story-specific tombstone and preparation behavior. Do not copy the whole service into the current scope; story continuation remains paused.
- Deletion policy remains conservative: persistent character/book tombstones provide logical deletion and block stale chat-history writes. Do not silently cascade-delete conversations or learned knowledge; associated private data is retained under the deleted ID.
- Tombstones are written before primary-list updates and remain authoritative if a later list write fails. They are intentionally retained; no marker compaction or ID reuse is implemented.
- Book-list writes filter tombstoned IDs to prevent stale full-list writes from restoring deleted books. Character/book reads also filter tombstoned IDs.
- Marker coverage does not yet guard every private reply-factory mutation or every stale screen action. Such paths may leave orphaned private data; do not claim full cleanup or erasure.
- Any future cleanup must be idempotent, scoped to the exact character/book ID, protected against stale writes, and must preserve shared media still referenced elsewhere.
- Import rollback is best-effort. Exercise failures after file creation and before metadata persistence.
- Do not merge character-specific knowledge into the shared reply library automatically.
- Do not delete old gallery, character, book, or story-image files as part of removing generation. Some are referenced by saved records and must remain readable.

## Android device acceptance checklist

- Install the generated APK on an ARM64 Android device and confirm package `com.virkill.tinytavern`.
- Confirm launch, every navigation route, modal, menu, tab, and bottom-navigation item.
- Confirm edge-to-edge status/navigation bars do not cover content; test safe areas, gesture navigation, three-button navigation, keyboard open/close, and screen rotation.
- Test Arabic/RTL layout and directional icons/spacing.
- Test image picker and file access on Android 13+ and Android 16.
- Test existing character avatars, book covers, gallery images, and story illustrations after app restart.
- Confirm old story illustrations render and can be manually deleted without affecting unrelated image references.
- Confirm there is no image-generation screen, prompt, insert/regenerate action, generation endpoint call, or image-generation setting.
- Confirm Settings contains only the optional Character Cards Library URL.
- Verify no model-provider network calls occur when opening Settings, opening character chat, or entering BookChat.
- Verify the app does not request Termux permissions, inspect Termux status, or issue Termux commands.
- Verify character A's history and private replies never appear under character B.
- Verify a failed character/book record write does not destroy its existing private history or learning data.
- Verify deletion cleanup, when later implemented, cannot remove shared media referenced by another character, book, reply, or gallery item.
- Verify failed imports do not leave broken records or files.

## Automated checks and known limits

- JavaScript CI: shell syntax, `git diff --check`, `npm ci`, `npx tsc --noEmit`, and Expo Android export.
- Android CI: Expo prebuild, embedded JavaScript bundle, GIF configuration, Gradle `assembleDebug`, APK existence, ARM64 native-library check, embedded bundle check, SHA-256, and artifact upload.
- There is no dedicated behavioral test suite currently defined in `package.json`; CI success is not proof that chat matching, learning, data retention, RTL, permissions, or media playback work on a physical phone.
- Current dependency audit previously reported advisories. Do not run `npm audit fix --force` or perform an Expo/React Native major upgrade without compatibility analysis.
- Android edge-to-edge behavior must be confirmed on-device.

## Release gate

Do not describe the APK as device-tested. Do not merge this branch to `main`. Before requesting user testing, require successful CI on the final source commit, verified APK artifact/checksum/ARM64 contents, and a clear list of device checks still awaiting the user's phone. Build, tests, CI, APK generation, and merge require separate explicit user approval.


## Historical online-search security review (2026-12-05)

Online conversation search remains **not implemented and not approved for integration**. The current Settings screen continues to expose the Character Cards Library URL only; preserve its existing `providerSettings.characterCardsBrowser.baseUrl` value and all Character Cards routes/screens.

Do not add the private branch's WebView code or lockfile. Before any network implementation, require a local-only query composer, a minimized query preview, explicit per-request confirmation, cancellation, and a strict off-by-default setting that does not alter Character Cards configuration. Never transmit raw chat text/history or character/profile/memory data based only on regex or classifier filtering.

Automatic result-page reading remains separately blocked until bridge-message origin/frame provenance, redirect and private-network boundaries, navigation-generation race checks, and treatment of page text as untrusted input are demonstrably safe. HTTPS hostname checks or a current-URL ref alone are not sufficient. If the WebView platform cannot enforce these guarantees, use a user-controlled external-browser/manual-share fallback rather than weakening the privacy boundary.

No WebView dependency was added. The private branch lockfile was not copied because its root package version is inconsistent with the current manifest. No build, tests, APK, or GitHub Actions workflow was run.


## Historical local query-composer checks — superseded 2026-12-05

> Historical record only. These checks no longer describe the current app; the composer, setting, helper, and approval UI have been removed.

- Missing `onlineConversationSearch.enabled` loads as off; the query panel stays hidden.
- Enabling the setting and saving it does not change or remove `providerSettings.characterCardsBrowser.baseUrl`.
- The query panel appears only after a local reply miss and only when the opt-in preference is enabled.
- The query must be typed manually; it is never copied from the user's chat message, chat history, character card, profile, or memory.
- Whitespace is normalized; fewer than 3 characters, more than 120 characters, obvious URLs, email addresses, and long phone/identifier-like number sequences are rejected.
- The UI displays the exact query preview and reminds the user to remove names and private details; validation is not claimed to detect all personal information.
- Local approval is explicitly labeled as local-only. It triggers no network call, browser navigation, or external transmission.
- Changing characters clears the in-memory query and approval state.
- Query draft and approval are not persisted to chat, settings, or learning storage.

These checks describe intended behavior from source review only. No automated or device tests were run. Network transmission and WebView behavior remain unimplemented.


## Current chat UX decision (2026-12-05)

- The local search composer and its approval control have been removed from ChatScreen.
- The online-search preference has been removed from Settings and AppSettings; Settings remains focused on the existing Character Cards Library URL.
- The unused manual query helper was removed. No search, WebView, or external network request was added.
- A knowledge gap must not trigger a search form or repeated approval prompt. The current teaching/review workflow remains a separate feature and requires a later UX pass to ensure it does not repeatedly interrupt ordinary chat.
- These are source changes only. No TypeScript check, automated test, build, APK, or GitHub Actions run was performed.
