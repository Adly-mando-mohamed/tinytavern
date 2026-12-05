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

## Recorded source commits

- Image bridge and bounded media context: `82de083937c557817e12afe4580d78c7d5263b92`, `c4b78ac2f15dad8c85790265d39f32f4a6bdf1c5`
- Dependency metadata: `5ef3ab7279acece63370759cb87d954e316750ab`, `7cc6287dec4f6d6d98ac652c65c42e274a1903ea`
- Chat media integration and stale-result generation guard: `92cce00324f5399a7860dda1870dcc45cf6c3964`, `78d70afa710859ebc53a16d422811fd27cc6bbe6`, `5bde7c35a13fdafa4e58e93c864471305871aef6`
- Bridge source cleanup: `f5023bfdcfb6a6d93758acfea3d5a08bb673319c`
- Character deletion tombstone and stale-write protection: `c01038c7f5f5afdf5be596b929af2621d27d2ec7`, `6ca3a46c88adfab9fdc3f5c11943e0bb517dec20`, `7188d3761984f3e35116554adabc9b7fb7bb2778`, `a6181e041e1da3f6891ae52a75007e8889c4b28e`, `bceb6c0c8cae42c92c0dd6782626321101d6e108`
- Ledger creation: `f63e4157298ef91897bb03b9b4629c5d57278752`

