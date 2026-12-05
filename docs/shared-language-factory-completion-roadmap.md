# Shared Language Factory — Completion Roadmap
> **Historical implementation log:** This document records earlier design decisions and source work. The current Frog integration branch supersedes its references to interactive-book model providers, image generation, and Termux/Ollama runtime controls: those integrations have been removed. Termux is build-only, saved images remain readable, and story continuation is paused.


Branch: `feature/shared-reply-factory`
Purpose: keep the full agreed scope visible through implementation so work does not drift into premature testing/building.
Status date: 2026-12-05

## Product naming

- App display name: Frog. Keep the existing Android application ID `com.virkill.tinytavern` and Expo slug stable for this rename to avoid breaking installed-app identity, stored data, or EAS project linkage.
- Shared factory product name: Read my mind! 📚.
- Frog mascot artwork generated as a visual concept; launcher/adaptive icon assets are not yet committed or wired to app config.

## Working rules

- Do not merge this branch into `feature/character-learning-media` without explicit user permission.
- Do not run tests, type-check/build, create an APK, install an APK, or request device verification until the full logical implementation and source review are complete and the user is explicitly asked for approval.
- At the eventual test/build checkpoint, first reconcile this roadmap against the original requirements and all related project notes. Report completed items, remaining gaps, risks, and exact verification plan before asking.
- Preserve the existing visual language, RTL behavior, character-private memory boundaries, independent image generation, and interactive-book model path.
- Keep changes incremental and review each changed source file; static inspection is not a substitute for tests.

- [x] Product naming decision recorded and app display name changed to Frog; factory branding changed to Read my mind! 📚 (source-level).
- [ ] Integrate Frog mascot artwork as Android launcher/adaptive icon assets and verify safe-zone composition. The user deferred image work for now; no icon assets are integrated, and this does not block source implementation.

## Completed implementation slices

- [x] Shared deterministic response/knowledge service established for ordinary character chat.
- [x] Starter Egyptian Arabic phrase/topic material expanded; starter revisions preserve user-customized and deleted content.
- [x] Add explicit tombstones for deleted built-in starter entries/replies so future starter-version migrations do not silently restore content the user removed (source-level; not runtime-tested).
- [x] Initial gender-template handling and normalization.
- [x] Initial negation guards for exact, contained, and fuzzy matching; still needs a curated regression corpus and broader semantic review.
- [x] Conversation question variants retained for backward compatibility and migrated into a fully managed independent question bank.
- [x] Factory UX architecture and navigation/integration design notes.
- [x] Library search, content-kind filters, incremental 30-entry display.
- [x] Entry detail view with entry editing, reply editing/deletion, reply creation, and media preview.
- [x] Reply management: favorites, temporary enable/disable, and manual ordering.
- [x] Library now reports active/disabled/total reply counts and warns when an entry has no active replies.

## Remaining logical implementation and review

### A. Shared library completeness
- [ ] Complete and curate the full user-supplied Egyptian Arabic starter material; deduplicate and preserve meaning/provenance.
- [x] Define the distinction between phrases, topics, and non-personal shared facts; keep personal facts character-private (design recorded).
- [x] Define origin/provenance and lifecycle semantics (design recorded).
- [x] Add additive entry/reply origin and lifecycle metadata, backward-compatible v5/v6 migrations, provenance display, and matching gates for non-usable statuses (source-level implementation; not runtime-tested).
- [x] Add user controls to change entry/reply lifecycle status (draft/review/approve/disable/archive), with explicit confirmation and an in-place recovery path by changing archived content back to an active status. Source-level only; not runtime-tested.
- [ ] Add aliases/context fields only after schema and migration design is settled.
- [x] Keep favorites as visual bookmarks only; they do not change response ranking or bypass enabled/lifecycle filters.
- [x] Keep an entry when its last reply is deleted; it remains visible as an empty trigger, cannot match without a usable reply, and can be reused or explicitly deleted.

### B. Matcher and response quality
- [x] Perform source-level Arabic matcher review and record concrete negation/normalization edge cases; initial clause-aware safeguards and regression fixtures are now present, with execution and broader semantic review still pending.
- [x] Document curated Arabic normalization, polarity, negation-scope, exception, contrast-clause, double-negative, and negated-question fixtures for the later test phase (`docs/arabic-matcher-regression-fixtures.md`); execution remains pending.
- [x] Improve initial attached-negation coverage, local negation scope, alternative `ولا`, contrast-clause boundaries, and mixed-polarity fuzzy abstention (source-level; not runtime-tested).
- [x] Keep exact generic openers such as `عندي فكرة` and `عندي سؤال` usable as shared triggers while ensuring longer disclosures such as `عندي سؤال عن مرضي` do not inherit the exception (source-level; not runtime-tested).
- [ ] Review fuzzy-match thresholds, ambiguity handling, phrase boundaries, and clarification/abstention behavior.
- [x] Shared matcher excludes draft/pending/disabled/archived entries and replies, as well as operationally disabled replies (source-level; runtime verification remains pending).
- [x] Review private reply routing: per-character storage keys are isolated, private replies are checked before shared replies, and shared lifecycle gates do not govern private entries (source-level only).
- [ ] Verify private reply behavior remains intentionally separate and unaffected by shared lifecycle gates through later regression tests.
- [x] Source review confirms disabled/draft/pending/archived replies are excluded, favorites are visual-only, and the last selected reply is avoided when alternatives exist (runtime verification pending).
- [ ] Review rendered gender templates as complete sentences and preserve punctuation, line breaks, emoji, and media.

### C. Separate knowledge workflows
- [x] Add a dedicated conversation-question bank with separate local storage, CRUD, enable/disable, duplicate checks, and one-time migration of legacy question variants plus built-in starter prompts on fresh installs (source-level; not runtime-tested).
- [x] Preserve disabled/draft/review lifecycle during question migration by requiring both the legacy parent entry and individual reply to be approved before the migrated question starts enabled (source-level; not runtime-tested).
- [x] Keep tombstones for deleted legacy conversation questions so a later recovery/re-migration cannot silently restore questions the user removed (source-level; not runtime-tested).
- [x] Add a versioned additive question-bank migration for existing installs, so later built-in conversation questions are imported without overwriting user edits or restoring tombstoned questions (source-level; not runtime-tested).
- [x] Add a management panel under Read my mind! and route explicit "اسألني سؤال" requests to enabled conversation questions.
- [x] Exclude migrated conversation questions and their old trigger from ordinary shared-reply matching.
- [x] Hide the legacy `اسألني سؤال` trigger from the shared-reply library and its dashboard count so users do not mistake the migrated question bank for ordinary shared replies or delete it before migration.
- [x] Reserve `اسألني سؤال` for the conversation-question bank and reject new shared replies or trigger edits using that special trigger (source-level; not runtime-tested).
- [x] Build a separate teaching-question bank with its own storage, editable prompt templates, enable/disable/delete controls, and `{{input}}` substitution; keep it distinct from conversation questions and unknown-input prompts (source-level; not runtime-tested).
- [x] Complete explicit teaching flow in the chat bubble: preview proposed response, require shared vs current-character scope selection, and tag shared teaching answers as user_taught. Personal-looking content is blocked from shared storage and can be saved privately or rewritten as general content.
- [x] Check both the proposed trigger and response before shared teaching; when either looks personal, offer the private-character save path instead of only showing a generic save error (source-level; not runtime-tested).
- [x] Reapply the personal-content guard when editing shared triggers/replies and when approving entry/reply lifecycle states, so later edits cannot bypass the original teaching guard (source-level; not runtime-tested).
- [x] Add a v6 additive migration that moves personal-looking legacy shared triggers/replies into `pending_review` without overwriting disabled/archived states or the status of unmodified built-in starter replies. A quarantined parent trigger still blocks matching until reviewed (source-level; not runtime-tested).
- [x] Prevent edits to assistant messages with unknown scope from being auto-promoted to shared knowledge; preserve the known shared/private scope for corrections. Shared corrections also enter pending review rather than bypassing the approval queue (source-level; not runtime-tested).
- [x] Keep a successfully edited chat message saved even if its follow-up knowledge correction is rejected by privacy validation; report the knowledge-save failure separately instead of presenting the already-saved conversation edit as failed (source-level; not runtime-tested).
- [x] Handle privacy-validation failures when editing a shared reply in the factory panel with a user-facing alert rather than an unhandled promise rejection (source-level; not runtime-tested).
- [x] Add a shared teaching-suggestion review queue: taught shared replies enter `pending_review`, show trigger/reply and source, and require manual approval before matching; personal-looking answers remain blocked from shared storage (source-level; not runtime-tested).
- [x] Show attached image previews inside the shared-suggestion review queue so media is visible before approval (source-level; not runtime-tested).
- [x] Keep suggestion approval/rejection scoped to the selected reply; do not silently approve or archive the entire parent entry or sibling replies (source-level; not runtime-tested).
- [x] Route unknown-input teaching prompts through the dedicated teaching-question bank while preserving explicit preview and shared/private confirmation (source-level; not runtime-tested).

### D. Character and content boundaries
- [x] Add a character-usage explainer distinguishing approved shared replies, per-character private storage, card-based identity, and the manual shared-review boundary (source-level; not runtime-tested).
- [x] Add library lifecycle status filters and normalized search across trigger/reply text; distinguish loading, error, and empty states (source-level; not runtime-tested).
- [ ] Verify character identity cards remain the source of identity and no shared reply invents personal traits.
- [x] Guard asynchronous character-chat loading and in-flight local replies with a per-screen request generation, and persist completed replies to the character ID captured when sending. Stale results no longer replace the newly selected character's visible chat or teaching UI (source-level; runtime verification pending).
- [ ] Keep per-character private memory isolated; no cross-character leakage. The new stale-request guards reduce a UI race but do not replace dedicated storage-isolation regression tests.
- [x] Source review confirms image generation remains independent and BookChatScreen continues using its existing provider/model path; runtime verification remains pending.
- [ ] Before device verification, review external service endpoints: `CharacterCardsBrowserService` still hard-codes an ngrok-free host, and the image-generator default is also an ngrok URL; no durable replacement endpoint is documented, so do not guess one.

### E. Library UX and lifecycle
- [x] Add a dedicated Read my mind! dashboard shortcut and Factory route; move both reply-factory management and the separate opening-message library out of Provider Settings, leaving Settings focused on providers (source-level; not runtime-tested).
- [x] Keep Provider Settings limited to Book AI and Image Provider; factory and opening-message management now live under the dedicated Factory route (source-level; runtime untested).
- [x] Add lifecycle status filters, normalized text search, and library loading/error/empty states (source-level; not runtime-tested).
- [ ] Add richer search fields (aliases/category/context) after schema and migration design is settled.
- [ ] Review narrow-screen touch targets, nested card actions, keyboard behavior, scroll restoration, RTL, and long content.
- [ ] Assess virtualization/performance before the library grows beyond practical ScrollView limits.
- [ ] Add safe import/export preview, duplicate/conflict reporting, provenance, history/restore, and non-destructive archive/undo.
- [x] Harden opening-message JSON import: cap input at 2 MB and 500 items, validate category values, reject overlong text, and skip duplicates against existing/imported entries (source-level; not runtime-tested).
- [x] Keep chat-edit media in the current character's storage and copy media into shared storage when a reply is promoted to the shared library, avoiding shared records that point into a character-private folder (source-level; not runtime-tested).
- [x] Roll back newly copied attachment files when a multi-file save or promotion-to-shared operation fails partway through; existing shared files are never removed by rollback (source-level; runtime verification pending).
- [ ] Review media type support and long-term storage lifecycle; do not label image-only picker support as verified GIF support. Full orphan-file garbage collection remains unimplemented because it requires a reliable reference inventory across messages, shared replies, and character-private replies.

### F. Final source review before asking for tests/build
- [ ] Reconcile this roadmap with all original user requirements and prior design notes.
- [ ] Review every changed file and service/UI integration path; check for dead code, incomplete routes, schema drift, and compatibility issues.
- [ ] Confirm all data migrations are backward-compatible and preserve user edits, deletions, reply order, favorite/disabled state, and attachments.
- [x] Add a non-destructive, character-scoped migration path from the legacy `character_learned_replies_<id>` store into the new private reply store; leave legacy source data untouched, skip unusable empty legacy records, and generate one stable migration ID per imported record (source-level; not runtime-tested).
- [ ] Prepare a concise test matrix covering service, migration, matching, gender, teaching scopes, privacy isolation, media, RTL, navigation, and performance.
- [ ] Only then ask for explicit approval to run tests/type-check/build and device verification.
- [ ] Keep merge as a separate later decision requiring explicit permission.


## Cloud build route audit

- [x] Confirmed the repository is public and already contains `.github/workflows/android-debug-apk.yml`; GitHub documents standard GitHub-hosted Actions runners as free for public repositories. This is the preferred cloud-build route and avoids both the user's phone and EAS build quotas.
- [x] Reviewed `.github/workflows/android-debug-apk.yml`: it builds an ARM64-only debug APK on `ubuntu-latest`, embeds the JavaScript bundle, verifies the APK architecture, calculates SHA-256, and uploads the artifact for seven days.
- [x] Reviewed `.github/workflows/js-validation.yml`: it runs shell validation, TypeScript, Expo Android bundle export, and a non-blocking npm audit report. Both workflows are now manual-only pending explicit user approval.
- [x] Confirmed the project also links an Expo/EAS project through `extra.eas.projectId`; its `preview` profile uses `distribution: internal`, which Expo documents as producing an installable Android APK. EAS Free remains a fallback with 15 Android builds per month and no overage charges, but it is not the primary route.
- [ ] Before the eventual approved build, confirm the linked Expo account can access this EAS project and inspect the effective Android preview configuration/credentials. Do not start a build during source review.
- [ ] Keep the cloud build isolated from the user's device: source review and build happen remotely; APK delivery can be via the cloud artifact link. Device installation/verification is a separate later step and requires explicit approval.
- [ ] Reassess the Free quota immediately before use because provider limits can change. Never select a paid plan or enable billing to bypass a quota.

## CI trigger incident and current safety state

- The two workflows originally ran automatically on pushes to `feature/**`; this contradicted the agreed approval gate. They have now been changed to `workflow_dispatch` only, so future validation/build runs require a manual trigger.
- An automatic JavaScript validation run for commit `913ee020161b90f27bde1f8588b94f97a5e7df4f` failed at `npx tsc --noEmit`. It reported missing `styles.replyCount` references in `ChatScreen.tsx` and inferred migration metadata type incompatibilities in `replyFactory.ts`. Source-only fixes were committed afterward; no follow-up type-check has been run.
- Because TypeScript validation failed, the workflow skipped Expo Android bundle export. No unit/regression tests were configured in that workflow.
- An automatic Android debug APK run (`47435609147`, source commit `8a4784d831288ecc747f767a53d2367ab1a73c15`) reached the Gradle `assembleDebug` step and was still reported in progress at the last status check. The available GitHub connection exposes run/status/log reads but no cancellation action; do not treat that run as an approved verification result, and do not install or distribute its artifact.
- The automatic workflow triggers have been removed. Do not manually dispatch either workflow until the complete source review is reconciled and the user explicitly approves the verification/build phase.
- The dependency install in the automatic validation run reported 37 npm audit advisories (2 low, 12 moderate, 20 high, 3 critical). The detailed report remains a security-review item; no dependency upgrade or automatic audit fix has been applied.

## Newly identified source-review items

- [x] Add per-service serialized queues around reads that initialize/migrate data and all read-modify-write mutations in `ConversationQuestionBankService`, `TeachingQuestionBankService`, and `ConversationLibraryService`, including opening-message selection/import. This prevents same-process concurrent operations in each service from overwriting newer state (source-level; runtime verification pending).
- [ ] Review the external character-card endpoint and image-generator configuration as separate service availability concerns. The character-card browser still uses an expired-looking hard-coded ngrok host; no replacement URL is known, so no endpoint has been substituted.

## Latest source-review changes (2026-12-05)

- Serialized `getRandomQuestion` / `getRandomPrompt` selection with each bank's queue, and serialized the shared reply factory's public `getEntries` initialization/migration read. Internal mutations now call its private unlocked reader while already inside the queue, avoiding nested-queue deadlocks.
- Connected the returning-message path in `ChatScreen` to the opening-message library: when a character's last saved message is at least 12 hours old, the screen may append a return/resume greeting selected from the library, while preserving character variable replacement and romantic-tag gating. This threshold is a source-level product rule and requires validation for repeat launches, timezone/date parsing, and concurrent loads.

- Added serialized operations to the conversation-question bank, teaching-question bank, and opening-message library. Reads that may seed or migrate data now run through the same service-local queue as mutations; internal operations use private unlocked readers to avoid queue re-entry/deadlock.
- Added best-effort rollback for attachment files created earlier in a multi-file copy when a later copy fails. Rollback only deletes files created by the failed operation.
- Added character-switch generation guards to chat history loading and in-flight local replies. Completed replies are saved to the originating character ID even if the user switches characters before the reply finishes; stale results do not overwrite the active character's UI state.
- These are source-level changes only. No tests, TypeScript validation, build, APK generation, or device installation were run after these edits.

## Current checkpoint

Reply management, lifecycle metadata/status controls, explicit preview-and-scope teaching flow, separate conversation and teaching question banks, a shared-suggestion review queue, and a character-usage/privacy explainer are implemented at source level. Fresh-install starter questions now migrate into the conversation bank; existing installs also receive later starter additions through a versioned, additive migration that respects deletion tombstones and avoids duplicate text. Opening-message JSON imports now have size/count/category/text validation and duplicate filtering. Edits to previously shared replies are queued for review. Protection against unscoped assistant-message corrections entering shared knowledge remains in place. Lifecycle status remains distinct from the operational reply enable/disable toggle. No manually initiated tests, type-check, build, APK creation, installation, or merge have been run. The CI trigger incident and its automatic run results are documented above; future workflow runs are manual-only. Continue with the remaining logical design/implementation items above before requesting test/build approval.


## Additional source-review fixes (2026-12-05, continued)

- [x] Prevent overlapping chat sends from building replies against the same stale message snapshot; the screen now allows only one in-flight send at a time (source-level; runtime verification pending).
- [x] Capture and verify the originating character/request before confirming chat clear or message deletion; deletion persists to the captured character ID instead of whichever character happens to be selected later (source-level; runtime verification pending).
- [x] Remove a duplicated 318-line block of ReplyFactoryService methods that had been appended after the class-closing brace. The valid implementations already existed inside the class; the out-of-class duplicate block was removed.
- [x] Serialize per-character private-reply lookup through the same service queue as private-reply writes, preventing a lookup from racing a same-process write (source-level; runtime verification pending).
- [ ] Review remaining ChatScreen edit/teaching flows for stale character-switch side effects and storage-error reporting.
- [ ] Review all changed source files for accidental duplicate/out-of-scope code and finish the end-to-end source audit before requesting any validation/build approval.

- [x] Make chat message-save failures observable by rethrowing after logging, so send/edit/teaching flows can report persistence failures instead of silently treating them as success; add user-facing handling to destructive chat actions (source-level; runtime verification pending).
- [x] Guard edit attachment picker results and edited-message reply lookups against character changes; save teaching corrections to the originating character ID and update visible state only if that character remains active (source-level; runtime verification pending).
- [ ] Review the separate interactive-book screen's async load/save race and swallowed save errors. Its provider/model request path was inspected and left unchanged to preserve the interactive-book flow.
- [ ] Keep the 12-hour return-greeting threshold marked as an unvalidated product assumption; confirm whether it should remain fixed or become configurable before final behavior sign-off.

- [x] Replace the duplicate readEntries(key) implementation with the distinct readStoredEntries(key) raw-storage reader, leaving one shared-library initializer readEntries(). Updated private migration, shared migration, and private lookup call sites; a source signature scan now finds no duplicate service method names (source-level only; no TypeScript command run).

- [x] Add user-facing error handling for opening-message library favorite/enable/delete actions and question-bank enable/delete actions; reject oversized JSON files using the picker-reported size before reading them into memory. Add error handling to the remaining reply-factory inline edit/delete actions (source-level; runtime verification pending).

- [x] Make opening-message category selection follow the caller's actual chat-history state rather than a persistent 'opened before' flag. Clearing a character's chat therefore starts with a new-chat greeting instead of incorrectly forcing a return/resume greeting (source-level; runtime verification pending).

- [x] Persist a selected return greeting before publishing it to the visible chat, and retain the previously loaded message history if greeting persistence fails instead of blanking the conversation (source-level; runtime verification pending).

- [x] Make the suggestion-review approval button label accurately distinguish approving a reply under an already-approved entry from approving a reply alone while its parent remains draft/pending/disabled/archived; do not imply that the parent is activated (source-level; runtime verification pending).

- [x] Prevent profile-loading from triggering a second concurrent chat-history/first-greeting load for the same character. The chat loader now reads the latest profile through a ref while its effect is keyed only to character changes, reducing duplicate greeting selection and competing history writes (source-level; runtime verification pending).

- [x] Route manually attached media added through the shared reply editor into pending review instead of making it globally available immediately; text-only editor replies retain their existing approval path (source-level; runtime verification pending).

- [ ] Decide whether morning/evening opening categories should be selected using local time or remain part of the general new-chat pool; current selection does not time-filter those categories.
- [ ] Remove or implement the currently unused lastMessageAt option on opening-message selection; returning/new-chat classification is currently supplied by ChatScreen.


## Further storage and interactive-book source review (2026-12-05)

- [x] Interactive-book history now loads only when the selected book changes, not when the user profile finishes loading. Per-load request generations prevent a stale book-history read from replacing the active book's messages.
- [x] Interactive-story generation captures the originating book ID, settings, messages, and request generation; overlapping generation is blocked; the reader's choice is persisted before provider generation; stale responses are saved only to their originating book and do not replace another book's visible history.
- [x] Interactive-book restart, message deletion, and editing are guarded against book switches and active story generation. Changes are persisted before updating visible state, and persistence errors are surfaced.
- [x] Illustration generation and regeneration are bound to the originating book session. New image files are rolled back if their message update cannot be saved; old illustration files are deleted only after the replacement message is persisted.
- [x] Generated-image metadata writes/deletes/clear operations are serialized. Image IDs/filenames include a random suffix to avoid same-millisecond collisions. Failed image saves roll back their new file; metadata-first deletion avoids stale gallery references; malformed metadata now raises an error instead of being treated as an empty gallery and overwritten.
- [x] Image-generation timeout timers are cleared in a finally block, including network and response-parsing failures.
- [x] Character-private learned-reply reads/usage updates/corrections now share a serialized queue; malformed private-learning JSON is surfaced rather than silently replaced by an empty list.
- [ ] Verify image formats (GIF/APNG/animated WebP) on supported Android/iOS runtimes; source extensions alone do not prove animation compatibility.
- [ ] Decide whether morning/evening opening messages should be time-filtered and whether the 12-hour return threshold should remain fixed or configurable.
- [ ] Replace or configure the expired hardcoded ngrok card-browser endpoint only after the user supplies/approves a real server URL; no replacement endpoint has been invented.
- [ ] Review remaining book illustration modal lifecycle and image gallery behavior on device after validation is approved.
- [ ] Check dependency advisories through a fresh approved dependency-audit run; no package upgrades or audit fix were applied during source review.
- [ ] Runtime verification, TypeScript, tests, and cloud APK build remain unrun pending separate user approval.

- [x] Recheck the character identity after awaited clear/delete operations before changing the visible chat, closing a stale-screen race that could otherwise clear or replace the newly selected character's messages.
- [x] Bind the interactive-book illustration modal context to the active book/request generation and clear that context when switching books or closing regeneration.
- [x] Validate that private-learning JSON is an array before using it; malformed data now fails safely rather than being treated as an empty learning store.

- [x] Port the three additional Arabic matcher fixtures from the latest main documentation commit (25c814e, imperative ابدأ, and the مع ذلك contrast cases) into this feature branch's richer fixture matrix. This was a file-level documentation update only; no branch merge or rebase was performed.
- [ ] Before any eventual merge, reconcile the current branch divergence: as checked on 2026-12-05, feature/shared-reply-factory was 414 commits ahead of main and 1 commit behind. The one newer main commit is the Arabic matcher fixture documentation commit noted above; its additional cases are now copied into this branch, but commit ancestry remains divergent and no merge has been done.

- [x] Remove full chat messages, system prompts, provider response payloads, and character-card metadata/PNG payload fragments from debug logs. Provider failures now expose HTTP status without echoing raw error bodies into alerts/logs (source-level; runtime verification pending).
- [x] Review Android Termux/Ollama command integration: it checks installation and RUN_COMMAND permission, invokes only fixed start/stop scripts, binds Ollama to 127.0.0.1, and does not interpolate user-supplied command text (source review only; Android verification pending).

- [x] Prevent duplicate page-1 fetches during character-card browser refresh, ignore stale pagination responses, and deduplicate appended server entries by ID (source-level; runtime verification pending).
- [x] Validate remote character-card metadata structure and required text fields before using it to render or import a character/book (source-level; runtime verification pending).

- [x] Serialize character and book catalog read-modify-write operations; validate stored JSON list shape and refuse to treat malformed storage as an empty catalog. Character/book deletion commits metadata first and treats file cleanup as best-effort; failed PNG character/book imports roll back newly copied avatars/covers where applicable (source-level; runtime verification pending).
- [x] Remove the verbose PNG debug pass from normal character/book import flows and remove all content previews from the retained diagnostic utility, avoiding routine full-file base64 scans and character-card payloads in device logs (source-level; runtime verification pending).

- [x] Serialize chat-history save/clear operations through a single storage queue so an older pending write cannot recreate a chat after a clear. Stored message JSON is shape-checked and read failures are surfaced rather than silently treated as an empty history that could be overwritten (source-level; runtime verification pending).
