# Frog — integration and build-readiness plan

**Assembly branch:** `integration/frog-device-test`  
**Repository:** `Adly-mando-mohamed/tinytavern`  
**Status:** Active source integration; build and runtime verification not authorized  
**Last reviewed:** 2026-12-05

## 1. Working contract

- Integrate features selectively into this assembly branch. Do not merge whole branches simply because they contain useful work.
- Preserve the existing Character Cards Library browser, its routes/screens, and `providerSettings.characterCardsBrowser.baseUrl`.
- Keep Frog local-first: no OpenAI/OpenRouter/Ollama/model-provider calls, no Termux runtime, and no image-generation service in the current release.
- Story preparation/continuation and online conversational search are outside the current release scope.
- Keep the user in the chat. Do not add command entry, search-query composition, repeated per-request approval panels, or forced browser navigation to ordinary conversation.
- The product direction is adult-oriented: character personas and any sexual conversation are for adults, characters are fictional adults, and interactions must remain consensual. The shy/bold temperament is an independent character preference, not a reason to force sexual content into unrelated conversation.
- Preserve private character learning, chat histories, user media, and legacy data. Do not silently cascade-delete them.
- No build, test, type-check, APK, install, GitHub Actions run, PR, or merge to `main` without separate explicit authorization.

## 2. Current integration snapshot

### Already present on the assembly branch

- Local shared reply factory and character-private reply memory.
- Reply lifecycle states including pending review, approved, disabled, and archived.
- Separate conversation-question and teaching-question banks.
- Character-specific history and private/shared knowledge boundaries.
- Per-character `conversationStyle` selection (`shy` / `bold`) in character editing and a lightweight style-aware reply preference in the factory.
- Character/reply image attachments and local media storage paths.
- Character Cards Library browser and configurable base URL.
- Book management/reader, saved histories, and previously saved illustrations.
- Conservative character/book tombstones and stale chat-history write barriers.
- Provider/model integrations, image generation, and Termux runtime controls are absent from the current product scope.

### Just changed in this integration pass

- Removed the manual online-search composer and local-approval UI from `ChatScreen`.
- Removed the unused online-search preference from `SettingsScreen` and `AppSettings`.
- Removed the unused `conversationSearchQuery` helper.
- Removed the live-chat teaching form and replaced unknown-reply prompts with short, shy/bold-aware natural fallbacks; editing a fallback now creates a character-private pending-review suggestion.
- Added `docs/frog-adult-conversation-experience.md` to record the approved adult-only conversation and media direction.
- Removed the obsolete Termux `RUN_COMMAND` permission and package-visibility query from the Android config plugin while retaining the localhost network-security policy.
- Reworded the iOS photo-library permission description to match image selection for avatars and chat attachments; removed the obsolete photo-library-add description.
- Aligned the root version metadata in `package-lock.json` with `package.json` (`1.1.0`); this was a metadata-only edit, not an npm install or lockfile regeneration.
- Preserved Character Cards Library settings and navigation.
- Updated search design and device-test documentation to mark online conversational search as deferred.

### Important gaps — not yet release-ready

- The live-chat teaching panel has now been removed. Unknown messages receive a short in-character fallback; if the user chooses to edit that assistant reply, the correction is stored as a character-private pending-review suggestion and can be reviewed later in Factory. This source path has not been behaviorally tested.
- Shy/bold currently influences selection through a small cue heuristic. It does not yet provide robust dialogue initiative, varied multi-turn behavior, or a complete adult-oriented conversation experience.
- The adult-oriented conversation content itself needs a curated, versioned local content bank and coverage review; the style flag alone does not create the required dialogue. Current app entry points and settings reviewed so far do not show a one-time adult age gate.
- Image attachments and reply media exist, but context-aware expressive media, user-requested media behavior, adult-media controls, and format compatibility are not complete or device-verified. No image-generation feature is included.
- Existing media must remain readable; do not delete old gallery or character/book/story image files as part of this work.
- Physical-device behavior for RTL, keyboard/safe areas, Android 16 permissions, animated media, and data migration remains unverified.

## 3. Branch inventory and integration policy

The current branch set includes:

- `feature/shared-reply-factory`
- `feature/character-learning-media`
- `work/frog-private-learning-review`
- `work/frog-cleanup-no-model-apis`
- `work/frog-story-mode-implementation`
- `docs/frog-story-mode-browser-design`
- `feature/termux-ollama-control`
- `termux/android-local-build`

GitHub comparisons on 2026-12-05 show that the two older feature branches are ancestors of the assembly branch and do not contribute new commits relative to it. The private-review and cleanup branches have diverged substantially and touch many sensitive files, including settings, storage, chat, books, character cards, and package metadata. They must be reviewed file-by-file; never merge them wholesale.

Selective review priorities:

1. Re-check the shared/private reply-factory and learning changes against the current assembly branch; preserve already integrated behavior and only transfer a demonstrably missing approved improvement.
2. Review the private learning/review changes for correctness and privacy boundaries, without importing the WebView search feature, story preparation/continuation, removed model providers, image generation, or Termux runtime.
3. Preserve Character Cards browser screens/routes and the existing URL setting even when reviewing the private branch's settings/storage changes.
4. Do not copy the private branch's lockfile as a shortcut. Its package metadata must be reconciled deliberately.
5. Keep story-related branches excluded while story continuation is paused.

## 4. Ordered implementation stages

### Stage A — baseline and preservation audit

- Record the current assembly branch head and compare all relevant branches again immediately before any transfer.
- Build a single feature checklist from the current source, approved product decisions, and branch diffs.
- Mark each feature as present, partial, missing, deferred, or explicitly excluded.
- Inspect every changed file in a proposed transfer and identify data migrations, storage keys, navigation routes, dependencies, and rollback behavior.
- Do not run tests/builds during this stage.

### Stage B — uninterrupted chat UX

- [x] Remove the search composer and local approval UI from the chat.
- [x] Remove the inline unknown-answer teaching form; unknown messages now receive a short in-character fallback.
- [x] Keep edited unknown/fallback replies character-private and pending review by default; shared corrections remain pending review.
- [x] Keep teaching suggestions in the separate Factory review surface rather than interrupting live chat.
- [x] Keep all new learned content out of active reply selection until it passes the existing review policy.
- [x] Ensure no chat message, intimate dialogue, character card, profile, memory, or attachment is transmitted externally by the current chat flow.
- [x] Preserve message editing and private/shared learning separation.

Source-level implementation only; automated and device verification remain pending.

### Stage C — adult-oriented character conversation

Product requirements are recorded in [frog-adult-conversation-experience.md](frog-adult-conversation-experience.md).

- [ ] Add a one-time adult age confirmation at first launch, with no repeated age/consent interruptions during ordinary chat.
- [ ] Make the adult-only product boundary explicit in product flow and character data handling; all characters must be fictional adults.
- [ ] Curate and version a local adult-oriented dialogue library; current romantic opening lines and shy/bold preference are not a substitute for this content.
- [x] Preserve each character's independent personality, scenario, history, and shy/bold setting.
- [ ] Improve conversational variety and multi-turn continuity without inventing unsupported facts or repeating the same line.
- [ ] Let bold characters be more expressive and proactive, and shy characters reveal themselves more gradually; neither style should force sexual content into unrelated topics.
- [ ] Support consensual adult-oriented dialogue without inserting repetitive consent/approval dialogs into ordinary chat. Safety boundaries should be enforced by the product logic, not by constant interruptions.

### Stage D — media experience

- Preserve existing local image attachments, reply media, character avatars, book covers, gallery items, and old story illustrations.
- [ ] Define separate behavior for media attached to a reply, contextual expressive media, and an explicit user-requested media action.
- Avoid repetitive or irrelevant images; text replies must remain complete without an image.
- [ ] Design adult-media handling around adult fictional characters and consensual context; do not make bold temperament alone trigger explicit imagery.
- No image generation or online image retrieval is part of the current release. Reconsider either only through a separate product/security review.

### Stage E — selective branch integration

- Review and transfer only missing approved code from the diverged private-review branch.
- Resolve conflicts manually in ChatScreen, SettingsScreen, StorageService, CharacterStorage, BookStorage, ReplyFactory, and navigation.
- Preserve tombstone deletion behavior and private data.
- Keep story continuation, online search/WebView, AI/model providers, image generation, and Termux runtime excluded.
- Reconcile package manifest and lockfile intentionally; do not use force upgrades.

### Stage F — source-level release preparation

- Check app config plugins and all referenced files.
- Reconcile package.json and package-lock root metadata.
- Remove stale user-facing permission descriptions that refer to removed features, while preserving permissions actually required by current media flows.
- Review Android package ID, Expo slug/version, network-security config, ARM64 packaging, embedded JS bundle, and Termux build instructions.
- Confirm that no removed feature is still referenced by navigation, settings, imports, or config.
- Record known dependency advisories and compatibility risks without running an audit or changing versions unless separately approved.

### Stage G — verification gate

This stage requires a separate explicit user approval before any execution:

- `git diff --check`
- dependency lockfile/install consistency
- TypeScript check
- defined automated tests (add focused tests where missing)
- Expo Android export/prebuild
- Gradle APK build and artifact inspection
- GitHub Actions only if separately authorized
- device acceptance on the user's Android phone

A successful source review is not a successful build, and a successful build is not device verification.

## 5. Known source/config items to review before the first build

- The root package metadata in `package-lock.json` has been aligned to `1.1.0` to match `package.json`; the dependency tree has not been regenerated or validated with `npm ci`.
- The iOS photo-library description now refers to selecting images for avatars and chat attachments. The Android legacy storage permission list and actual Expo permission behavior still need review.
- `app.json` references `plugins/with-localhost-network-security.js`; the plugin still enforces HTTPS by default and permits localhost only. Its obsolete Termux permission and package-visibility entries have been removed. Review whether the localhost exception is still required before release.
- `package.json` currently has no dedicated test, type-check, or Android build scripts. The repository workflow and Termux build instructions must be reconciled with the actual package scripts.
- Android permission declarations and Expo image-picker/media-library behavior must be checked against the actual APIs used; do not remove permissions by assumption.

## 6. Completion reporting

For every integration pass, report:

- exact branch and resulting commit;
- files changed and feature behavior affected;
- what was preserved and what was intentionally excluded;
- remaining blockers and unverified behavior;
- whether the work was source review only or included explicitly authorized execution.

Current status: source-only changes and reviews. No tests, type-check, build, APK, install, or Actions run.
