# Frog Android device-test matrix

Branch: `integration/frog-device-test`  
Baseline: `c83e562764e344a4fbdc53d72f9d78f06ec0f1ce`  
Current integration scope: preserve every existing screen and stored feature while disabling language-model execution in this Frog build.

## Runtime contract

- Ordinary character chat uses the built-in reply, conversation-question, teaching-question, and shared conversation-library systems. It must not call OpenAI, OpenRouter, Ollama, or a local language-model endpoint.
- New stories are created from a local starting image plus a short intention. Saving starts preparation automatically; BookChat opens only after a locally composed opening scene is saved.
- Story research uses a visible WebView on an HTTPS host allowlist. It reviews a safe search-ranked candidate, extracts only bounded transient hints, and falls back locally on empty results, errors, or the 20-second limit. It must not call a search API or send the full user intention or image to a service.
- BookChat story continuation uses the deterministic local story engine. Per-story history and continuity remain isolated; imported legacy books keep their `first_page` behavior.
- Provider settings and saved credentials remain stored and visible for compatibility. They are dormant: no automatic model discovery, connection test, generation request, or Termux Ollama start/stop command is permitted.
- Remote image generation and its active navigation paths have been removed. Existing saved illustrations remain viewable; Gallery is local-only and book covers use local image selection.
- Character-card browsing remains visible and uses an explicitly configured legacy library endpoint; it is separate from story research.
- The old ImageGeneration screen/modal/service were removed; StoryPreparation is a new route.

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
| Story creation | Local starting image, short intention, separate story record, manual-book path preserved | Implemented in source; no device verification | Pending |
| Story preparation | Visible WebView, HTTPS host allowlist, relevant-candidate gate, message-origin checks, 20-second bound, local fallback, cancel/resume | Implemented in source; no runtime verification | Pending |
| Story cards | Preserve saved cover artwork; keep story seed image separate; inline preparation state and stable card height | Implemented in source; no screenshot verification | Pending |
| Story continuity | Unique saved opening, user-directed local turns, opening-scene protection, per-book history | Implemented in source; no behavioral verification | Pending |
| Book chat/reader | Prepared opening, local deterministic continuation, per-book history, message edit/delete, restart, page state | Implemented in source; not built or device-tested | Pending |
| Book illustrations | Preserve and render already saved illustrations; safe deletion | Existing saved illustrations remain; new remote generation controls removed | Pending |
| Gallery | Local saved-image list, preview, share/delete, save to device media library | Local viewer/manager only; no generation entry point | Pending; Android media permission behavior must be checked |
| Image generation | No active remote image-generation workflow | Screen, modal, service, and request/response types removed; existing saved image files retained | Not applicable; verify no reachable call paths |
| Settings | Dormant language-model provider fields; configurable Character Cards Library URL | LLM discovery/tests disabled; image-provider configuration removed; library settings retained | Pending |
| Termux Ollama controls | Existing UI and setup explanation | UI retained but status polling and start/stop/model actions disabled | Pending |
| Profile | User profile and avatar persistence | Present | Pending |
| Navigation | Stack routes, bottom navigation, StoryPreparation route | StoryPreparation added; ImageGeneration route removed | Pending |
| Storage | AsyncStorage settings/messages/profile; separate book covers and story seed images | Versioned optional story metadata and app-owned seed-image directory added | Pending |
| Import rollback | PNG/card/book parsing, file copy and rollback on failure | Best-effort rollback paths exist; failure cases need testing | Pending |
| Animated media | GIF build flag; APNG and Animated WebP rendering | GIF packaging configured; device rendering not proven; APNG/WebP unverified | Pending |
| RTL/layout | Arabic RTL, directional spacing, safe areas, keyboard resizing | Static review found no explicit app-wide I18nManager policy; story-specific Arabic text direction improved; legacy physical left/right margins and row layouts remain | Pending |
| Android packaging | Android 16, ARM64-only APK, embedded JS bundle, localhost network policy | CI workflow validates ARM64 and embedded bundle when build completes | Pending |
| Privacy | No API-key logging, no LLM network traffic, character memory separation | LLM paths disabled in current build; verify runtime network behavior | Pending |

## Data-integrity findings to resolve deliberately

- `CharacterStorageService.deleteCharacter` removes the character record and attempts avatar cleanup, but does not currently remove that character's `chat_messages_<characterId>` history or `character_learned_replies_<characterId>` data and learning attachments. This can leave orphaned private data.
- `BookStorageService.deleteBook` now clears the book's isolated `chat_messages_<bookId>` history before rechecking media references for cleanup.
- Character deletion still needs a separate retention review; do not silently cascade-delete character learning or conversation data.
- Import rollback is best-effort. Exercise failures after file creation and before metadata persistence.
- Do not merge character-specific knowledge into the shared reply library automatically.

## Android device acceptance checklist

- Install the generated APK on an ARM64 Android 16 device and confirm package `com.virkill.tinytavern`.
- Confirm launch, every navigation route, modal, menu, tab, and bottom-navigation item.
- Confirm edge-to-edge status/navigation bars do not cover content; test top/bottom safe areas, gesture navigation, three-button navigation, keyboard open/close, and screen rotation behavior.
- Test Arabic/RTL layout and directional icons/spacing on a narrow device; verify story preparation/status/candidate text, BookChat controls, legacy imported-book layouts, and both device RTL/LTR locales.
- Verify TalkBack labels for tappable book/character cards, back/cancel controls, message menus, and image actions; confirm minimum touch targets and readable long Arabic content.
- In BookChat, verify labels and 44 dp touch areas for message options/edit actions, return-to-books, conversation menu, and story send; confirm story input RTL while imported-book input remains unchanged.
- In story mode, verify that a new scene explicitly carries forward the previous unresolved hook, and that clear stop/discomfort/distance/touch-boundary wording from either participant is handled as refusal without romantic escalation.
- Delete either side of a generated story turn and confirm the paired choice/scene is removed and the next continuation follows the last surviving turn; edit an earlier user choice and confirm continuity is rebuilt from the saved per-book history.
- Test image picker and Gallery media permissions on Android 13+ and Android 16.
- Test image save, file access, large images, app restart, and storage persistence.
- Test GIF playback and explicitly record APNG/Animated WebP as unsupported until proven.
- Verify no LLM-provider network calls occur when opening Settings, switching providers, entering BookChat, or pressing disabled controls.
- Verify story research uses only the visible WebView allowlist and never sends image bytes, full user intention, or copied page text to an API.
- Verify no image-generation endpoint is called; character-card browsing remains the only documented custom library API path.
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


### BookChat illustration and long-content checks

- Delete an illustration with a non-default alt caption; confirm only the selected Markdown reference is removed and the image is not left broken in the message.
- Reuse one image URI in two messages (including two books); remove one occurrence and confirm the other reference still displays, Gallery metadata remains, and the physical file is preserved.
- Delete or edit a message containing an image; confirm other messages/books that reference the same URI continue to display it. Confirm retained Gallery entries are not unexpectedly lost.
- Test image URIs with encoded characters and Markdown captions; document unsupported Markdown destination forms rather than altering legacy message content.
- Test very long Arabic, English, and mixed-direction paragraphs with multiple images; verify wrapping, full content visibility, FlatList scrolling, image-load scroll behavior, and keyboard open/close on a narrow Android device.
- Static source changes do not constitute runtime or device verification; all checks above remain pending.


### BookChat rapid book-switch and history-isolation checks

- Open BookChat for book A, then navigate to book B while the same BookChat route instance can be reused; confirm the header, messages, input, and story state all belong to B.
- Rapidly switch A → B → A while settings and message reads are pending; confirm stale lookup results never replace the latest selected book or its visible history.
- Open BookChat from the Books list and Book Details (explicit route bookId), then from the Home shortcut (saved selected-book setting); confirm each path selects the intended book.
- Confirm each history persists under its own `chat_messages_<bookId>` key, including legacy first-page restoration and prepared-story opening restoration.
- Navigate away while a story turn is saving, then open another book; confirm the completed write remains associated only with the original book and does not appear in the newly selected book.
- These are pending manual/device checks; source review does not prove runtime race behavior.


### Book deletion and in-flight work checks

- Start a story preparation attempt, delete that book from Book Details or the Books list, then allow the old WebView/preparation continuation to finish; confirm no book record or `chat_messages_<bookId>` history is recreated.
- Start a BookChat story turn, then delete the book before its save/state update completes; confirm the delayed save and any rollback are rejected by the deleted-book tombstone and no orphaned history key reappears.
- Repeat with a pending legacy first-page/opening restoration and with message edit/delete/restart saves; all late writes for the deleted ID must remain blocked.
- Confirm deletion clears `selectedBook` when it points to the deleted ID, and the Home shortcut does not reopen a deleted book.
- Confirm only the deleted book's message key is cleared. Reused cover/seed/illustration URIs referenced by another record must remain on disk and in any still-valid gallery index.
- These are pending manual/device checks. No build, automated tests, runtime, or device verification was run for this change.


### Editing while story preparation and writes are active

- Begin preparing a story, then edit its ordinary title, description, tags, and cover from BookEdit; confirm the story intention, attempt ID, preparation status, opening scene, and continuity state are preserved.
- While BookChat is saving a story turn, edit the book metadata; confirm the turn's story-state update and the metadata update both survive regardless of serialized write order.
- Replace a cover while preparation is active; confirm the seed image remains separate, the old cover is retained if still referenced, and the new cover is retained after a successful update.
- Start editing a book, delete it before the cover save/update completes, and confirm the update fails safely and the uncommitted cover is cleaned only when unreferenced.
- Supersede or cancel a preparation attempt while an older finish/navigation-cleanup callback is pending; confirm the old attempt cannot overwrite the newer attempt or a deleted book.
- Do not use the whole-list `saveBooks` API with a stale snapshot; verify any future caller uses targeted mutations.
- These are pending manual/device checks. No build, automated tests, runtime, or device verification was run for this review.

### Book creation, import, and staged-media integrity checks

- Trigger rapid consecutive PNG imports (including repeated imports of the same card) and confirm each persisted book has a distinct ID, cover URI, and isolated `chat_messages_<bookId>` history.
- Create a manual book while another import is pending; confirm both records remain present and neither operation overwrites a newer book list.
- Simulate or inject a cover/seed-image copy failure after destination creation; confirm reference-safe rollback removes only an unreferenced partial file and preserves any URI referenced by another record.
- Simulate metadata persistence failure after a successful cover/seed copy; confirm the existing caller rollback removes only the unreferenced staged file.
- Terminate the app after a successful media copy but before book metadata persistence; record any orphaned staged file. Automatic startup sweeping is intentionally not enabled until a durable staging journal can distinguish abandoned files from media belonging to an in-flight operation.
- Confirm imports still preserve the original character-card `first_mes` as legacy `first_page`, and that imported books do not receive story-mode metadata implicitly.
- These checks remain pending. The changes were reviewed statically only; no build, automated tests, runtime, or device verification was performed.

### Concurrent edits, imports, and story-preparation attempt checks

- While a cover is being copied for BookEdit, import another book and create a new story; confirm all book records survive and the edit applies only to its target book.
- Open two preparation attempts for the same story from separate navigation flows; confirm only the first compare-and-swap claim succeeds and the stale screen cannot replace the winning attempt ID.
- Leave the preparation screen while its start claim is queued; confirm the claim is retired as `needs_help` rather than remaining stuck in `researching`.
- Trigger two retries close together; confirm only one expected-attempt transition succeeds and the losing retry does not overwrite the winner.
- During preparation, edit title/card/cover; confirm story intention, attempt ID, preparation status, opening scene, and continuity state remain intact.
- Delete the book while a cover copy is in flight; confirm the later metadata update fails and the copied cover is deleted only if unreferenced.
- Save multiple generated illustrations concurrently; confirm each file has a unique path and every gallery metadata append preserves prior entries.
- These checks remain pending. Changes were reviewed statically only; no build, automated tests, runtime, or device verification was performed.

### Book deletion and selection/settings race checks

- Start selecting a book, then delete it before the selection operation reaches the shared lock; confirm selection returns unavailable and `selectedBook` is not written.
- Select a book, then delete it; confirm the setting is cleared only if it still points to that deleted ID.
- Delete book A while selecting book B; confirm the deletion cleanup for A does not clear B's newer selection.
- Save Settings from a screen holding an older settings snapshot after selecting a different book; confirm the current selection is preserved and the rest of the settings are updated.
- Attempt a legacy full-object settings save containing a deleted book ID; confirm validation removes the stale selection.
- Open BookChat with an explicit route ID that was deleted before load; confirm it does not silently open another book.
- Open BookChat with a stale saved selection but no explicit route ID; confirm it falls back only to a currently stored book, or shows the empty state when none remain.
- Delete the selected book from another screen, return to the still-mounted BookChat route, and confirm focus revalidation clears or replaces the stale selection safely.
- These checks remain pending. Changes were reviewed statically only; no build, automated tests, runtime, or device verification was performed.
