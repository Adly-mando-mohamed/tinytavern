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

## Current decision

Do not integrate the private branch's character-deletion sequence or its complete story-coupled book-storage service. Keep the existing conservative deletion behavior for now and leave associated private records intact. Implementing a retry-safe cleanup transaction requires a separate focused code change and corresponding failure-path coverage.

## Verification status

- Static source review: completed for the current integration and private-review deletion paths.
- Code changes to deletion services: none.
- Build/tests/device checks: not run.
- GitHub Actions: not triggered.
