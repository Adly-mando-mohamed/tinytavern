# Frog deletion safety review

Branch: `integration/frog-device-test`

## Scope

This review covers character and book deletion only. Story continuation remains paused. No build, test, APK, or GitHub Actions workflow was run as part of this review.

## Current integration behavior

- `CharacterStorageService.deleteCharacter` removes the character record and then attempts to clean up an unreferenced avatar. It does not currently remove the character's private transcript or private learning/reply data.
- `BookStorageService.deleteBook` removes the book record and then attempts to clean up an unreferenced cover. It does not currently clear the book's conversation history.
- These behaviors can leave orphaned private records, but they avoid silently deleting conversation and learning data.

## Candidate implementation rejected

The private-review branch's `CharacterStorageService.deleteCharacter` deletes private reply/learning data and the character transcript before persisting the updated character list. A failure in the final character-list write can leave the character record present after its private data has already been deleted.

That ordering is not safe to transplant.

The private-review branch's `BookStorageService` also includes tombstone and stale-write protections coupled to story-related fields and services. The complete file must not be copied into the current branch because story continuation and preparation are out of scope.

## Safe integration requirements

Any future deletion implementation must:

1. Persist the primary record deletion before attempting irreversible cleanup, or use a recoverable staged/tombstone transaction.
2. Never delete a character's private data before the character-record deletion has safely committed.
3. Scope every cleanup operation to the exact deleted character or book ID.
4. Be idempotent so a failed cleanup can be retried without harming unrelated records.
5. Prevent stale asynchronous writes from recreating deleted history or selected IDs.
6. Preserve shared media whenever another character, book, reply, or gallery record still references it.
7. Keep cleanup failure separate from primary record deletion failure and report the resulting state accurately.
8. Preserve legacy data until a retention policy is explicitly implemented; do not silently cascade-delete transcripts or learned knowledge.

## Implemented conservative deletion guard

The integration branch now uses src/services/entityDeletionStorage.ts to persist versioned, type-scoped deletion markers for character and book IDs.

- Character and book reads filter IDs with deletion markers, so a process interruption after the marker is written cannot make the entity reappear in normal lists.
- The marker is written before the primary list is updated. If the list write fails, the marker remains authoritative and subsequent reads still hide the entity; the operation may report an error, but it does not expose the deleted entity again.
- Book list writes also filter marked IDs, preventing a stale full-list write from restoring a deleted book.
- Per-entity chat-history writes check both character and book markers while holding the shared reference lock, preventing delayed chat saves from recreating history after deletion.
- Private transcripts, learned replies, reply-factory data, and learning attachments are deliberately retained. They are not cascaded or physically deleted. This preserves recoverability but currently leaves private records orphaned after deletion.
- Avatar/cover cleanup remains reference-aware and occurs only after the primary deletion path. Shared files remain protected by the existing reference scan and lock.
- Markers are intentionally retained. IDs are generated uniquely; no marker compaction or ID reuse is implemented.

## Remaining limits

- The marker guards cover the character/book primary stores and the shared chat-history save path. They do not yet provide a complete lifecycle guard for every private reply-factory mutation or every stale screen action. Those writes can at worst leave orphaned private data under the deleted ID; they must not be treated as cleanup or data erasure.
- clearAllCharacters is a debug/maintenance path and is not converted into per-ID tombstoning by this change.
- No transactional guarantee is claimed for AsyncStorage. The marker is a durable logical deletion barrier, not a multi-key database transaction.
- Physical deletion of private history/learning data remains a separate opt-in retention decision and is not implemented.

## Current decision

Do not integrate the private branch's character-deletion sequence or its complete story-coupled book-storage service. The conservative marker-based logical deletion guard is implemented; associated private records remain untouched until a separately designed retention/recovery workflow is approved.

## Verification status

- Static source review: completed for the current integration and private-review deletion paths.
- Code changes: marker service, character/book filtering, book stale-list filtering, and chat-history save guard.
- Build/tests/device checks: not run.
- GitHub Actions: not triggered.
