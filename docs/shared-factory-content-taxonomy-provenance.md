# Shared Factory Content Taxonomy and Provenance

Branch: `feature/shared-reply-factory`
Status: design baseline; metadata/lifecycle implementation and explicit teaching-scope UI are now present at source level. Runtime verification remains pending.
Scope: shared factory records only. Character-private learning remains in its existing per-character store.

## 1. Keep three independent concepts separate

A record's **content kind**, **lifecycle status**, and **origin** answer different questions. They must not be represented by one enum.

### Content kind

- `phrase`: a conversational expression or short response pattern (greeting, acknowledgement, reaction, common wording).
- `topic`: a conversational situation, intent, or subject that invites a contextual response (mood, writing support, advice request, creative prompt).
- `fact`: a factual statement/answer that can be shared safely and is not a fact about a particular user or character.

A fact is not automatically safe to share just because it is phrased as a sentence. Personal identity, relationships, preferences, history, location, health, and other user- or character-specific details belong in that character's private memory. Do not seed shared facts until their source and scope are clear. The current starter library contains no intentionally seeded `fact` entries; do not relabel existing phrases/topics as facts merely to fill the category.

### Lifecycle status

Recommended entry/reply lifecycle:

- `draft`: being written; unavailable to ordinary matching.
- `pending_review`: proposed content awaiting explicit user review; unavailable to ordinary matching.
- `approved`: reviewed and approved content.
- `disabled`: deliberately retained but unavailable to matching.
- `archived`: retained for history/restore but unavailable to matching.

The current `isEnabled` reply switch is an operational toggle, not provenance or editorial approval. Keep it backward-compatible and do not silently reinterpret it as the full lifecycle. Matching should require an approved record and an enabled reply once lifecycle support is implemented. Existing records must remain available during the migration until their compatibility mapping is explicit.

### Origin / provenance

Recommended origin values:

- `built_in`: shipped with the app as a starter entry/reply.
- `user_taught`: supplied in the explicit teaching flow.
- `editor_created`: manually created in the factory editor.
- `imported`: brought in through a future import workflow.
- `legacy_unclassified`: pre-metadata record whose origin cannot be established reliably.

Store provenance at the smallest meaningful unit: a reply can be user-taught while another reply under the same trigger is built-in. Entry-level origin is only a fallback/summary, not proof that every reply has the same source.

Suggested optional metadata (all additive):
- `origin`
- `status`
- `sourceLabel` (human-readable source description; never a private account identifier)
- `createdAt` / existing timestamps
- `reviewedAt` (when applicable)
- `schemaVersion`

Do not store raw conversation transcripts, private character memory, or personal identifiers in shared provenance.

## 2. Explicit scope rule for teaching

The teaching flow must show the proposed response and ask the user to choose:
- shared factory, only for general reusable content; or
- this character's private memory, for personal/identity/relationship/history details or content intended for one character.

The system may warn that a response looks personal, but must not silently choose the destination or save it before the user confirms. A private reply must never be promoted into the shared library automatically. Ordinary user messages must never become teaching data unless the user is answering an explicit teaching prompt.

## 3. Migration contract

When metadata is implemented:

1. Add optional fields; do not replace existing IDs, triggers, normalized triggers, reply text, attachments, order, usage counters, favorites, or enabled flags.
2. Treat existing shipped starter IDs as `built_in` and `approved`.
3. Treat pre-existing custom records with unknown origin as `legacy_unclassified`; preserve their current matching behavior during the compatibility phase rather than silently disabling them.
4. Preserve existing user edits and deletions. A seed revision may update a record only when its text still exactly matches the known old seed value, following the current seed-migration contract.
5. Do not reconstruct missing/deleted starter content from guesses. New starter content gets stable IDs and a versioned, additive migration.
6. Keep character-private storage separate; do not copy its records into the shared store.
7. Validate imported or taught content before approval; duplicate detection must not erase provenance or attachments.

## 4. Current source observations

- `FactoryEntryKind` currently has `phrase | topic | fact`.
- Built-in starter entries are currently phrases/topics; no starter fact has been intentionally seeded.
- Private learned entries currently use `kind: 'fact'`, which is acceptable only because they are stored under a character-specific key and never enter the shared library.
- Shared `addReply` rejects likely personal triggers and replies. The teaching path previews the proposed answer and requires an explicit shared/private choice. Shared teaching answers enter `pending_review`; they are not available to matching until manually approved in the suggestion review panel. Private answers remain in the selected character's private store.
- `FactoryReply` currently has favorite/enabled flags but no origin/status metadata.
- The shared editor currently creates active content directly. The lifecycle UI allows explicit draft/review/approve/disable/archive transitions with confirmation. Teaching-origin shared replies use the separate pending-review queue and require manual approval before matching.

## 5. Work still required

- [x] Implement additive metadata types and backward-compatible migration (source-level).
- [x] Add clear origin/status display and editing controls in the detail view (source-level).
- [x] Make the teaching flow preview the proposed answer and require explicit shared/private scope confirmation (source-level).
- [x] Route shared teaching answers to pending review; show trigger, reply, source, shared scope, and duplicate warnings; require explicit approval or archive before matching (source-level).
- [x] Add matcher gates so draft/pending/disabled/archived content cannot match (source-level).
- Reconcile the complete original user-supplied Egyptian Arabic content batches before expanding the starter seed. The current available project notes summarize those batches but do not preserve their complete exact wording; do not invent replacements and present them as user-supplied.
- Keep facts separate from conversation questions, teaching prompts, and character-private facts.
- Add migration and matching fixtures later, after the implementation is complete and the user separately authorizes tests.

## Decision summary

Content kind = what the content means. Lifecycle = whether it may be used. Origin = where it came from. Personal facts stay character-private. Teaching scope requires explicit user confirmation. These are design rules, not claims that the current app already implements them.
