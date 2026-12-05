# Development Branch Feature Integration Ledger

Target branch: `work/frog-private-learning-review`
Reference branch: `integration/frog-device-test`

This ledger tracks selective feature reconciliation. It is not a whole-branch merge.

## Integrated

| Feature | Files | Status | Notes |
|---|---|---|---|
| Contextual chat image search | `src/components/WebImageSearchBridge.tsx`, `src/utils/characterMediaContext.ts`, `src/screens/ChatScreen.tsx` | Integrated statically; explicit opt-in required | Search is disabled by default, uses a separate setting from public-information search, sends only a bounded generic visual query, rejects non-public/local URL targets, and keeps remote media transient. |
| In-chat image/GIF rendering | `src/screens/ChatScreen.tsx`, `package.json`, `package-lock.json` | Integrated statically | Uses `expo-image`, autoplay, and `cachePolicy="none"`; media is not stored as message attachments. |
| Stale media request invalidation | `src/screens/ChatScreen.tsx` | Integrated statically | Generation guard invalidates pending results on character switch, new turn, clear, delete, or edit; permission is rechecked through a ref before starting a delayed request. Image load failures remove only the failed transient item. |
| Paired message deletion | `src/screens/ChatScreen.tsx` | Integrated statically | Deleting a user message now removes its immediately following assistant reply as one exchange and releases both messages' attachments only after the updated transcript is saved. Deleting an assistant message remains individual. |
| Character deletion tombstone and recoverable snapshot | `src/services/entityDeletionStorage.ts`, `src/services/characterStorage.ts`, `src/utils/storage.ts` | Integrated statically | Character reads hide tombstoned IDs; stale transcript writes are blocked. A serialized character snapshot is preserved before deletion and a restore service can reinstate the character without touching its chat, learning, or avatar data. No restore UI is exposed yet. |
| Book deletion protection | Existing `StorageService` and `BookStorageService` in development branch | Already present | The development branch already has a book-message deletion marker coordinated with the shared reference lock. No second book tombstone system was added. |
| Image-search consent | `src/types/index.ts`, `src/utils/storage.ts`, `src/screens/SettingsScreen.tsx`, `src/screens/ChatScreen.tsx` | Integrated statically | Added `characterMediaSearchEnabled`; missing/invalid values default to false. It is separate from `onlineSearchEnabled`. |

## Reviewed; intentionally not copied

| Feature | Reason |
|---|---|
| `WebResearchBridge.tsx` from integration | Development already has a visible WebView research flow in `StoryPreparationScreen`, plus `StoryResearchService` and local fallback. Copying a second hidden browser bridge without a distinct call site would duplicate the research path and risk changing story preparation behavior. |
| Integration branch story engine/preparation files | The relevant story engine, preparation service, research service, and preparation screen are already present in development. |
| Integration branch storage/file cleanup sweeps | Not copied because the development branch has its own reference-lock and book-deletion protections; broad cleanup could remove legacy or still-referenced user media. |

## Pending static review

- Review all media-result lifecycle paths and message-pair editing/deletion behavior.
- Reconcile remaining branch-only changes in settings, gallery, and story screens only when a concrete missing behavior is identified.

## Additional branch comparison findings
- `StoryPreparationScreen.tsx` and `storyResearch.ts` are identical between the two branches.
- Development's `BookChatScreen.tsx` has additional stale-load/selection safeguards; do not replace it with the integration version.
- Development's `BookEditScreen.tsx` includes the existing `storyMode` flow and related story setup behavior; preserve it rather than importing the older integration screen.
- Development's `GalleryScreen.tsx`, `imageStorage.ts`, and `fileReferenceStorage.ts` contain stronger reference-aware storage/deletion protections than integration. Do not downgrade them or copy integration cleanup logic.
- Integration's `SettingsScreen.tsx` is structurally different and contains unrelated configuration paths; only the approved opt-in media behavior was added to development's existing settings screen.

## Safety and verification constraints

- Do not merge the entire reference branch.
- Do not modify `main`.
- Preserve existing conversations, character learning, books/stories, saved images, gallery items, and legacy media references.
- Do not run builds, tests, type checks, APK builds, or GitHub Actions until explicitly authorized.
- Image URL parsing rejects non-public/local URL targets, but redirect-chain and final network destination enforcement remain deferred; do not claim complete SSRF/network hardening.
- All statuses above describe static source integration only; no runtime verification has been performed.

## Recorded source commits

- Image bridge and bounded media context: `82de083937c557817e12afe4580d78c7d5263b92`, `c4b78ac2f15dad8c85790265d39f32f4a6bdf1c5`
- Dependency metadata: `5ef3ab7279acece63370759cb87d954e316750ab`, `7cc6287dec4f6d6d98ac652c65c42e274a1903ea`
- Chat media integration and stale-result generation guard: `92cce00324f5399a7860dda1870dcc45cf6c3964`, `78d70afa710859ebc53a16d422811fd27cc6bbe6`, `5bde7c35a13fdafa4e58e93c864471305871aef6`
- Bridge source cleanup: `f5023bfdcfb6a6d93758acfea3d5a08bb673319c`
- Character deletion tombstone and stale-write protection: `c01038c7f5f5afdf5be596b929af2621d27d2ec7`, `6ca3a46c88adfab9fdc3f5c11943e0bb517dec20`, `7188d3761984f3e35116554adabc9b7fb7bb2778`, `a6181e041e1da3f6891ae52a75007e8889c4b28e`, `bceb6c0c8cae42c92c0dd6782626321101d6e108`
- Recoverable character snapshot and restore service: `d4db0b48f94fc3268d1dbd5de51414c944897fa6`, `a6fcc7872acce5e78fb7a7a03322ab2ebb149e6a`
- Paired user/assistant message deletion: `e2de07c18edb71a64e61eaba67db4147ad0ac00f`
- Ledger creation: `f63e4157298ef91897bb03b9b4629c5d57278752`


- Separate image-search consent and settings UI: `2477ae74d7b82f4a5161cdea49db7e1fe14509c7`, `ca3634a96af58e2b3e7a5b7535ad723e0c74bb61`, `0c7bb8947faf990c8166348b05018df822237e5e`, `5a895a386f5d6cb3458452205c4464353bf276be`
- Public image URL filtering and late-permission guard: `e7f9ce09b8f276cd18d255d1a7f9aea500b6b9fc`, `55c0c460725ba4fc2766af08e195b09abc802330`

