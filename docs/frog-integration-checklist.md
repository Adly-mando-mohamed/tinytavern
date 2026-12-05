# Frog Integration Checklist

Target: `integration/frog-device-test`
Story source reviewed: `work/frog-story-mode-implementation`

This is a selective integration plan. It is not permission to run builds, tests, type checks, APK generation, or GitHub Actions.

## Confirmed current state

- The integration branch contains the current local chat/reply infrastructure, character-specific reply lookup, private learning, character style (shy/bold), Character Cards browser, book management, and safe deletion tombstones.
- The integration branch currently pauses interactive story continuation in `src/screens/BookChatScreen.tsx`.
- The integration branch now contains the WebView story-preparation screen, local story engine/research/preparation services, story creation screen, and story metadata/storage support.
- The story implementation branch contains a working design for browser-based story research using React Native WebView. Its `StoryPreparationScreen` opens DuckDuckGo directly in a WebView, extracts search result links/snippets, opens an allowlisted public HTTPS source, extracts a bounded article text excerpt, and converts it into story hints.
- This WebView path is direct device-to-website browsing. Do not replace it with a backend server, Termux runtime, hosted proxy, paid search API, or external AI API.
- The current story WebView implementation is limited: it is a preparation-screen workflow, not yet a reusable chat research bridge, not a complete general-purpose answer engine, and not an image/GIF search pipeline.
- The story branch's `StoryResearchService` builds search queries and extracts simple motif/setting hints. It does not itself fetch web pages.
- The story branch's `StoryEngineService` is deterministic and template-based. It is a fallback narrative engine, not a general semantic language model.
- Story metadata types, story-seed storage, story creation, attempt-safe preparation storage APIs, preparation UI/navigation, and local story chat flow are now present on the integration branch. This is source-level integration only; no build or device verification has been run.
- The integration branch has existing local book cover/image persistence and message attachments. Those must remain intact. New web-sourced images/GIFs must be rendered by remote URI only and must not be downloaded or persisted.
- `src/components/WebResearchBridge.tsx` now provides a hidden direct WebView bridge for selected factual chat questions. It sanitizes the outgoing query, restricts HTTPS navigation to an allowlist, extracts bounded search/article text, times out, and returns source attribution. It does not provide images/GIFs or guarantee that every site can be extracted.
- The story-creation screen currently requires a user-selected local seed image and a short intention, then stores the image through the existing book storage. The current preparation/research/scene engine uses the text intention and does not actually interpret the image's visual contents yet; do not claim image-aware story generation is complete.
- The reviewed search-engine design distinguishes explicit user-requested image retrieval from optional, restrained non-explicit conversational accompaniment. Both use the in-app browser flow; neither should turn every romantic/adult text exchange into an image search. The online accompaniment path is opt-in, and explicit image requests are a separate intent path.
- The integration branch's Character Cards library is a separately configured remote library. Preserve its screens, service, URL setting, and import flows; do not confuse that feature with the direct WebView research browser.

## Required architecture

### Direct WebView research — no server

1. Keep the existing React Native WebView approach as the browser/network boundary.
2. Extract a reusable research workflow from the story preparation screen rather than copying the screen wholesale into ChatScreen.
3. WebView loads a search page directly on the user's device. A small injected script extracts bounded result metadata and, where allowed, a bounded text excerpt from a selected source.
4. Native code validates the current WebView origin, HTTPS URL, allowed host, redirects, and message type before accepting any extracted data.
5. Pass only a minimized, sanitized search query to the browser. Never send full conversation history, private character learning, profile data, or user identifiers.
6. Convert extracted facts into a short structured result with source URL/title and uncertainty. Keep the final reply construction local and character-aware.
7. If WebView is unavailable, blocked, offline, or times out, fall back to the local reply library without blocking the conversation.
8. No backend server, hosted proxy, Termux service, paid search API, cloud AI, or model endpoint.

### Chat reply flow

1. Check exact/appropriate local reply using the current ReplyFactory and private character scope.
2. Decide whether the user request actually needs current/external facts. Do not search for ordinary conversation or emotional replies.
3. If research is useful, request a minimized query through the reusable WebView bridge.
4. Extract a limited amount of text from allowlisted pages, retain source attribution, and reject unsafe or irrelevant navigation.
5. Build a concise reply using local templates and the character's existing shy/bold and gender/address settings.
6. Save the final message through existing StorageService, preserving attachment handling and deletion guards.
7. Do not silently promote web results into permanent shared or private learned replies. Any persistent learning must use the existing review/approval flow.

### Story flow

- Story creation/preparation, reading, continuation, edit/delete/restart, and per-book continuity are present in source on integration.
- Preserve per-book message isolation and the user's existing books/history.
- The current story engine remains deterministic/template-based; it is not a free-form language model. Device review and further quality improvements remain open.
- Keep WebView story research as optional preparation context, not as a prerequisite for reading or continuing offline.
- Preserve choice/consent handling, including respecting refusal and not forcing a romantic direction.
- Retain attempt IDs and stale-request protection when story preparation is restored.

### Contextual images and GIFs

- Implement as a separate WebView-driven image search workflow, not as a side effect of story text extraction.
- Search only from a short, sanitized scene description; do not send chat logs or private memory.
- Validate provider result URLs and image hosts; allow HTTPS only.
- Render remote image/GIF URLs in chat/story messages without downloading or storing them.
- Add deduplication, request limits, timeout handling, source attribution, and a no-image fallback.
- Do not delete, migrate, or rewrite existing local attachments, covers, gallery images, or user-selected seed images.

## Selective branch merge notes

- `feature/shared-reply-factory`, `feature/character-learning-media`, `feature/termux-ollama-control`, and `termux/android-local-build` are already ancestors of the integration branch; do not merge them again.
- Do not merge `work/frog-story-mode-implementation` wholesale.
- Its StoryPreparationScreen and story services originally depended on story metadata and BookStorage APIs absent from integration; the required story metadata/storage and screen files have now been ported selectively. Keep the shared deletion tombstones and file-reference lock intact.
- Its BookChatScreen is substantially different from the integration version. Do not replace the current file wholesale; port story-specific behavior selectively.
- Do not merge deletion-heavy cleanup/private-learning branches wholesale.
- Preserve all existing Character Cards library screens, service, configuration, imports, and user data.

## Progress

- [x] Confirmed the story branch contains a direct WebView research workflow.
- [x] Confirmed current integration branch pauses interactive story continuation.
- [x] Confirmed the story branch cannot be copied wholesale because required story metadata/storage APIs are absent.
- [x] Recorded the no-server WebView architecture and privacy boundaries.
- [x] Add a reusable direct WebView research bridge for factual chat questions; the story preparation screen continues using its original visible WebView workflow.
- [ ] Implement the two separate image paths from the reviewed design: explicit user-requested retrieval, and opt-in restrained non-explicit accompaniment; keep image URLs/previews transient and remote-only.
- [ ] Decide and implement a lightweight, privacy-preserving way to make the story seed image influence story preparation; current story engine reads the intention text only.
- [x] Restore story metadata/storage primitives while retaining deletion tombstones and the shared file-reference lock.
- [x] Port local story engine, research hint extraction, and preparation lifecycle services (UI not yet connected).
- [x] Restore story creation and WebView preparation navigation.
- [x] Restore local interactive story continuation, restart, and continuity reconciliation for edited/deleted story turns.
- [x] Ensure story entry points pass the explicit book ID and unfinished stories return to preparation details.
- [x] Release pending chat research when the active character context changes.
- [ ] Complete device-level review of story preparation/navigation and continuity (no execution checks run).
- [x] Connect factual chat questions to the hidden, direct WebView research bridge with a local reply formatter; render the result as a normal assistant chat message and show the source title without exposing a raw URL.
- [x] Preserve the existing WebResearchBridge implementation unchanged; only the ChatScreen reply presentation was adjusted to hide the source URL.
- [x] Keep web-research replies aligned with the active character's shy/bold style, bot gender, and user-address gender through the existing character-variable replacement utility; keep source titles as plain attribution and provide a natural style-aware no-result fallback.
- [ ] Review the question-intent heuristic, source allowlist, and device WebView behavior after separately authorized checks.
- [ ] Complete selective branch-by-branch audit and device test matrix.
- [ ] Request separate authorization before any build/tests/type-check/APK/Actions.

## Explicit restrictions

- Never merge to `main` without separate explicit approval.
- Never run build, tests, type checks, APK generation, or GitHub Actions without separate explicit approval.
- Never introduce a server, paid API, cloud AI, or Termux runtime.
- Never remove existing Character Cards, private learning, messages, covers, images, or user data.
- Do not implement future publisher/episode/version ideas in this integration scope.


## Image/GIF presentation decision (2026-12-05)

- A found image/GIF must appear directly inside a normal assistant message bubble, with the selected character's identity/avatar. Never show a raw URL, source link, search-result card, or “open link” UI to the user.
- Remote media is display-only: load from an approved HTTPS URL; never download, cache intentionally, copy to gallery, or store it in app-owned media folders.
- Do not put remote results in Message.attachments. That type is currently part of persistent transcript and attachment ownership/cleanup. Use a separate volatile assistant-media presentation state/component that is excluded from all message-save, edit, delete, learning, and correction flows.
- Transient media disappears on reload, cancel, character switch, or chat clear. Existing user-picked attachments, saved character media, story covers, seed images, and legacy gallery assets remain unchanged.
- Keep explicit “show me this image” requests separate from optional, infrequent non-explicit conversational accompaniment. Adult/romantic text alone never starts an image search.
- GIF playback support on the actual Android renderer is a source-review/device-verification item; do not assume remote GIF animation works merely because a URI can be rendered.
- A failed or unsafe media result leaves the normal text reply intact and shows no link as fallback.
- Security gate remains: no automated image scraping/navigation implementation until the WebView bridge-origin and network-isolation design is demonstrably safe. This documentation update does not authorize build, tests, type checks, APK generation, or Actions.
