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
- Approving one pending reply must not approve sibling pending replies automatically.
- Rejecting a pending suggestion must archive only that reply and must not delete its trigger or unrelated replies.
- Editing a previously shared reply must create a pending-review correction.
- Editing an assistant reply whose scope is unknown must not create shared or private knowledge.
- A private correction must remain scoped to the selected character.
- Personal-looking trigger text and response text must be blocked from shared storage.

## Important known limits

- Attached negation uses a curated lexicon, not full Egyptian Arabic morphology. Add variants only with positive and negative counterexamples.
- Double negatives, sarcasm, rhetorical questions, ellipsis, and scope crossing several clauses remain conservative-abstention cases.
- The fuzzy scorer is not clause-aware. Mixed-polarity multi-clause inputs should abstain rather than be treated as one global polarity.
- The personal-content heuristic is not a complete privacy classifier. The manual review queue is still required.
- No row in this document has been executed. Test execution remains behind the user's explicit approval gate.
