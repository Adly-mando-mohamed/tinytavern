# Frog integration preservation checklist

## Snapshot (2026-12-05)

Repository: `Adly-mando-mohamed/tinytavern`

Working branch: `work/frog-private-learning-review`

Assembly branch: `integration/frog-device-test`

Comparison base SHA: `28b77896c61976a281d8efac8a3b91849f3deefe`

At this snapshot, the working branch is **274 commits ahead** and **0 commits behind** the assembly branch. GitHub reports **59 changed paths** in the comparison. This is a preservation inventory, not permission to merge.

## Mandatory merge-time safeguards

- Do not merge, rebase, cherry-pick, create a PR, or move the assembly branch until the user gives separate explicit approval.
- Re-run the comparison immediately before integration; this snapshot may become stale as either branch moves.
- Review every path below against the current assembly branch. Do not reduce the integration to only the latest emotional-support commits.
- Preserve all approved Frog work represented by the branch history, including the local-only/no-hosted-AI direction, removal of Ollama/Termux/API/model integrations, privacy-gated ordinary browser search, local approved reply workflow, independent character/story context, story systems, character temperament and media design, and existing factory/learning work.
- Check for conflicts and unintended reversions in settings, storage, navigation, character cards, reply factory, chat, book/story screens, and package metadata.
- Confirm that removed files stay removed only where the current approved product direction requires it; do not restore deleted model, image-generation, or remote-provider integrations by accident.
- Keep the phone/device build matrix and documentation changes; do not silently discard them during conflict resolution.
- Do not run builds, tests, GitHub Actions, or APK generation until separately authorized.
- After an approved integration, report the exact merge commit, paths changed, conflict resolutions, and any work intentionally excluded. Never claim runtime verification unless it was explicitly run and approved.

## Complete changed-path inventory at this snapshot

- `App.tsx` — معدل (تغييرات: +9/-15)
- `README.md` — معدل (تغييرات: +77/-326)
- `app.json` — معدل (تغييرات: +3/-6)
- `docs/frog-character-temperament-and-media-design.md` — جديد (تغييرات: +49/-0)
- `docs/frog-conversation-search-engine-design.md` — معدل (تغييرات: +338/-0)
- `docs/frog-conversation-search-privacy-gate.md` — جديد (تغييرات: +159/-0)
- `docs/frog-device-test-matrix.md` — معدل (تغييرات: +109/-24)
- `docs/frog-privacy-safe-emotional-context-lookup.md` — جديد (تغييرات: +94/-0)
- `docs/shared-factory-ui-integration-plan.md` — معدل (تغييرات: +5/-5)
- `docs/shared-language-factory-completion-roadmap.md` — معدل (تغييرات: +6/-6)
- `docs/shared-language-factory-ux-architecture.md` — معدل (تغييرات: +1/-1)
- `modules/termux-ollama/android/build.gradle` — محذوف (تغييرات: +0/-13)
- `modules/termux-ollama/android/src/main/java/com/virkill/tinytavern/termuxollama/TermuxOllamaModule.kt` — محذوف (تغييرات: +0/-150)
- `modules/termux-ollama/expo-module.config.json` — محذوف (تغييرات: +0/-10)
- `package-lock.json` — معدل (تغييرات: +15/-0)
- `package.json` — معدل (تغييرات: +1/-0)
- `plugins/with-localhost-network-security.js` — محذوف (تغييرات: +0/-48)
- `src/components/BottomNavBar.tsx` — معدل (تغييرات: +0/-9)
- `src/components/ConversationSearchBrowser.tsx` — جديد (تغييرات: +143/-0)
- `src/components/IllustrationGenerationModal.tsx` — محذوف (تغييرات: +0/-431)
- `src/components/TeachingSuggestionReviewPanel.tsx` — معدل (تغييرات: +77/-65)
- `src/components/TermuxOllamaControls.tsx` — محذوف (تغييرات: +0/-171)
- `src/screens/BookChatScreen.tsx` — معدل (تغييرات: +307/-272)
- `src/screens/BookDetailScreen.tsx` — معدل (تغييرات: +44/-10)
- `src/screens/BookEditScreen.tsx` — معدل (تغييرات: +112/-168)
- `src/screens/BookManagementScreen.tsx` — معدل (تغييرات: +41/-19)
- `src/screens/CharacterCardDetailScreen.tsx` — محذوف (تغييرات: +0/-578)
- `src/screens/CharacterCardsBrowserScreen.tsx` — محذوف (تغييرات: +0/-508)
- `src/screens/CharacterEditScreen.tsx` — معدل (تغييرات: +28/-161)
- `src/screens/ChatScreen.tsx` — معدل (تغييرات: +404/-22)
- `src/screens/FactoryScreen.tsx` — معدل (تغييرات: +2/-2)
- `src/screens/GalleryScreen.tsx` — معدل (تغييرات: +3/-68)
- `src/screens/HomeScreen.tsx` — معدل (تغييرات: +23/-54)
- `src/screens/ImageGenerationScreen.tsx` — محذوف (تغييرات: +0/-367)
- `src/screens/SettingsScreen.old.tsx` — محذوف (تغييرات: +0/-365)
- `src/screens/SettingsScreen.tsx` — معدل (تغييرات: +66/-1138)
- `src/screens/StoryPreparationScreen.tsx` — جديد (تغييرات: +443/-0)
- `src/services/bookStorage.ts` — معدل (تغييرات: +248/-24)
- `src/services/characterCard.ts` — معدل (تغييرات: +2/-0)
- `src/services/characterCardsBrowser.ts` — محذوف (تغييرات: +0/-106)
- `src/services/characterLearning.ts` — معدل (تغييرات: +5/-1)
- `src/services/characterStorage.ts` — معدل (تغييرات: +9/-0)
- `src/services/conversationSearchBrowser.ts` — جديد (تغييرات: +175/-0)
- `src/services/conversationSearchEvaluation.ts` — جديد (تغييرات: +148/-0)
- `src/services/conversationSearchIntent.ts` — جديد (تغييرات: +58/-0)
- `src/services/conversationSupportIntent.ts` — جديد (تغييرات: +123/-0)
- `src/services/imageGeneration.ts` — محذوف (تغييرات: +0/-186)
- `src/services/imageStorage.ts` — معدل (تغييرات: +10/-0)
- `src/services/localModel.ts` — محذوف (تغييرات: +0/-92)
- `src/services/ollama.ts` — محذوف (تغييرات: +0/-156)
- `src/services/openai.ts` — محذوف (تغييرات: +0/-93)
- `src/services/openrouter.ts` — محذوف (تغييرات: +0/-74)
- `src/services/replyFactory.ts` — معدل (تغييرات: +146/-12)
- `src/services/storyEngine.ts` — جديد (تغييرات: +247/-0)
- `src/services/storyPreparation.ts` — جديد (تغييرات: +125/-0)
- `src/services/storyResearch.ts` — جديد (تغييرات: +145/-0)
- `src/services/termuxOllama.ts` — محذوف (تغييرات: +0/-48)
- `src/types/index.ts` — معدل (تغييرات: +32/-122)
- `src/utils/storage.ts` — معدل (تغييرات: +132/-34)

## Latest emotional-support review commits

- Classifier: `ceafb9bb4f54c82daf8613afb4ba8812baf210ff` (negation handling and conservative mixed-category behavior)
- Chat flow: `9411dd10a79f0686f5a7f8ed3e96a537503b7886` (shared support reply formatting and source label)
- Privacy/behavior documentation: `1e2152ebf9bbb6573939202a070974d437aa26a1` (classifier and fallback limitations)

## Verification status

Code was reviewed through GitHub file reads and branch comparison only. No build, test, workflow run, APK generation, PR, or merge was performed.
