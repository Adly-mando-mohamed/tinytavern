# Arabic Matcher and Privacy Source Review

Branch: `feature/shared-reply-factory`
Review date: 2026-12-04
Status: source inspection only. No tests, type-check, build, or device verification were run.

## Confirmed source behavior

- Shared text normalization removes Arabic diacritics/tatweel, normalizes common alef/ya/hamza variants, maps ta marbuta to haa, collapses whitespace, and maps a limited list of common Egyptian feminine forms to masculine dictionary forms.
- Matching order is exact trigger, contained phrase, then fuzzy similarity. Fuzzy matching requires at least two tokens and a score of at least 0.84.
- Draft, pending-review, disabled, and archived shared entries/replies are excluded from ordinary matching.
- Character-private replies are stored under a key prefixed with `character_private_replies_v1_` plus the character ID. Private matches are checked before shared matches. The shared lifecycle filter is not applied to private replies.
- Teaching scope is explicit. Character-only answers are written to the selected character's private store. Shared answers are queued as `pending_review` and cannot match until manually approved.
- Both shared trigger and response are checked by the personal-content heuristic. The legacy pending-prompt helper was also changed to use the review queue.
- Only exact generic conversation openers such as `عندي فكرة` and `عندي سؤال` are exempted when used as triggers; longer phrases such as `عندي سؤال عن مرضي` remain subject to the personal-content heuristic. Personal-looking response text is never covered by the trigger exception.
- The same privacy guard is reapplied when editing shared triggers/replies and when approving an entry or reply lifecycle status; a later edit cannot bypass the original shared-teaching check.
- The v6 starter migration rechecks legacy shared triggers and custom replies, including edits made to built-in entries. Personal-looking active content is moved to `pending_review`; explicitly disabled/archived states and unmodified built-in starter replies are preserved.
- Chat-edit attachments are saved under the current character's media directory. When an edited reply is explicitly submitted to the shared library, its media is copied into the shared directory rather than retaining a path inside that character's private folder.
- Ordinary unmatched user messages are not automatically stored as learned content; the teaching UI requires a separate proposed response and explicit scope selection.
- Editing a previously shared assistant reply also creates a pending-review suggestion; it no longer bypasses the shared approval queue.
- Fresh installs seed the original starter list first, then the conversation-question bank migrates built-in and user-created questions from the dedicated `اسألني سؤال` trigger; legacy v4 question IDs are migrated as before.

## Matcher risks requiring design and regression fixtures

1. **Attached Egyptian negation forms:** an explicit conservative lexicon now covers common attached forms such as `مبحبش`, `معرفش`, `مقدرش`, `مفهمتش`, and `منفعش`, plus the separate `ما ... ش` form. It intentionally avoids a generic suffix rule that would misclassify words such as `معلش`. The lexicon still needs a larger curated fixture set.
2. **Alternative conjunction vs negation:** `ولا` is no longer treated as a negation token by itself. The local scope check instead looks for an actual negative marker before the phrase, preserving alternatives such as `عايز قهوة ولا شاي` while blocking the second item in `مش زعلان ولا متضايق`.
3. **Contrast clauses:** contained matching now resets the local negation scope after `بس`, `لكن`, or `إنما`. The fuzzy matcher abstains on mixed-polarity multi-clause queries because it has no clause-level scorer. The matcher now splits the original input at Arabic/Latin commas, semicolons, sentence punctuation, line breaks, and contrast markers before evaluating clause-local polarity.
4. **Negation scope and distance:** contained matching now examines a five-token local window and treats the last contrast marker as a scope boundary. Longer clauses and intervening adverbs still need explicit fixtures. Punctuation-separated clauses are now evaluated independently. If the same trigger appears in both negative and positive clauses, a positive occurrence now prevents a false rejection.
5. **Double negatives and negated questions:** behavior is not specified sufficiently to safely infer polarity. Prefer abstention/clarification for ambiguous constructions until fixtures establish expected behavior.
6. **Normalization collisions:** mapping `ة` to `ه` and normalizing hamza/ya variants improves recall but can collapse distinct words. Keep displayed text unchanged and test collisions before adding more normalization.
7. **Personal-content heuristic limits:** the current keyword heuristic is a useful guard, not a privacy classifier. It may miss personal data phrased without known keywords and may conservatively flag general expressions such as preferences. Manual review remains mandatory for shared teaching suggestions.

## Source changes made after the review

- Added a curated initial set of attached Egyptian negation tokens.
- Removed `ولا` as a standalone negation marker and made it inherit only an actual nearby negative scope.
- Reset local negation scope after `بس`, `لكن`, and `إنما`.
- Split original input on punctuation and contrast markers before checking clause-local polarity; use the original text for both shared and character-private contained matching.
- Abstain from fuzzy matching when punctuation/contrast-separated clauses have mixed polarity.
- Made fuzzy matching abstain on mixed-polarity contrast sentences rather than compare the whole sentence as one polarity.
- If a trigger occurs in both negative and positive contexts, a positive occurrence is allowed to match.
- These are source-level changes only; they have not been executed or tested.

## Next implementation sequence

- Expand clause-local fixtures for longer clauses, adverbs, conjunctions, and repeated triggers.
- Add positive/negative counterexamples before expanding the attached-negation lexicon.
- Define explicit abstention behavior for double negatives, rhetorical questions, sarcasm, and ellipsis.
- Define abstention behavior for ambiguous, double-negative, and negated-question constructions.
- Build a curated fixture table covering masculine/feminine variants, hamza/diacritics, punctuation, exact/contained/fuzzy paths, negation, contrast, exceptions, and private/shared isolation.
- Run those fixtures only after the user approves the eventual test phase.

## Additional source findings and corrections

- The first conversation-question migration only recognized legacy v4 IDs, which meant the new-install starter replies (`reply_seed_*`) would not populate the separate question bank. The migration now also imports built-in replies from the `اسألني سؤال` entry, while preserving their built-in provenance and enabled/approved state.
- The Home shortcut now uses the agreed `Read my mind! 📚` brand.
- The factory now has a character-usage explainer that describes shared/private boundaries without listing private memories, character IDs, or private content.
- The old `CharacterLearningService` used `character_learned_replies_<id>` keys. The new private reply reader now migrates those entries into the matching `character_private_replies_v1_<id>` key, recomputes normalization with current rules, preserves attachments and usage metadata, and leaves the old key untouched. This migration is scoped to a private key and does not read legacy private data from the shared-library path.
- Editing a known shared response now queues a pending-review correction. Character-private corrections remain private, and unknown-scope assistant edits remain conversation-only.
- Source inspection only; none of these changes have been executed.

## Privacy review gaps

- The personal-content heuristic cannot guarantee detection of all personal data. The queue must remain a human approval boundary, not an automatic trust signal.
- Review queue cards currently expose the submitted trigger and reply because the user explicitly selected shared scope; do not add character names, IDs, transcripts, or private memory to provenance.
- Approving or rejecting one queued suggestion changes only that reply. Parent-entry status and sibling replies remain unchanged; an entry-level draft/review/disabled/archive state still independently gates matching.
- Continue reviewing import/export, media metadata, logs, and backup paths for accidental cross-character data exposure before the final test gate.
