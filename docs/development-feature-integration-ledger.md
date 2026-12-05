# Development Branch Feature Integration Ledger

Target branch: `work/frog-private-learning-review`
Reference branch: `integration/frog-device-test`

This ledger tracks selective feature reconciliation. It is not a whole-branch merge.

## Integrated

| Feature | Files | Status | Notes |
|---|---|---|---|
| Contextual chat image search | `src/components/WebImageSearchBridge.tsx`, `src/utils/characterMediaContext.ts`, `src/screens/ChatScreen.tsx` | Integrated statically | Search requests are bounded and do not send the transcript. Remote media is transient and keyed by assistant message ID. |
| In-chat image/GIF rendering | `src/screens/ChatScreen.tsx`, `package.json`, `package-lock.json` | Integrated statically | Uses `expo-image`, autoplay, and `cachePolicy="none"`; media is not stored as message attachments. |
| Stale media request invalidation | `src/screens/ChatScreen.tsx` | Integrated statically | Generation guard invalidates pending results on character switch, new turn, clear, delete, or edit. |
| Character deletion tombstone | `src/services/entityDeletionStorage.ts`, `src/services/characterStorage.ts`, `src/utils/storage.ts` | Integrated statically | Character reads hide tombstoned IDs; stale transcript writes are blocked. Existing transcript, private learning, and avatar files are retained rather than permanently erased. |
| Book deletion protection | Existing `StorageService` and `BookStorageService` in development branch | Already present | The development branch already has a book-message deletion marker coordinated with the shared reference lock. No second book tombstone system was added. |

## Reviewed; intentionally not copied

| Feature | Reason |
|---|---|
| `WebResearchBridge.tsx` from integration | Development already has a visible WebView research flow in `StoryPreparationScreen`, plus `StoryResearchService` and local fallback. Copying a second hidden browser bridge without a distinct call site would duplicate the research path and risk changing story preparation behavior. |
| Integration branch story engine/preparation files | The relevant story engine, preparation service, research service, and preparation screen are already present in development. |
| Integration branch storage/file cleanup sweeps | Not copied because the development branch has its own reference-lock and book-deletion protections; broad cleanup could remove legacy or still-referenced user media. |

## Pending static review

- Review whether image search should have a user-visible opt-in setting and define its default without changing existing user preferences.
- Review all media-result lifecycle paths and message-pair editing/deletion behavior.
- Review character deletion recovery/restore policy before exposing any restore UI.
- Reconcile remaining branch-only changes in settings, gallery, and story screens only when a concrete missing behavior is identified.

## Safety and verification constraints

- Do not merge the entire reference branch.
- Do not modify `main`.
- Preserve existing conversations, character learning, books/stories, saved images, gallery items, and legacy media references.
- Do not run builds, tests, type checks, APK builds, or GitHub Actions until explicitly authorized.
- All statuses above describe static source integration only; no runtime verification has been performed.
