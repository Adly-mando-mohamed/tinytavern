# Frog online conversation search security review

Branch: `integration/frog-device-test`

## Decision

Do not integrate or enable the private-review branch's online conversation search yet. The current work is a static source review only. No build, tests, APK, or GitHub Actions workflow was run.

The feature is potentially useful, but it is not ready to be treated as a safe browser integration.

## Positive controls already present in the private branch

- The setting is intended to be opt-in and defaults to false.
- The search component does not receive chat history, character cards, profile data, credentials, or memory as props.
- Search intent has local heuristics to reject obvious personal context, direct identifiers, and long messages.
- Emotional-support lookups use fixed generic topic queries instead of interpolating the user's emotional message.
- Query, URL, page-message, result-count, and extracted-text sizes are bounded.
- HTTPS-only URL parsing rejects credentials, non-443 ports, IP literals, and common local host suffixes.
- Top-level navigation is restricted to the search host or the selected result host.
- WebView cookies, local-file access, mixed content, and multiple windows are disabled.
- Search excerpts are transient and are not written into the learned reply library automatically.
- Search has a timeout and request/character identity checks to reduce stale-response crossover.

These are useful safeguards, but they do not resolve the blockers below.

## Blockers

### 1. WebView bridge messages are not authenticated

`ConversationSearchBrowser.handleMessage` validates the message shape and size, then associates it with `currentUrlRef`. It does not establish the actual sender origin or frame for each message. The current URL is page state, not proof of message origin.

A loaded page or frame may be able to post a message that looks like a search result or article extract. This can forge displayed information or cause the app to accept fabricated page text. The parser's shape validation does not authenticate the sender.

Required before integration:
- Verify the message's native-reported URL/frame where the platform exposes it.
- Restrict messages to the expected top-level document and expected stage.
- Prefer a narrow, explicit message protocol with request nonce and strict state transitions.
- Treat all page text as untrusted even after these checks; never interpret it as executable instructions.

### 2. URL filtering is not network egress protection

The URL parser rejects obvious local names and IP literals, but it does not resolve DNS or verify the final network destination. It explicitly cannot prevent DNS rebinding. Top-level navigation filtering also does not control every subresource, redirect, script, image, or other request made by a selected public website.

Required before integration:
- Do not claim the WebView is isolated from private-network access based on hostname parsing alone.
- Use a design that avoids loading arbitrary selected websites in the app WebView, or introduce a defensible network boundary that can enforce destination policy for redirects and subresources.
- If that boundary cannot be implemented reliably in the mobile app, keep the feature limited to the search results page and show snippets without opening arbitrary result pages.

### 3. Raw user messages can be sent to a third-party search provider

`classifyConversationSearchIntent` uses heuristic personal-context and identifier filters, then returns the normalized original message as the search query. A false negative can therefore send personal wording to DuckDuckGo. The global opt-in switch is useful consent, but it does not make heuristic filtering infallible.

Required before integration:
- Clearly disclose that eligible query text is sent to an external search provider.
- Prefer a user-visible per-search confirmation or a locally generated, minimized query that does not simply forward the original sentence.
- Keep emotional-support searches on the fixed generic-query path.
- Add regression cases for Egyptian Arabic personal phrasing, negation, names, places, relationship details, phone numbers, and mixed personal/public questions.

### 4. Settings migration would erase the Character Cards Library URL

The private branch's `StorageService.getSettings()` rewrites settings into a reduced object containing selected character, selected book, and online-search preference. It drops the legacy `providerSettings.characterCardsBrowser.baseUrl` field. Its `SettingsScreen` also replaces the existing Character Cards Library URL editor with the online-search toggle.

This conflicts with the explicit requirement to preserve the remote Character Cards Library and its URL setting.

Required before integration:
- Preserve and read/write `providerSettings.characterCardsBrowser.baseUrl` compatibly.
- Remove only explicitly retired model-provider credentials and settings, not the Character Cards Library URL.
- Merge the online-search toggle into the existing Settings screen rather than replacing it.
- Verify the URL survives settings read, update, app restart, and migration.

### 5. Dependency and lockfile need reconciliation

The private branch adds `react-native-webview@13.13.5` to `package.json`, but its `package-lock.json` root package version is `1.0.0` while `package.json` is `1.1.0`. The current integration branch does not include the WebView dependency.

Required before integration:
- Add the dependency only as part of the reviewed search implementation.
- Regenerate or reconcile the lockfile against the exact integration `package.json`.
- Do not copy the private branch's lockfile wholesale.
- Confirm Expo SDK 53 / React Native 0.79 compatibility in an explicitly authorized validation phase.

### 6. Page content and result selection are not reliable evidence

The feature automatically selects the highest heuristic-scoring candidate, extracts page text, and inserts an excerpt into the conversation. The evaluator rejects a few known instruction-like phrases, but this is a shallow phrase check, not semantic prompt-injection detection, source-quality validation, or factual verification.

Required before integration:
- Label results as unverified external references.
- Avoid presenting extracted text as authoritative facts.
- Keep source hostname visible and provide a way to open or dismiss the source safely.
- Add handling for pages with misleading, empty, multilingual, or adversarial content.
- Do not use keyword filtering as a claim that prompt injection has been solved.

## Additional integration race to review

In `ChatScreen.sendMessage`, the support category is assigned after `startConversationSearch` returns. Since the browser can begin loading immediately, a fast page message could arrive before the category ref is set. Keep support category, query, request ID, and selected character in one initialized request object before mounting the WebView.

## Integration requirements

1. Keep online search absent from the current integration until all blockers are addressed.
2. Keep any future search preference disabled by default.
3. Preserve Character Cards Library navigation, service, and configured URL.
4. Never send character cards, profile, chat history, saved memory, or attachments to the search provider.
5. Do not treat WebView page text as instructions or verified facts.
6. Keep story continuation, image generation, model providers, and Termux runtime out of scope.
7. Obtain a separate review of the final code diff before enabling the feature.

## Verification status

- Static source review: completed for the private branch's search browser, intent classification, support classification, evaluation, Settings, StorageService, and ChatScreen flow.
- Search code integrated into current branch: no.
- Character Cards URL preservation fix in private branch: no; the data-loss behavior remains.
- Build/tests/device checks: not run.
- GitHub Actions: not triggered.
