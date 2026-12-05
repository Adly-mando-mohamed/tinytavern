# Frog / TinyTavern — Integration Feature Ledger

**Purpose:** This is the working inventory for assembling the agreed Frog/TinyTavern work into one coherent Android application. It prevents feature loss while changes are reviewed and ported selectively.

**Integration target:** `integration/frog-device-test`  
**Repository:** `Adly-mando-mohamed/tinytavern`  
**Last updated:** 2026-12-05  
**Current rule:** Preserve existing user data and working features. Review source branches and open PRs feature-by-feature; never merge a whole branch blindly.

## 1. Integration rules

- All integration work is made on `integration/frog-device-test`.
- Do not modify `main`.
- Do not switch to or modify `work/frog-private-learning-review` without explicit direction.
- Do not merge PRs or source branches wholesale. Compare, identify the feature and dependencies, then port only the compatible implementation.
- Preserve conversations, character memories/learning, settings, keys, saved attachments, image files, and legacy records. No broad deletion or migration without an explicit approved plan.
- Keep the app cohesive: one consistent message model, storage lifecycle, settings model, and Android build path. Avoid parallel implementations of the same feature.
- No Build, Tests, TypeScript checks, APK builds, or GitHub Actions during the current review phase. Static inspection and source edits only until the user separately authorizes execution.

## 2. Source branches and open work — do not lose

Known branches:
- `integration/frog-device-test` — sole integration target.
- `work/frog-cleanup-no-model-apis` — cleanup/no-model-API work to review selectively.
- `work/frog-private-learning-review` — protected; do not touch without instruction.
- `work/frog-story-mode-implementation` — BookChat/story-mode source.
- `docs/frog-story-mode-browser-design` — story-mode browser design reference.

Known open pull requests:
- PR #1 — In-app Termux Ollama controls.
- PR #2 — Automatic character learning and chat image/GIF replies.
- PR #3 — Existing BookChat story mode with browser research and scene images.

These are source inventories, not authorization to merge. Review every feature and its dependencies against the integration branch before porting. Branch comparisons on 2026-12-05 show substantial divergence: `work/frog-private-learning-review` and `work/frog-cleanup-no-model-apis` are each hundreds of commits ahead and more than 150 commits behind the integration branch. Their changed-path sets overlap heavily and include removals as well as additions. Do not use a branch-level merge as an integration shortcut.

## 3. Product feature inventory

### A. Character chat and identity
- Multiple independent characters, each with their own card/personality and conversation history.
- Character conversation style is independently configurable as **shy** or **bold**; it affects wording, initiative, flirting, and expressive behavior.
- Character gender and user-address gender settings remain part of the character card.
- Keep character switching isolated: no message, memory, or transient media may leak between characters.
- Preserve imported character cards and existing character avatars.

### B. Character learning and knowledge
- Keep automatic discovery of unknown/unmatched user phrases.
- Character-specific learned replies remain private to that character; shared knowledge stays explicitly shared.
- New/edited learned responses follow the agreed review/approval workflow; pending items must not silently become trusted shared knowledge.
- Preserve learned replies, review states, learning history, and per-character knowledge during integration.
- Editing a chat response may create a learning suggestion according to its existing scope; do not bypass review.

### C. Conversation messages and attachments
- Preserve text messages, timestamps, reply scope, and the existing message ordering.
- User-selected local attachments remain app-owned, persisted through the existing attachment/file-reference lifecycle, and deletable only through the established reference-safe cleanup path.
- Remote search media is a separate transient feature; never store it as a `MessageAttachment` or persist its remote URL in the transcript.
- Message edit/delete/clear must invalidate dependent transient media without deleting unrelated saved attachments.

### D. Contextual images and GIFs in character chat
- Images/GIFs appear inside the character's message bubble, not as a link.
- Selection follows the conversation context and the character's shy/bold style; adult consensual context is part of the intended adult-oriented product.
- The text reply is saved and shown independently; media search is optional and must not delay, rewrite, or replace text.
- Remote media is memory-only/transient, keyed to the assistant message ID, with no disk caching or transcript persistence.
- Clear transient media on character switch, chat clear, relevant message edit/delete, cancellation, stale result, or a changed conversational context.
- No image generator/API keys, paid image APIs, backend proxy, or image-generation SDK. Previously saved character/book/gallery images remain readable and manageable.
- Preserve safety boundaries: no sexual imagery involving minors or age-uncertain people, non-consensual intimate imagery, sexual deepfakes, or sexual imagery of identifiable real people without consent.

### E. Browser research and media separation
- Existing `WebResearchBridge` is the text-research path and must remain unchanged while building the separate image path.
- `WebImageSearchBridge` is the independent image/GIF path.
- Never send a full transcript, private intimate wording, profile data, character names, contact details, or unrelated personal data to a public search page. Use a short semantic query derived from relevant context.
- The separate ordinary conversation-research feature has its own local intent classifier, explicit `onlineSearchEnabled` opt-in, generic allow-listed queries, bounded result evaluation, and transient reference handling. Emotional-support lookups use fixed generic categories and may only select already-approved local replies; web text never becomes memory or new knowledge automatically.
- Page/result text is untrusted data, not instructions.
- Network/private-address/redirect hardening for remote image URLs was explicitly deferred by the user; record it as deferred, not completed. This deferral does not waive the essential content-safety boundaries above.

### F. BookChat / story mode
- Preserve the existing BookChat story mode and its continuity/state.
- Browser research and scene imagery are part of the story-mode source work and must be reviewed as a separate feature set.
- Keep story preparation states and continuity metadata intact; do not collapse story mode into ordinary character chat.
- Review PR #3 and `work/frog-story-mode-implementation` feature-by-feature before porting.

### G. Local model / Termux integration
- The later approved product direction documented on `work/frog-private-learning-review` is local-only and rule-based, with no hosted AI, model APIs, Ollama, or Termux model integration. Treat this as the current direction unless the user explicitly changes it.
- PR #1 (Termux Ollama controls) therefore conflicts with that later direction. Keep it open as historical source material; do not port or merge it unless the user explicitly re-approves local-model integration.
- Preserve the current Android/Termux build path itself where needed for building the app; that is separate from shipping an Ollama/model integration.
- Do not add duplicate GIF build steps; the existing Termux Android script already enables GIF support with `expo.gif.enabled=true`.

### H. Legacy image data and image generation
- Image generation for character portraits, book covers, and gallery has been stopped by agreement.
- Preserve the old `character_images`, `book_images`, and `generated_images` data and file paths.
- Keep selection, display, and the agreed manual gallery management of existing images.
- Do not delete, migrate, or rewrite legacy image records as part of disabling generation.

### I. Android app completeness and reliability
- Final target is one coherent, installable Android application, not a collection of disconnected branches.
- Preserve current navigation, settings, character/chat storage, file-reference safeguards, and Android-specific behavior while integrating features.
- Build/test/device verification is a later explicit phase after the feature inventory is reconciled and the user authorizes execution.

## 4. Additional cross-branch features that must be reconciled

The protected `work/frog-private-learning-review` branch contains important work beyond the newest emotional-support commits. It must remain untouched while being used as a read-only source inventory:

- Private learning review UI and revised reply-factory workflows (`TeachingSuggestionReviewPanel`, `replyFactory`, `characterLearning`).
- Ordinary conversation search: local privacy classifier, generic public queries, browser component/service, URL policy, bounded candidate parsing/evaluation, and transient page excerpts.
- Emotional-support intent categories: stress, sadness, anger, confusion, loneliness, and encouragement; fixed generic queries; no raw user message in the query; no automatic knowledge writes.
- Story preparation/research/continuity services and the BookChat screen changes.
- Character temperament/media design documentation and the phone/device test matrix.
- Cleanup that removes hosted model clients, Ollama/Termux model modules, remote character-card browsing, and image-generation screens/services where the approved local-only product direction requires it.

Older media-design notes say explicit sexual imagery is never selected automatically. That restriction was superseded by the later user-approved product correction in Section 20 of `docs/frog-conversation-search-engine-design.md`: contextual adult media is part of the product, with the established essential safety boundaries. Do not resurrect the old blanket restriction while porting other useful design work.

## 5. Current image-bridge implementation status

On the integration branch, the following source changes have been added:
- `src/components/WebImageSearchBridge.tsx`
- `src/utils/characterMediaContext.ts`
- transient rendering/request state in `src/screens/ChatScreen.tsx`
- SDK 53-compatible `expo-image ~2.4.1` dependency and lock metadata.

Static review only so far. No runtime or compile verification has been performed.

Completed during static review:
- Search-result extraction now retries briefly for delayed result-card rendering and still has a bounded timeout/error fallback.
- Editing either the user message or its paired assistant response invalidates the previous transient image and queues a fresh optional lookup for the updated turn.
- Explicit user image requests now map only through a bounded subject allowlist (for example, cat, dog, horse, bird, car, food, landscape, or city). Unknown explicit subjects return no media instead of silently falling back to a character portrait; raw user wording is not forwarded.
- Starting a new conversational turn now clears previously displayed transient remote media as well as cancelling pending image searches, so old-topic images do not remain attached to the evolving conversation.

Items still to review before calling the feature ready:
- Verify result extraction against the live search page during the later authorized device-test phase.
- Confirm cancellation and stale-result behavior across rapid character switches, chat clear, message deletion, and topic changes.
- Confirm the new-turn transient-media clearing behavior against the intended UX during later device testing; current implementation clears all remote media when a new user message is sent.
- Image/GIF rendering behavior and memory use on the target Android phone.
- The deferred network URL/redirect protection work, in its own later phase.

## 6. Integration completion checklist

- [ ] Compare all source branches and open PRs against this ledger.
- [ ] Record each feature as present, missing, partial, conflicting, or deferred.
- [ ] Port only missing compatible features; do not duplicate existing implementations.
- [ ] Confirm data/schema compatibility and preserve all existing user data.
- [ ] Resolve known TypeScript/build issues only in the authorized verification phase.
- [ ] Run the agreed test/build sequence only after explicit user authorization.
- [ ] Verify on the target Android phone before declaring the integrated app complete.

**Status vocabulary:** `Present` = source implementation exists on integration; `Partial` = some but not all agreed behavior is present; `Review` = source branch/PR still needs comparison; `Deferred` = intentionally postponed; `Verified` = runtime/device evidence exists. Do not label source-only work as Verified.
