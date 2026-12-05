# Arabic Matcher Regression Fixtures

Purpose: define expected matcher behavior before the later approved test phase.
Status: documentation only. These cases have not been executed.
Target branch: `integration/frog-device-test`.

## Expected behavior matrix

| Input | Candidate trigger | Expected |
|---|---|---|
| `تعبان` | `تعبان` | Exact match |
| `انا تعبان النهارده` | `تعبان` | Contained match |
| `أنا تعبانه النهارده` | `تعبان` | Match after feminine normalization |
| `مُتضايق` | `متضايق` | Match after diacritic normalization |
| `مش تعبان` | `تعبان` | Abstain from positive trigger |
| `انا مش تعبان خالص` | `تعبان` | Abstain from positive trigger |
| `ما تعبتش` | `تعبت` | Abstain when local negative pattern is recognized |
| `مبحبش القهوة` | `القهوة` | Abstain from positive preference trigger |
| `معرفش الموضوع` | `الموضوع` | Negative phrase must not create a positive match |
| `مقدرش أكمّل` | `أكمل` | Abstain from positive ability trigger |
| `معلش، تعبان شوية` | `تعبان` | Match; `معلش` is not a generic negation suffix |
| `ابدأ من هنا` | `هنا` | Match; imperative `ابدأ` must not be mistaken for standalone negation |
| `مش تعبان مع ذلك زهقان` | `زهقان` | Match positive contrast clause after `مع ذلك` |
| `مش تعبان مع ذلك زهقان` | `تعبان` | Abstain from negative clause before `مع ذلك` |
| `عايز قهوة ولا شاي` | `شاي` | Match; alternative `ولا` is not negation by itself |
| `مش زعلان ولا متضايق` | `متضايق` | Abstain; `ولا` continues the negative clause |
| `مش تعبان، بس زهقان` | `زهقان` | Match positive clause |
| `مش تعبان، بس زهقان` | `تعبان` | Abstain from negative clause |
| `مش تعبان لكن زهقان` | `زهقان` | Match positive contrast clause |
| `مش تعبان. زهقان` | `زهقان` | Match positive punctuation-separated clause |
| `مش تعبان؛ زهقان` | `تعبان` | Abstain from negative punctuation-separated clause |
| `مش مش تعبان` | `تعبان` | Conservative abstention until double-negative semantics are explicitly designed |
| `مش تعبان؟` | `تعبان` | Abstain from positive trigger in a negated question |
| `هل مش تعبان؟` | `تعبان` | Abstain from positive trigger in a negated question |
| `تعبان ومش مبسوط` | `تعبان` | Match the positive first clause |
| `تعبان ومش مبسوط` | `مبسوط` | Abstain from positive trigger in the negative second clause |

## Normalization, boundaries, and ambiguity

- Test alef variants: `أهلا`, `إهلا`, `اهلا`.
- Test ya/alef-maqsura and hamza variants without changing displayed source text.
- Test ta-marbuta normalization collisions with real words that differ after mapping `ة` to `ه`; collisions must be visible in duplicate review rather than silently merging unrelated entries.
- Test repeated spaces, leading/trailing spaces, Arabic punctuation, Latin punctuation, emoji, and line breaks.
- Test one-token inputs and short ambiguous messages; matcher should abstain and ask for clarification rather than fuzzy-match.
- Test phrase-boundary behavior: a trigger must not match as a substring inside a longer unrelated token.
- Test a phrase repeated in both negative and positive clauses; a positive occurrence should remain eligible.
- Test the fuzzy threshold with near-miss phrases and ensure the closest wrong candidate is not selected.
- Test two candidates with equal or nearly equal fuzzy scores; the matcher should abstain rather than silently select by storage order.
- Test long negative clauses where the negation is more than five tokens before the matched phrase.
- Test mixed-polarity clauses joined with `و`, commas, semicolons, full stops, and contrast words.
- Test malformed or empty stored entries; a read failure must not overwrite the existing library with defaults.

## Scope, privacy, and review lifecycle

- A private reply for character A must not be returned for character B.
- A private reply must be checked before shared matching for the same character.
- A disabled/archived shared reply must not match; the same lifecycle state must not silently disable a private reply.
- A shared teaching suggestion must not match while pending review.
- A pending shared suggestion with attachments must display its media previews in the review panel before the user can approve or archive it.
- Approving one pending reply must not approve sibling pending replies automatically.
- Rejecting a pending suggestion must archive only that reply and must not delete its trigger or unrelated replies.
- Editing a previously shared reply must create a pending-review correction; it must not silently replace approved shared knowledge.
- If a shared-reply correction is rejected by the privacy guard, the edited chat message must remain saved as conversation content while the UI clearly reports that the knowledge correction was not saved.
- Editing a shared reply into personal-looking content from the factory panel must show a handled validation message without an unhandled promise rejection.
- Editing an assistant reply whose scope is unknown must not create shared or private knowledge.
- A private correction must remain scoped to the selected character.
- Personal-looking trigger text and response text must be blocked from shared storage.
- Generic opener exceptions must apply only to the exact approved phrase, not longer personal phrases.
- Approval must recheck privacy rules at the moment of approval, not rely only on validation performed when the item was first created.
- Switching characters while an asynchronous message load or reply lookup is in progress must never display or save one character's data under another character.

## Shared-trigger privacy and migration cases

- Exact generic trigger `عندي فكرة` is allowed in the shared library; adding personal details after it must not inherit the exception.
- Exact generic trigger `عندي سؤال` is allowed in the shared library.
- Extended trigger `عندي سؤال عن مرضي` is not covered by the generic-opener exception and must be rejected from shared storage by the personal-content guard.
- Personal trigger `عندي مرض` is rejected from shared storage.
- A response containing `بحب القراءة` is rejected from shared storage as a personal preference.
- Editing a shared trigger or reply into personal-looking content must be rejected.
- Approving a pending reply or parent entry must recheck the trigger/response privacy guard and must not bypass it.
- The v6 migration must quarantine personal-looking legacy custom content but leave unmodified built-in starter replies' own status unchanged, even when their parent trigger is quarantined for review; the parent entry must still prevent matching until reviewed.
- Deleting a built-in starter entry must leave a tombstone and must not restore it on a later starter-version migration.
- Deleting one built-in starter reply must not restore that reply on a later starter-version migration.
- A private chat attachment must be stored under the selected character's media directory.
- If the user explicitly submits that edited reply to shared review, its attachment must be copied into shared media storage; the shared record must not point into the character-private directory.
- Migrating conversation questions must preserve disabled status from either the old parent entry or the individual reply.
- Deleting a migrated legacy conversation question must leave a tombstone so a later re-migration does not restore it.
- An existing conversation-question bank must import newly introduced built-in question IDs on a later migration version without duplicating existing text or overwriting user edits.
- Media-only or blank legacy replies must not become blank conversation questions during migration.
- New shared reply creation or trigger editing must reject the reserved `اسألني سؤال` trigger and direct the user to the separate conversation-question bank.

## Media and storage integrity

- A per-character media override must affect only that character; `inherit`, `custom`, and `none` must remain distinct.
- A custom override must contain one to five valid attachments; malformed override data must fail safely without replacing the shared reply.
- Removing or replacing an attachment must not delete a file still referenced by another reply or character.
- Failed image copy or character update must preserve the previous avatar and character record.
- Deleting a character or reply must have a defined cleanup policy for orphaned media files without deleting files still in use.
- A shared reply must never retain a URI pointing into a character-private media directory.

## Static implementation review notes

These are source-review findings, not executed test results:

- `ReplyFactoryService.normalize` currently maps `ة` to `ه` globally. The collision-review requirement above is important; this mapping must not silently merge distinct words.
- The negation vocabulary is curated, not full Egyptian Arabic morphology. The current prefix check is local, so long-distance negation and clause-scope cases need explicit coverage.
- The shared and private fuzzy matchers now track the second-best score and abstain when the top two candidates are within a 0.08 score margin. The threshold and margin still require execution against the fixture set before calibration can be considered validated.
- Editing an approved shared reply now preserves the approved record and appends a separate `pending_review` correction. Editing draft/pending/disabled/archived records retains their existing lifecycle state. This source change has not been executed.
- The shared-reply correction path copies edited attachments into shared media storage and safely handles legacy replies with no attachment array. File cleanup for removed/orphaned attachments remains a separate unresolved lifecycle task.
- The normalizer still maps `ة` to `ه` globally for backward compatibility with existing stored normalized triggers. This can merge distinct words; removing that mapping safely requires a versioned, collision-aware migration that preserves existing user data. Do not change this normalization in isolation.
- Negation handling remains a curated local heuristic, not a complete Egyptian Arabic grammar. Long-distance scope, attached negative morphology, dialect variation, and clause ambiguity need broader design and fixture coverage.
- The personal-content heuristic is not a complete privacy classifier. Approval-time checks and manual review remain necessary.
- No row in this document has been executed. Build and test execution remain behind the user's explicit approval gate.
