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
- Ordinary unmatched user messages are not automatically stored as learned content; the teaching UI requires a separate proposed response and explicit scope selection.

## Matcher risks requiring design and regression fixtures

1. **Attached Egyptian negation forms:** the current recognizer handles separate forms such as `مش` and the pattern `ما ... ش`, but does not explicitly cover common attached forms such as `مبحبش`, `معرفش`, `مقدرش`, `مفهمتش`, and `منفعش`. A generic suffix rule could create false positives, so add a curated lexicon or morphology-aware rule rather than blindly treating every word ending in ش as negated.
2. **Alternative conjunction vs negation:** `ولا` is currently treated as a negation marker whenever it appears immediately before a trigger. This can suppress a valid alternative in a sentence such as `عايز قهوة ولا شاي`. It should only extend a preceding negative clause, as in `مش زعلان ولا متضايق`.
3. **Contrast clauses:** punctuation is removed during normalization. Contained matching can still match a positive phrase after a nearby contrast marker in some cases, but fuzzy matching compares whole-query negation with whole-trigger negation. A message like `مش تعبان بس زهقان` can therefore be rejected by fuzzy matching even though the second clause is positive.
4. **Negation scope and distance:** the current contained-match guard inspects only a small token window before a trigger. Longer clauses, intervening adverbs, and multiple clauses need explicit fixtures.
5. **Double negatives and negated questions:** behavior is not specified sufficiently to safely infer polarity. Prefer abstention/clarification for ambiguous constructions until fixtures establish expected behavior.
6. **Normalization collisions:** mapping `ة` to `ه` and normalizing hamza/ya variants improves recall but can collapse distinct words. Keep displayed text unchanged and test collisions before adding more normalization.
7. **Personal-content heuristic limits:** the current keyword heuristic is a useful guard, not a privacy classifier. It may miss personal data phrased without known keywords and may conservatively flag general expressions such as preferences. Manual review remains mandatory for shared teaching suggestions.

## Next implementation sequence

- Preserve clause boundaries or tokenize contrast markers before punctuation is discarded.
- Separate positive/negative polarity per clause rather than using one whole-query boolean.
- Treat `ولا` as negative only when attached to a negative scope; otherwise treat it as an alternative conjunction.
- Add explicit common attached-negation patterns with exceptions and a conservative fallback.
- Define abstention behavior for ambiguous, double-negative, and negated-question constructions.
- Build a curated fixture table covering masculine/feminine variants, hamza/diacritics, punctuation, exact/contained/fuzzy paths, negation, contrast, exceptions, and private/shared isolation.
- Run those fixtures only after the user approves the eventual test phase.

## Privacy review gaps

- The personal-content heuristic cannot guarantee detection of all personal data. The queue must remain a human approval boundary, not an automatic trust signal.
- Review queue cards currently expose the submitted trigger and reply because the user explicitly selected shared scope; do not add character names, IDs, transcripts, or private memory to provenance.
- Continue reviewing import/export, media metadata, logs, and backup paths for accidental cross-character data exposure before the final test gate.
