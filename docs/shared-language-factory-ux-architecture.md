# Read my mind! 📚 — UX and Architecture Notes
> **Historical design note:** The current Frog integration branch no longer includes the interactive-book model path or image-generation integration. Existing saved book content and images remain available; story continuation and image generation are inactive.


Status: design baseline for `feature/shared-reply-factory`.
Scope: ordinary character chat and shared language factory only. Interactive books remain on their existing model path. Image generation remains independent.

## Product principles

1. The interface should feel like a chat app first, not an administration console.
2. Keep the current visual language, spacing, typography, message bubble layout, media placement, and navigation conventions. New factory screens must reuse existing design tokens and components rather than introduce a competing visual style.
3. Progressive disclosure: show the common actions first; put advanced controls behind clearly named secondary screens or expandable sections.
4. No destructive action without confirmation; edits should be undoable where practical.
5. Never block an ordinary conversation because a phrase is unknown or a learning suggestion is available.
6. Preserve character identity, private memory, and per-character settings. Shared content is shared; private facts never flow into the shared library.

## User-facing information architecture

- Conversation: ordinary chat remains visually unchanged. A low-pressure learning suggestion may appear only when useful, and never auto-saves the next message.
- Read my mind! 📚 home: concise overview, search, recent additions, pending suggestions, and links to Library, Questions, Character usage, and Quality.
- Library: browse/search by category and content type; inspect triggers, variants, gender forms, context, provenance, status, and usage. Add/edit/disable/archive entries without navigating through multiple modal layers.
- Conversation questions: a dedicated collection for icebreakers and follow-up questions. Keep it separate from teaching prompts that ask the user to provide a missing bot response.
- Teaching prompts: a separate workflow. The bot asks a specific teaching question; the user's answer is explicitly treated as a proposed bot response. Preview the result and choose shared-library or character-private scope before saving.
- Character usage: show which characters can access shared content, while keeping identity cards, private memory, and preferences isolated.
- Quality review: duplicates, near-duplicates, malformed Egyptian colloquial, gender/template issues, negation conflicts, and ambiguous triggers.
- History: version changes, source/provenance, restore, import/export.

## Interaction flow and smoothness

- Prefer one primary action per screen and short, predictable flows.
- Search should work across trigger, response, category, and alternate phrasing.
- Editing should preserve scroll position and return the user to the item they were editing.
- Use inline validation and explain the problem in plain Egyptian Arabic; do not show raw internal errors.
- Save drafts locally where appropriate; distinguish Draft, Pending review, Approved, Disabled, and Archived.
- Confirm only meaningful destructive actions. Offer Undo after reversible edits.
- Bulk import must preview counts, duplicates, conflicts, and gender/format warnings before applying.
- Empty states should explain what the section does and provide one clear next action.
- Keep accessibility basics: readable contrast, touch targets, dynamic text, and RTL-safe layout.

## Shared engine boundaries

### Shared library
Contains general Egyptian Arabic vocabulary, expressions, common situations, neutral facts, shared replies, and general conversation questions. Entries should carry:
- stable ID and schema version
- trigger/aliases and normalized forms
- category, intent, and content type
- one or more reply/question variants
- gender-aware templates and supported address forms
- negation/affirmation polarity and scope hints where known
- context constraints and ambiguity notes
- provenance (built-in, user-taught, imported, editor-created)
- review status, timestamps, version, and usage metadata

### Character profile
Defines character identity, bot gender, personality, allowed topics, voice/style preferences, and response preferences. It may select and render shared content but does not own a copied shared dictionary.

### Character-private memory
Contains only facts, relationship details, and learned responses scoped to that character. It must never be promoted to shared content automatically.

### Response pipeline
1. Normalize Arabic spelling and common Egyptian variants without changing the displayed user text.
2. Detect likely intent and phrase boundaries.
3. Determine polarity and scope of negation; avoid matching a positive trigger inside a negated clause.
4. Resolve gender/address templates using character and user settings.
5. Apply character voice constraints to shared candidate replies.
6. Rank by intent, context, specificity, confidence, and recent-use diversity.
7. If confidence is low or meanings conflict, ask a natural clarification instead of guessing.
8. Record lightweight usage/quality signals without storing private character memory in the shared factory.

## Negation quality rules

Do not treat a list of negation words as a complete parser. Handle local scope, Egyptian colloquial constructions (e.g. مش، موش، مفيش، ما...ش، مبقاش، معدش), exceptions, contrast clauses, double negatives, and negated questions as distinct cases. Fuzzy matching must not cross polarity. If scope is uncertain, abstain or clarify. Build a curated regression corpus before enabling broader matching.

## Gender and formatting rules

Keep character gender and user-address gender as separate fields. Template rendering must support masculine, feminine, and neutral user forms and masculine/feminine character forms. Validate the entire rendered sentence, not just individual substitutions. Missing template forms should fall back safely to neutral wording rather than malformed text. Preserve Arabic punctuation, line breaks, emoji, and existing message formatting.

## Content lifecycle

Draft → Validation → Pending review (when needed) → Approved → Active → Disabled/Archived.
User-taught entries must show their destination scope before saving. A user answer is not automatically treated as teaching unless it was explicitly requested by a teaching prompt. Preserve provenance and allow edits/deletion/restore. Migrations must preserve user-customized content and user-deleted defaults.

## Scale and performance

- Load categories and search results incrementally; do not render the whole large library at once.
- Cache approved shared entries and invalidate by library version.
- Keep per-character private stores separate.
- Use stable IDs and indexes for normalized triggers and aliases.
- Keep media references separate from text payloads and load media on demand.
- Track usage in a bounded, privacy-conscious way; avoid unbounded conversation logs in the factory.

## Rollout and safety

1. Finish the schema and matcher design.
2. Audit existing screens/components and reuse the app's current design system.
3. Add a small set of deterministic unit fixtures for normalization, negation scope, gender rendering, and migration preservation.
4. Implement library and question management in incremental slices.
5. Connect characters through the shared service without copying private memory.
6. Only after explicit user approval, run tests/build and verify on-device layout, RTL, scrolling, and performance.

No tests or APK build are authorized by this design note. Do not merge this branch into the original branch without explicit permission.
