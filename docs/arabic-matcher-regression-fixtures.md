# Arabic Matcher Regression Fixtures

Branch: `feature/shared-reply-factory`
Purpose: define expected matcher behavior before the later approved test phase.
Status: documentation only. These cases have not been executed.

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
| `ابدأ من هنا` | `هنا` | Match; imperative `ابدأ` must not be mistaken for standalone negation |
| `مش تعبان مع ذلك زهقان` | `زهقان` | Match positive contrast clause after `مع ذلك` |
| `مش تعبان مع ذلك زهقان` | `تعبان` | Abstain from negative clause before `مع ذلك` |
| `عايز قهوة ولا شاي` | `شاي` | Match; alternative `ولا` is not negation by itself |
| `مش زعلان ولا متضايق` | `متضايق` | Abstain; `ولا` continues the negative clause |
| `مش تعبان، بس زهقان` | `زهقان` | Match positive clause |
| `مش تعبان، بس زهقان` | `تعبان` | Abstain negative clause |
| `مش تعبان لكن زهقان` | `زهقان` | Match positive contrast clause |
| `مش تعبان. زهقان` | `زهقان` | Match positive punctuation-separated clause |
| `مش تعبان؛ زهقان` | `تعبان` | Abstain negative punctuation-separated clause |
| `مش مش تعبان` | `تعبان` | Conservative abstention until double-negative semantics are explicitly designed |
| `مش تعبان؟` | `تعبان` | Abstain from positive trigger in a negated question |
| `هل مش تعبان؟` | `تعبان` | Abstain from positive trigger in a negated question |
| `تعبان ومش مبسوط` | `تعبان` | Match the positive first clause |
| `تعبان ومش مبسوط` | `مبسوط` | Abstain from positive trigger in the negative second clause |

## Normalization and ambiguity cases

- Test alef variants: `أهلا`, `إهلا`, `اهلا`.
- Test ya/alef-maqsura and hamza variants without changing displayed source text.
- Test ta-marbuta normalization collisions with real words that differ after mapping `ة` to `ه`; collision must be visible in duplicate review rather than silently merging unrelated entries.
- Test repeated spaces, leading/trailing spaces, Arabic punctuation, Latin punctuation, emoji, and line breaks.
- Test one-token inputs and short ambiguous messages; matcher should abstain and ask for clarification rather than fuzzy-match.
- Test phrase-boundary behavior: a trigger must not match as a substring inside a longer unrelated token.
- Test a phrase repeated in both negative and positive clauses; a positive occurrence should remain eligible.
- Test the current fuzzy threshold with near-miss phrases and ensure the closest wrong candidate is not selected.

## Scope and privacy cases

- A private reply for character A must not be returned for character B.
- A private reply must be checked before shared matching for the same character.
- A disabled/archived shared reply must not match; the same lifecycle state must not silently disable a private reply.
- A shared teaching suggestion must not match while pending review.
- A pending shared suggestion with attachments must display its media previews in the review panel before the user can approve or archive it.
- Approving one pending reply must not approve sibling pending replies automatically.
- Rejecting a pending suggestion must archive only that reply and must not delete its trigger or unrelated replies.
- Editing a previously shared reply must create a pending-review correction.
- If a shared-reply correction is rejected by the privacy guard, the edited chat message must remain saved as conversation content while the UI clearly reports that the knowledge correction was not saved.
- Editing a shared reply into personal-looking content from the factory panel must show a handled validation message without an unhandled promise rejection.
- Editing an assistant reply whose scope is unknown must not create shared or private knowledge.
- A private correction must remain scoped to the selected character.
- Personal-looking trigger text and response text must be blocked from shared storage.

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

## Important known limits

- Attached negation uses a curated lexicon, not full Egyptian Arabic morphology. Add variants only with positive and negative counterexamples.
- Double negatives, sarcasm, rhetorical questions, ellipsis, and scope crossing several clauses remain conservative-abstention cases.
- The fuzzy scorer is not clause-aware. Mixed-polarity multi-clause inputs should abstain rather than be treated as one global polarity.
- The personal-content heuristic is not a complete privacy classifier. The manual review queue is still required.
- No row in this document has been executed. Test execution remains behind the user's explicit approval gate.
