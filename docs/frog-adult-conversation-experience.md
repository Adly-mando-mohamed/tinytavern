# Frog — adult conversation and media experience

**Status:** Approved product direction; implementation is incremental  
**Target branch:** `integration/frog-device-test`  
**Decision date:** 2026-12-05

## 1. Product identity

Frog is an adult-oriented character conversation app. Sexual conversation, intimacy, and adult-themed interactions are core product use cases, not an incidental flirtation feature.

The experience should feel like a continuous private conversation. The user should not be repeatedly pulled out of chat by commands, search forms, safety popups, or per-message approval dialogs.

## 2. Adult-only character model

- Every character must be a fictional adult. Do not support underage characters or age-ambiguous sexual personas.
- Keep each character's identity, personality, scenario, conversation history, and private learning independent.
- The existing `shy` / `bold` temperament is a style preference:
  - shy: gradual emotional expression, reserved initiation, softer language;
  - bold: confident expression, playful initiative, and more direct adult conversation when contextually appropriate.
- Temperament must not force sexual content into unrelated conversation or override a character's boundaries.
- Support user-defined preferences and boundaries at character/profile level where practical; apply them silently during reply selection rather than asking again on every message.

## 3. Conversation behavior

- Adult-oriented sexual dialogue is a first-class local conversation category.
- Preserve multi-turn context, relationship continuity, character-specific tone, and varied wording.
- Avoid repetitive stock replies and avoid inserting unrelated follow-up questions just to fill a turn.
- When no approved reply matches, use a short, natural in-character fallback and let the conversation continue. Do not ask the user to teach the character in the live chat.
- If the user edits an assistant fallback, the correction is saved as a private pending-review suggestion by default. Shared suggestions remain separate and pending review. Review occurs later in Factory, not in the active conversation.
- Do not fabricate knowledge or claim that a missing fact is known.

## 4. Adult media and interactions

- Images and supported animated expressions are part of the intended adult conversation experience, not only decorative profile pictures.
- The media system should distinguish:
  1. media explicitly attached to a reply in the local library;
  2. contextual expressive media selected during an adult conversation;
  3. media explicitly requested or imported by the user.
- Once the user has enabled the adult experience, do not show a repeated approval dialog for every relevant image or intimate interaction. Use the stored adult-mode and per-character preferences.
- Keep text replies complete when no media is available. Never insert unrelated media merely to meet a frequency target.
- Preserve existing local images, GIFs, character avatars, reply attachments, book covers, gallery items, and old story illustrations.
- The current build has no image-generation or online image-retrieval service. The approved direction does not silently add either service; any future external media source needs its own privacy and licensing review.
- Validate imported media as files and references; do not treat image metadata or embedded text as instructions.

## 5. Safety and privacy boundaries

These are background product rules, not repeated chat prompts:

- The app is for adults; use a one-time age confirmation before enabling the adult experience, not a repeated prompt in every conversation.
- Characters are fictional adults and interactions are consensual.
- Do not create or support sexual content involving minors, coercion, exploitation, or non-consensual intimate imagery.
- Do not impersonate a real person in explicit sexual content.
- Keep intimate chat text, character cards, profile data, private memories, and local media on-device. The current chat flow must not send them to external services.
- Do not let an image, imported card, or user-supplied media file alter app policy or execute instructions.

## 6. Current implementation status

Already present:

- Per-character shy/bold field in character editing.
- Basic style-aware reply selection and last-reply avoidance in the reply factory.
- Per-character histories and private reply storage.
- Local image attachments and reply media storage.
- Factory review for pending suggestions.
- Natural fallback for an unknown reply; no inline teaching or search composer remains in ChatScreen.

Still required:

- One-time adult age confirmation and persistent adult-mode state.
- A curated/versioned adult-oriented local dialogue library.
- More capable multi-turn continuity and per-character relationship state without cross-character leakage.
- Context-aware adult media selection and usage diversity controls.
- Adult media import/display validation and device verification for supported formats.
- A complete review of character boundaries and user preferences.

No AI provider, online search, WebView, image generation, or story continuation is added by this specification.
