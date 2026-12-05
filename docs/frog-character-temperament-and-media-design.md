# Frog character temperament and conversational media design

Status: approved product requirement; implementation is incremental.

## Character creation

Every character has an independent `conversationStyle` preference:

- `shy`: gentle, reserved, gradually expressive, and more hesitant about initiating flirtatious exchanges.
- `bold`: confident, playful, more expressive, and more willing to initiate light banter or flirtation when the conversation context supports it.

The setting is selected while creating a character and remains editable later. It belongs to that character's card/profile, never to global app settings. Existing imported or stored character cards without this field remain valid and default to `shy` until the user changes the choice.

The temperament is a style preference, not a replacement for the character's own personality, scenario, boundaries, or user intent. It must not make every reply formulaic or force flirtation into unrelated conversations.

## Chat experience

The goal is a lively, natural conversation rather than a repetitive question-and-answer loop. The selected temperament may guide which locally approved reply variants, conversational prompts, and follow-up styles are preferred:

- shy: softer reactions, gradual emotional expression, gentle humor, and less direct initiation;
- bold: confident reactions, playful humor, clearer expression, and more initiative.

Both styles should retain variety, context relevance, and the character's independent conversation history. A style selection alone does not create new language knowledge or authorize fabricated replies. Where no suitable approved response exists, retain the existing clarification/learning fallback rather than inventing content.

The first chat integration passes the selected character's style into reply selection. It gives a modest preference to already-approved reply variants whose Egyptian-Arabic wording contains a small set of style-associated cues; when no matching cue exists, the existing reply pool remains eligible. This is a lightweight heuristic, not semantic understanding or a guarantee that every response will sound different. The same rule applies to private character replies, and pending/unapproved learning content remains excluded.

Reply variety also avoids selecting the immediately previous reply from the same matched entry when another approved alternative exists. This last-reply marker is stored within the shared entry or that character's private entry, so private character histories remain separate. It does not generate new lines or insert unsolicited follow-up questions. More proactive, context-aware conversation requires additional approved content and a separately designed local dialogue policy; the current rules must not fabricate it.

## Two separate image systems

1. **Expressive conversation images:** Frog may select an already available, context-matching image to complement a message and the character's temperament. The text reply must remain complete and understandable if no image is available.
2. **User-requested image search:** when the user explicitly asks for a particular image, Frog searches for that requested subject and selects a relevant existing image. This is separate from automatic expressive-image selection.

The two systems must keep separate triggers and selection intent. Neither system generates images.

## Image selection safeguards

- Rank images by the current conversational context and the character's selected temperament, not by temperament alone.
- Track recent image usage per character/conversation and apply a cooldown or diversity penalty to avoid repeated images.
- Reject images that are weakly related to the current message or do not fit the requested subject.
- Never make the text response depend on successful image retrieval.
- Explicit sexual imagery is not selected automatically. A bold temperament is not consent or an image request; explicit imagery requires a clear user request and must still follow applicable safety boundaries.
- Keep image references and usage metadata separate from character identity text and ordinary reply text.

## Implementation boundary

The initial code slice adds and persists the per-character `conversationStyle` field and exposes the two choices in character creation/editing. It does not yet implement temperament-aware reply ranking, automatic expressive-image selection, image search, repetition tracking, or media safety filtering. Those remain separate implementation slices and must preserve existing character cards, private memories, image storage, and conversation histories.

No build, tests, APK, or GitHub Actions run is authorized by this design note.
