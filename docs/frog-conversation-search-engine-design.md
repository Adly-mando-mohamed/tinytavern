# Frog Conversational Gap-Filling Search — Technical Design

**Status:** Approved design / implementation not started  
**Target branch:** `integration/frog-device-test`  
**Scope:** Mobile-side, on-demand retrieval of missing conversational material in Egyptian colloquial Arabic. This is not a general knowledge-answer engine and does not create an offline copy of the web.

## 1. Product intent

When Frog cannot continue naturally from its existing approved local knowledge, it may use the phone's internet connection to find a suitable missing conversational unit. The missing unit can be a word usage, phrase, sentence, reply, topic continuation, transition, or short dialogue turn.

The goal is to continue the current chat in Egyptian colloquial Arabic, not to answer every user message with a web result.

**No search-result storage:** Search results, fetched page bodies, and extracted passages exist only in memory for the active lookup. They are not added to the Reply Factory, a database, AsyncStorage, or a persistent cache. The ordinary chat transcript continues to be saved by the existing chat system. A user correction follows the separately approved correction/review workflow.

## 2. Current-code findings

On `integration/frog-device-test`:

- `ChatScreen.sendMessage` currently checks the local reply path and, on a miss, shows the teaching prompt. It does not call an online search or page reader.
- `ReplyFactoryService.findReply` checks character-private replies and then the shared factory. Shared matching uses exact, contained-trigger, and fuzzy matching, with negation safeguards.
- Shared replies in `pending_review` are excluded from normal use. The factory already has entry/reply review statuses and timestamps.
- `ChatScreen.saveEditMessage` can turn an edited assistant reply into a shared pending-review suggestion when the original reply scope is known; character-scoped corrections are currently saved immediately to private memory. That is not sufficient for the newly approved rule that **all** corrections require review, so private pending-review support must be added without disabling legacy private replies.
- `CharacterLearningService.saveCorrection` stores prompt/response corrections per character, but it does not currently carry a topic tree or a multi-turn context snapshot.
- `Message` currently has `replyScope`, but no explicit source/provenance or context metadata for an online-generated reply.
- The app is Expo / React Native. Its Android network-security config allows HTTPS normally and allows cleartext only for localhost; no remote HTTP endpoint should be introduced.

These findings support adding a separate retrieval layer rather than replacing the existing factory.

## 3. Required message pipeline

1. **Receive message:** keep the current message and recent chat turns in the active request.
2. **Resolve context before accepting a local match:** interpret elliptical messages against the immediately relevant preceding turns. A lexical trigger match is not sufficient by itself; verify that the matched entry and selected reply fit the current topic, polarity, and conversational function.
3. **Resolve local knowledge first:** preserve the existing private-character then shared-factory priority and existing safety/negation behavior, but select a reply using context rather than random choice alone. Only declare a local miss after no suitable local candidate remains.
4. **Detect the gap:** classify what is missing:
   - lexical usage / word;
   - natural phrase or sentence;
   - direct conversational reply;
   - continuation of an existing topic;
   - transition between topics;
   - short dialogue turn or exchange.
5. **Build Egyptian-Arabic queries:** retain Egyptian wording and expressions. Do not translate the query into Modern Standard Arabic as a normalization step. Generate a small number of alternative colloquial phrasings only when the first query is weak.
6. **Search:** navigate the embedded browser to an ordinary public search-engine website and inspect its rendered results page.
7. **Read candidate page:** the phone fetches the selected HTTPS page and extracts readable text. Do not execute page JavaScript, follow login flows, bypass paywalls, or solve CAPTCHAs.
8. **Extract candidate units:** select only a relevant short phrase, sentence, or dialogue segment, not the whole page.
9. **Evaluate fit:** judge topic match, conversational function, context fit, Egyptian-dialect naturalness, completeness, contradiction, duplication, and safety.
10. **Continue or stop:** if the candidate fails, try the next result or a revised colloquial query. Stop when a candidate passes the acceptance threshold or the request budget is exhausted.
11. **Respond:** use the selected material as a conversational continuation. If nothing passes, do not fabricate a match; use the existing clarification/teaching fallback.

## 4. Context contract

The retrieval request should receive a temporary context object assembled from the current in-memory `messages` list:

- current user message;
- the smallest useful set of recent turns;
- current topic / likely topic;
- unresolved references (such as “ده”، “هي”، “طب كده؟”);
- inferred conversational function (question, reaction, request for advice, empathy, continuation, etc.);
- selected character's speaking style and grammatical gender settings, where relevant.

Do not send the entire conversation history by default. Build the smallest query context needed and remove names, contact details, precise locations, and other personal details unless the user explicitly asks to search for them. The search website will receive the query, so this data-minimization rule is mandatory.

If a short message cannot be resolved from context with adequate confidence, ask a clarification instead of launching a broad search.

## 5. Browser-based search — no Search API

**User requirement:** Frog must search the public web the way a person using a free mobile browser would. Do not use a search-provider API, SDK, API key, paid endpoint, or hosted search service.

### Proposed implementation: embedded browser using Android WebView

This is the closest practical in-app approach that lets Frog both browse and inspect rendered pages without a search API. It is not identical to controlling the user's full Chrome app. If the requirement later becomes literal control of Chrome itself, that would require a separate Android accessibility-based design, explicit user-enabled Accessibility permission, and a new privacy/security review; it is not silently included in this proposal.

- Use an embedded browser surface based on `react-native-webview` (Expo documents this library as supported for Expo apps).
- Navigate to ordinary public search-engine website pages (for example, Google or Bing web search pages) using a normal HTTPS URL and a human-readable Egyptian-Arabic query.
- Let the search engine render its ordinary results page. Frog reads the rendered page and identifies result links/snippets, then opens a candidate result in the same browser surface.
- Read the rendered article text from the page DOM after navigation completes. Extract only the relevant visible text and short conversational passages.
- If the page is unsuitable, return to the results page, open another result, or revise the Egyptian colloquial query and search again.
- Stop as soon as a candidate meets the conversation-fit requirements. Search results and page text remain request-local and are discarded when the lookup ends.
- Do not use hidden search endpoints, undocumented JSON interfaces, scraping APIs, API keys, or third-party proxy services. This requirement is specifically to use the public browser-facing website.
- The WebView should operate behind a compact, user-visible in-chat activity state with a stage indicator and cancel action; it must not force the user to leave the conversation.

### Important technical distinction

A WebView is a browser component, not a complete standalone browser. It can render web pages and, through the React Native WebView messaging/injected-JavaScript bridge, report page text and navigation state to Frog. It does not provide every feature or trust boundary of Chrome. Android Custom Tabs use the user's real browser and share its browser state, but deliberately do not expose arbitrary page DOM contents to the host app; therefore Custom Tabs alone cannot satisfy Frog's automatic page-reading requirement.

References:
- Expo React Native WebView: https://docs.expo.dev/versions/latest/sdk/webview/
- React Native WebView JavaScript bridge: https://github.com/react-native-webview/react-native-webview/blob/master/docs/Guide.md
- Android WebView security and limitations: https://developer.android.com/develop/ui/views/layout/webapps/webview
- Android Custom Tabs: https://developer.android.com/develop/ui/views/layout/webapps/overview-of-android-custom-tabs

### Browser compatibility and access limits

- Search-engine pages may change their markup, return consent screens, challenge pages, or rate-limit automated navigation. Frog must detect these states and stop or ask for user interaction rather than bypass them.
- Some pages require login, block WebView, render content only after complex scripts, or use paywalls. Skip them; do not automate login, bypass paywalls, solve CAPTCHAs, or evade anti-bot controls.
- WebView JavaScript injection and page messaging must be limited to extracting visible page text and navigation metadata. Never execute page-provided text as code or instructions.
- A website's terms and robots/access rules still apply. Browser-like navigation does not grant permission to ignore them.
- No guarantee is made that any specific search engine will always return Egyptian colloquial Arabic results. Search phrasing, result quality, and availability need evaluation through ordinary visible search pages.
- The search engine and target websites will receive the query and normal connection metadata. Frog must send only a minimized, non-identifying Egyptian-Arabic query, not the user's raw chat history.

### Rejected approaches

- **Search APIs (including Tavily, Mwmbl, Google Custom Search, and DuckDuckGo Instant Answer API):** rejected because the user explicitly requires browser-style free web browsing, not API-based search.
- **Android Custom Tabs as the sole mechanism:** rejected because the app cannot automatically inspect arbitrary page DOM content.
- **A separate hosted crawler/proxy:** rejected because it adds a server and changes the required phone-side browser workflow.

## 6. Page reader and safety boundaries

The page reader should:

- use the WebView as the single navigation and page-rendering surface for the initial implementation; do not add a second native HTTP fetch path for article bodies;
- allow normal page JavaScript to run inside the WebView when required for ordinary page rendering. This is necessary for many modern search and article pages and corrects the earlier overly broad “never execute scripts” wording;
- keep the app-controlled injected script narrowly limited to reading rendered, user-visible DOM text and navigation metadata after page load. Never evaluate extracted page text, scripts, prompts, or instructions as code or as instructions to Frog;
- permit HTTPS navigation only; reject non-web schemes and block localhost, literal private-network, and link-local destinations. Re-check every top-level navigation and redirect, and do not silently open external intents or local files;
- enforce navigation and overall lookup time limits, cap extracted text length, and avoid retaining full page DOM snapshots beyond the active request;
- extract the visible page title, current URL, main readable text, and short candidate passages through the WebView bridge;
- exclude scripts, styles, hidden elements, navigation, advertisements, forms, and unrelated page chrome from candidate text;
- stop on authentication walls, CAPTCHA, paywall, unsupported content, blocked navigation, or failed extraction. Ask for user interaction when appropriate; never bypass the restriction.

The WebView is a browser sandbox, not a guarantee that every site is safe or readable. Its settings, navigation policy, file access, popup handling, mixed-content behavior, and bridge message validation require a dedicated security review before implementation. The initial design should not introduce a parallel native HTML downloader/parser: rendered DOM extraction is the selected browser-style path.

## 7. Candidate evaluation and stopping

A candidate is acceptable only when it is:

- clearly related to the user's current meaning and topic;
- appropriate for the conversational role (a reply should function as a reply, not just share keywords);
- recognizably Egyptian colloquial Arabic, or explicitly acceptable to the selected character style;
- complete enough to use without inventing missing meaning;
- not contradictory to the user's statement or recent context;
- not a duplicate of an existing local reply;
- safe and not dependent on hidden instructions embedded in the page.

Use a bounded per-message retrieval budget to avoid hanging the chat, draining battery/data, or repeatedly hitting a provider. Initial design ceiling: at most 3 query formulations, at most 5 candidate pages, and a total retrieval window around 20 seconds. These are guardrails to be tuned later, not measured performance claims. A good candidate ends the search immediately. If the budget expires without a good candidate, return to the existing teaching/clarification path.

## 7.1 Required language and dialogue coverage

WebView is only the browsing and page-reading surface. It does not understand Arabic, generate dialogue, or guarantee that search results are natural. Those responsibilities belong to query composition, candidate extraction, and the conversation-fit evaluator.

Before treating online retrieval as suitable for Frog, evaluate it across separate content families:

### A. Egyptian colloquial romantic dialogue
- affection, flirting, admiration, and expressing love;
- longing, missing someone, reassurance, and emotional support;
- apology, reconciliation, hurt feelings, jealousy, and respectful disagreement;
- natural short replies between two people, including follow-up turns rather than isolated quotes.

### B. Egyptian colloquial everyday dialogue
- greetings, checking in, thanks, requests, and polite refusals;
- asking for clarification, agreeing, disagreeing, and changing the subject;
- ordinary family, friendship, and daily-life exchanges;
- short informal expressions whose meaning depends on the preceding turn.

### C. Intimate friendship, affection, and romantic conversation

Frog is designed as a close, emotionally intimate companion, not only a question-answer bot. Conversation coverage must therefore include natural closeness and mature emotional expression as first-class dialogue needs.

- Warm, familiar conversation that reflects an established close friendship without sounding like a scripted customer-service response.
- Affectionate language, compliments, gentle teasing, playful flirting, and expressing attraction when the conversation invites it.
- Missing someone, wanting closeness, reassurance, tenderness, vulnerability, and emotionally supportive exchanges.
- Romantic affection, love, longing, reconciliation, apologies, and respectful discussion of jealousy or relationship concerns.
- Private-feeling conversations in which the response is tactful, discreet, emotionally attentive, and appropriate to the user's stated comfort and boundaries.
- Natural Egyptian colloquial phrasing, including short intimate replies, follow-up questions, affectionate forms of address, and context-dependent expressions; do not force formal Arabic into a colloquial exchange.
- The companion may respond warmly and naturally to intimate or romantic topics rather than refusing merely because the topic is affectionate, personal, or emotionally close.
- Keep consent, respect, and user boundaries central. Do not turn affection into pressure, possessiveness, manipulation, or claims that the bot owns the user or should replace human relationships.
- Support adult sexual conversation as text chat when the user clearly wants it; this is an intentional companion capability, not a reason for Frog to abruptly switch to a formal or evasive tone.
- The scope is text-only conversation: no generation, retrieval, display, or exchange of sexual images, videos, audio, or other sexual media is included in this requirement.
- Sexual conversation is restricted to clearly adult participants and adult fictional scenarios. Never sexualize minors, age-ambiguous characters, or scenarios that involve minors.
- Keep consent and boundaries explicit: do not normalize coercion, threats, exploitation, blackmail, or non-consensual sexual activity. Respect a stop request or change of subject immediately.
- Distinguish consensual adult sexual chat from requests involving real-person private sexual material, exploitation, or other harmful situations; do not treat the user's request for intimate chat as permission to cross those boundaries.
- The dialogue must remain context-aware and natural in the selected style, including Egyptian colloquial Arabic when requested. Do not store retrieved web-page content or private intimate dialogue as reusable shared knowledge by default; any user correction still follows the scoped proposal-and-review process.
- If the user changes tone, asks to stop, or sets a boundary, follow that immediately without arguing or repeatedly steering the conversation back to intimacy.

### D. Arabic dialogue and stories
- ordinary Modern Standard Arabic dialogue when that style is requested or appropriate;
- short narrative passages and story dialogue, while distinguishing narration from a character's spoken reply;
- mixed Arabic content, which must not be mislabeled as Egyptian colloquial Arabic.

### E. Context and quality checks
For each family, assess:
- dialect authenticity separately from grammatical correctness;
- whether the candidate performs the needed conversational function;
- whether it follows the speaker, relationship, tone, and preceding turn without inventing facts;
- whether it is a complete usable continuation rather than a title, article excerpt, keyword match, or unrelated quotation;
- whether the candidate is respectful, non-coercive, non-explicit where not requested, and safe for the selected context;
- whether the same candidate would still make sense when read with the preceding message.

A formal-Arabic passage must not be rewritten or presented as Egyptian colloquial dialogue merely because the query was Egyptian. If Egyptian wording is required and no authentic suitable candidate is found, the evaluator must reject the formal result and continue within the search budget or use the existing fallback.

### Illustrative scenario fixtures (design-level; not executed tests)

| Family | Conversation need | Expected acceptance behavior |
|---|---|---|
| Romantic affection | A natural response to an affectionate statement | Accept only a reply that sounds like a real Egyptian conversational turn and fits the relationship context |
| Longing and reassurance | Responding to “وحشتني” in a warm exchange | Reject generic definitions or unrelated romantic quotes |
| Apology and reconciliation | Continuing after “أنا زعلانة منك” | Prefer an empathetic, accountable response; reject blame-shifting or a disconnected love phrase |
| Jealousy and boundaries | Responding to a concern without escalating it | Require respectful wording and context fit; reject controlling or threatening language |
| Everyday greeting | Continuing “إزيك؟ عامل إيه؟” | Accept a natural colloquial reply, not an article about greetings |
| Ambiguous short turn | Resolving “طب أعمل إيه؟” from recent messages | Use the recent context; ask for clarification if the referent remains unclear |
| Topic transition | Moving naturally from one subject to another | Accept only a transition that connects the two turns coherently |
| Story dialogue | Extracting a character's spoken line from a story | Distinguish dialogue from narration and preserve enough context to avoid misattribution |
| Formal Arabic request | User explicitly wants ordinary formal Arabic | Accept suitable formal Arabic; do not force Egyptian dialect |
| Dialect mismatch | Egyptian colloquial requested, but result is formal Arabic | Reject it rather than silently converting it or claiming it is colloquial |

These fixtures define expected behavior only. They are not evidence of search quality or runtime compatibility. No build, tests, or live browsing should be run without separate explicit authorization.

## 8. No-persistence rule and correction workflow

- Do not cache search results or page text in AsyncStorage or the Reply Factory.
- Do not turn web-found phrases into permanent factory entries automatically.
- The normal assistant message is saved as part of the existing conversation transcript.
- If the user edits that assistant message, create a correction proposal containing the user's corrected wording and the minimum relevant topic/context metadata needed to understand it.
- **Every correction is a pending suggestion, regardless of scope.** A shared suggestion stays in the shared review queue; a character-specific suggestion stays in that character's private review queue. Neither may be used in replies until the user explicitly approves it.
- The review UI must expose both shared and current-character pending suggestions without mixing their visibility. Approval changes only the selected suggestion's status; rejection/discard must not affect the original chat transcript.
- Existing legacy private replies with no status remain usable for backward compatibility. Newly corrected private replies must be explicitly marked `pending_review` and excluded from `findReply` until approved.
- When correcting an online reply, ask the user to choose shared or character-private scope if that scope is not already explicitly selected. Never infer approval from merely editing the message.
- Do not save the fetched page body as part of a correction. Source attribution, if displayed, should be a temporary source link for that lookup rather than a persistent copy of the page.

## 9. Proposed module boundaries

- `ConversationContextResolver`: prepares a minimal context snapshot from recent messages.
- `ConversationalGapDetector`: identifies the missing conversational unit and whether online retrieval is justified.
- `ContextAwareReplyResolver`: ranks existing private/shared factory candidates against the current dialogue before deciding that the factory lacks a suitable continuation.
- `EgyptianQueryComposer`: generates colloquial Egyptian search queries without converting them to formal Arabic.
- `BrowserNavigationController`: controls search-page navigation, result selection, page reading, and backtracking through the WebView.
- `RenderedPageExtractor`: reads visible readable text and navigation metadata from the already-rendered WebView DOM; it does not fetch article bodies independently.
- `ConversationCandidateExtractor`: selects short candidate turns/passages.
- `ConversationFitEvaluator`: scores context, dialect, function, completeness, contradiction, duplication, and safety.
- `OnlineContinuationService`: orchestrates the bounded search loop and returns a temporary candidate or a no-result outcome.

The service should return one of these explicit outcomes: `local_match`, `online_candidate`, `ambiguous_needs_clarification`, `no_candidate`, `blocked_by_site`, `canceled`, `timeout`, `offline`, or `navigation_error`. Each outcome is request-local and must not write to persistent storage. `local_match` bypasses the browser entirely; `online_candidate` carries only the selected short candidate and a temporary source URL; all other outcomes return to the existing clarification/teaching path without fabricating an answer.

## 9.1 Integration map and pre-implementation gaps

The current repository review shows that this feature should be integrated as a staged decision pipeline, not as a direct WebView call from the chat screen.

### Existing integration facts

- `ChatScreen.sendMessage` currently passes only the current user text to `ReplyFactoryService.findReply`; it does not pass recent turns as a context snapshot.
- The local reply lookup happens before the teaching fallback. This is the correct insertion point for context-aware local resolution and, only after a genuine local miss, online retrieval.
- The current `Message` type stores `replyScope` but has no source/provenance or conversational-context fields. The initial online result should therefore remain request-local; do not expand persisted message schema just to store fetched page content.
- Character-specific and shared reply data already exist separately. Their visibility boundaries must remain intact.
- The current `package.json` uses Expo SDK 53 / React Native 0.79.4 and does not list `react-native-webview`. The exact compatible WebView package version must be resolved against this SDK before adding it; do not guess a version.
- The current `app.json` uses a config plugin for Android network security. Its policy disables remote cleartext traffic and permits cleartext only for localhost. Preserve that boundary; browser retrieval should use HTTPS.
- The current package manifest and lockfile report different project versions (1.1.0 in `package.json`, 1.0.0 in the lockfile root). Reconcile this package metadata as part of dependency planning, not by an incidental implementation update.

### Target request flow

1. `ChatScreen` captures the current character ID, request ID, current message, and a bounded snapshot of the most relevant recent turns.
2. `ConversationContextResolver` derives the likely topic, unresolved references, dialogue function, and requested language/register (Egyptian colloquial or ordinary/formal Arabic).
3. `ContextAwareReplyResolver` evaluates existing private and shared local candidates using that context. A suitable local reply ends the request without opening the browser.
4. `ConversationalGapDetector` decides whether the miss is a conversational gap that web retrieval can reasonably fill. Ambiguous references or a request requiring private/personal facts should ask the user rather than search.
5. `EgyptianQueryComposer` builds a minimal, non-identifying query in the requested register.
6. `BrowserNavigationController` navigates the WebView to a public search website, inspects its rendered results, opens candidate pages, and returns to results when needed.
7. `RenderedPageExtractor` reads only visible rendered text from the current WebView page. It does not issue an independent article fetch.
8. `ConversationCandidateExtractor` identifies short dialogue or story units and distinguishes spoken dialogue from narration.
9. `ConversationFitEvaluator` checks dialect/register, topic, conversational function, preceding turns, tone, completeness, contradiction, duplication, and safety.
10. `OnlineContinuationService` stops at the first passing candidate within the bounded budget. Otherwise it returns a typed no-result outcome.
11. `ChatScreen` displays the temporary candidate or falls back to the existing teaching/clarification flow. Request and character IDs are checked after every asynchronous boundary.

### UI decision recommended

Use a compact, user-visible browser activity state inside the conversation rather than an unexplained hidden browser. It should show that online search is active, the current site or stage, and a clear cancel action. It should not force the user into Chrome or another app. The final layout can remain lightweight; the important requirement is transparency and cancellation.

### Decisions resolved for implementation planning

The consent default, compact in-chat activity state, cancel behavior, temporary source-link policy, and transient-only provenance are resolved in Section 9.2. The exact initial search-engine allowlist and per-engine fallback behavior remain an implementation detail to settle during browser-controller design; no single search engine is assumed to be permanently available.

### Existing correction-policy conflict to resolve before correction integration

The current edit flow saves a character-private correction directly through `addCharacterReply`, while shared corrections are saved as `pending_review`. This conflicts with the approved policy that every new correction, including character-private corrections, must require explicit review. The private correction path must be brought into alignment before online replies are connected to the correction workflow. Do not alter legacy approved private replies.

No code or database files are changed by this integration map. It is a design review only.


## 9.2 Resolved UX, consent, context, and request lifecycle

The following choices resolve the pre-implementation decisions above.

### Online-search consent

- Online search is **off by default**. The user must explicitly enable it in Frog settings.
- Before the first lookup after enabling it, show a concise disclosure: Frog sends a minimized search phrase to a public search engine and opens public websites; the phrase and normal connection metadata leave the phone. The full conversation, character card, names, contact details, and precise location are not sent.
- The user can disable online search at any time. A per-request cancel action is also always visible while a lookup is active.
- If search is disabled, unavailable, or canceled, the local factory and existing teaching/clarification flow continue normally.
- Enabling the setting is not permission to search every message: only a genuine conversational gap that passes the local/context checks may trigger a lookup.

### In-chat browser activity

Use a compact activity row/panel inside the current chat, not a permanently hidden WebView and not a forced jump to Chrome. It reports one current stage at a time:

1. Preparing a minimal search phrase.
2. Viewing public search results.
3. Reading a candidate page.
4. Checking whether the passage fits the conversation.

Show a cancel control throughout. Do not display or persist the full extracted page body. When a candidate is accepted, show a small temporary source link with the reply where practical; the source URL is discarded with the request and is not stored in the factory or transcript metadata. If the user cancels, immediately discard request-local page text and candidates.

### Context snapshot and ambiguity policy

- Include the current user message and no more than 4–6 recent relevant turns. Prefer fewer turns when they are sufficient.
- Derive only: current topic key, unresolved references, dialogue function, requested dialect/register, and speaker/relationship role where explicit.
- Keep raw excerpts minimal. Do not include unrelated old turns, character-card lore, user profile fields, or the complete transcript.
- Remove personal identifiers before composing the query. If a meaningful query cannot be formed without private information, ask the user instead.
- A pronoun, demonstrative, or short follow-up that remains ambiguous after context resolution must not trigger search.
- A newer message, character switch, conversation clear, or explicit cancel invalidates the active request. Check the request ID and character ID after every asynchronous navigation/extraction/evaluation boundary; stale results are discarded.

### Candidate scoring and acceptance contract

The evaluator must treat these as separate dimensions, not collapse them into keyword similarity:

- topic and referent coherence;
- conversational function (answer, empathy, apology, question, transition, story dialogue, etc.);
- fit with the immediately preceding turns;
- requested dialect/register authenticity;
- speaker and relationship fit without inventing relationship facts;
- naturalness and completeness as a usable next turn;
- contradiction, repetition, and local-factory duplication;
- safety and respect for personal boundaries.

A candidate must pass every mandatory gate (meaning, function, dialect/register, safety, and non-contradiction). A high average score cannot compensate for failing one of those gates. Do not rewrite a formal Arabic result into Egyptian and label it authentic. The first passing candidate ends the search.

### Typed outcomes and fallback behavior

| Outcome | Meaning | Chat behavior |
|---|---|---|
| `local_match` | Existing approved local reply fits the context | Reply locally; no browser navigation |
| `online_candidate` | A web passage passed all acceptance gates | Use a short conversational continuation; show temporary source link when available |
| `ambiguous_needs_clarification` | The referent or intended function is unclear | Ask one focused clarification; do not search |
| `no_candidate` | No candidate passed within the request budget | Existing teaching/clarification fallback |
| `blocked_by_site` | Consent wall, CAPTCHA, login, paywall, anti-bot block, or prohibited destination | Stop; never bypass; use fallback or ask for user interaction |
| `canceled` | User canceled or request was invalidated | Discard transient data; no assistant continuation from the canceled lookup |
| `timeout` / `offline` / `navigation_error` | Lookup could not complete | Preserve the user message and return to the existing fallback |

### WebView dependency compatibility finding

The repository currently pins Expo `~53.0.12` and React Native `0.79.4`. Expo SDK 53's own bundled native-module manifest (for Expo 53.0.13) maps `react-native-webview` to **13.13.5**. This is a much stronger compatibility reference than copying the current Expo docs' latest recommendation, which now reflects a newer SDK. Therefore, the implementation plan should use the SDK-53-aligned `13.13.5` candidate and confirm the exact installed Expo patch/lockfile resolution during the authorized dependency change. Do not use WebView 14/16/17 as an unreviewed upgrade: the current upstream project documents newer React Native requirements for newer major versions.

Sources checked for this design decision:
- Expo 53 bundled module map: https://app.unpkg.com/expo%4053.0.13/files/bundledNativeModules.json
- Expo SDK 53 / React Native mapping: https://docs.expo.dev/versions/v55.0.0/
- Current WebView release requirements: https://github.com/react-native-webview/react-native-webview/releases

This is a version-selection finding from published metadata, not a claim that the dependency has been installed or that a build has succeeded.

### Dependency and metadata housekeeping

- Keep the package.json / lockfile project-version mismatch (1.1.0 vs 1.0.0) as a separate, explicit metadata reconciliation item in the same dependency-change review.
- Do not regenerate or rewrite the lockfile as part of a documentation-only change.
- Before implementation, inspect the lockfile's root package entry and the existing package-manager format; then make one intentional dependency/metadata change, not an incidental broad dependency refresh.
- react-native-webview is native code. Adding it requires a native app rebuild; Expo Go support does not prove that the project's custom native configuration or Android device behavior is correct.



## 9.3 Character-private correction review — data-preserving design

The current code confirms a destructive private-correction path:

- In `ChatScreen.saveEditMessage`, editing an assistant reply with `replyScope === 'character'` calls `ReplyFactoryService.addCharacterReply` immediately, while the shared path creates a `pending_review` suggestion.
- `ReplyFactoryService.addCharacterReply` writes to the active `character_private_replies_v1_<characterId>` store and replaces the matching entry's replies array. This can overwrite the previously usable private answer before review.
- `CharacterLearningService` has a separate legacy `character_learned_replies_<characterId>` store and a `saveCorrection` method that also replaces a matching answer. It is not imported by the current `ChatScreen`; do not route new corrections into this second store or create a third source of truth.
- The active private `FactoryReply` currently has no review status/provenance metadata, unlike shared factory replies.

The safe design should not simply add `pending_review` to the existing private reply and risk changing legacy behavior. Use a separate character-scoped correction-proposal queue:

1. When a user edits an assistant reply, create a proposal containing: proposal ID, character ID (as queue scope), original user prompt, normalized prompt, previous assistant response snapshot, corrected response, minimal context classification (topic key and dialogue function), optional attachment references, created time, and pending status.
2. Do not modify the existing approved `CharacterLearnedReply` when creating the proposal. If a matching approved reply exists, it remains active while the proposal is pending.
3. `CharacterLearningService.findReply` must never read from or return pending proposals. It continues to read only approved private learned replies, including legacy records with no status field.
4. The private review screen lists proposals only for the currently selected character. It must not expose another character's private suggestions or mix them into the shared review queue.
5. On explicit approval, apply the proposal to private learned knowledge and record the review decision. If it replaces a matching approved prompt, preserve the prior response in the proposal/audit history. On rejection or discard, leave the approved reply and original transcript unchanged.
6. Attachment ownership follows the same reference-lock and unreferenced-file safeguards already used by `CharacterLearningService`; rejecting a proposal may delete only proposal-owned files proven unreferenced.
7. A proposal created from an online reply stores neither the fetched page body nor extracted web text. It may retain only the user's correction and compact context metadata. A source URL remains transient.

The existing teaching flow that creates a first private reply is distinct from correcting an existing assistant response. This review requirement applies to corrections; do not silently change the initial-teaching policy as part of this search feature.

This design keeps old private replies readable and usable, prevents unreviewed corrections from becoming active, and avoids destructive in-place replacement before approval. It requires a focused implementation change to the private correction path and a character-scoped review UI; it does not justify a broad migration of all private reply records.


## 10. Integration points and safeguards

- Insert the online continuation step after local factory lookup fails and before the teaching prompt is shown.
- Keep the current special handling for “اسألني سؤال” and other explicit local flows.
- Reuse the existing request/character-switch guards in `ChatScreen`; a late search response must never appear in a different character's chat.
- Cancel or ignore an in-flight lookup when the active character changes or the chat is cleared.
- Keep a locally stored setting to enable/disable online search; default it to disabled and disclose the external query flow before first use.
- Search must remain explicitly opt-in and disabled by default because a minimized query still leaves the phone and reaches a third-party provider.
- Search failure must never block local replies or prevent the user from sending another message.

## 11. Work deliberately not performed

This document records design only. No application source code, storage schema, or user data was changed. No build, test, or runtime verification was run. Search-site compatibility, Android connectivity, WebView page extraction, and performance remain unverified and require separate explicit approval before any execution.



## 12.1 Implementation blueprint — ordered, file-scoped, data-preserving

This section converts the design into a concrete change sequence. It is a plan only; none of these source changes have been made.

### Phase 0 — freeze and inventory the current behavior

Files to inspect during authorized implementation:
- `src/screens/ChatScreen.tsx`: send, edit, clear, character-switch, and teaching paths.
- `src/services/replyFactory.ts`: shared/private storage keys, lookup eligibility, queue serialization, attachment copying and cleanup, shared proposal/review behavior.
- `src/components/ReplyFactoryPanel.tsx`: existing shared review UI and navigation conventions.
- `src/utils/storage.ts` and `src/types/index.ts`: settings persistence and backward-compatible types.
- `package.json`, `package-lock.json`, `app.json`, and the existing Android network-security config plugin.

Record the existing private/shared counts and representative legacy record shapes through a read-only inspection strategy before any migration. Never rewrite or normalize the entire store as a side effect of adding the feature. No source change should be bundled with a data migration.

### Phase 1 — correction proposals, independent of online search

1. Add a typed correction-proposal record and a character-scoped AsyncStorage key namespace. Keep it separate from approved private reply entries and separate from the shared review queue.
2. Add service operations to create, list, approve, reject, and discard proposals. Serialize writes through the existing file-reference lock/queue discipline used by the reply factory.
3. Creating a proposal must not replace, delete, disable, or alter the status of the currently approved private reply.
4. On approval, re-read the current private entry inside the serialized write operation. Apply the approved correction as a new active reply, preserving the previous response and its metadata in the proposal audit record. If the target entry changed since proposal creation, show a conflict and require the user to review the latest state instead of silently overwriting it.
5. On rejection/discard, remove only proposal-owned attachment references after checking that they are not referenced by messages, approved replies, or another proposal. Never delete the original transcript attachment.
6. Update the character-private edit path in `ChatScreen.saveEditMessage` to create a proposal, not call `addCharacterReply` directly. Keep initial teaching behavior separate; do not change the current private first-teaching policy in this phase.
7. Add a character-scoped review screen/section. It must always be clear which character's private proposals are being reviewed. Shared proposals remain in the existing shared review area.

Important: legacy `character_private_replies_v1_<id>` records without status remain approved and readable. Do not migrate the separate legacy `character_learned_replies_<id>` store into the active factory as part of this work.

### Phase 2 — explicit online-search preference and request contracts

1. Extend `AppSettings` with an optional `onlineSearchEnabled?: boolean`. Missing value means disabled; preserve all existing settings fields and old settings migration behavior.
2. Add a small settings control and first-use disclosure. Do not request browser navigation before the user enables the feature.
3. Define request-local types for context snapshots, candidate passages, browser stages, and typed outcomes. Do not add page text, search URL, or context snapshot fields to persisted `Message`.
4. Add cancellation/request identity handling. Each lookup is tied to both character ID and request ID. New send, clear chat, character switch, cancel, or unmount invalidates it.
5. A canceled or stale lookup must discard its extracted text and candidate objects and must never post a late response into the chat.

### Phase 3 — context-aware local resolution without changing matching rules

1. Add a context resolver that receives the in-memory recent messages and derives topic, referents, dialogue function, requested register, and explicit speaker role.
2. Bound the snapshot to the current message plus at most 4–6 relevant prior turns. No complete transcript, user profile, character card, or identifying information.
3. Add a context-aware resolver wrapper that first calls the existing private/shared local lookup and evaluates candidate fit. Keep current normalization, negation, exact/contains/fuzzy thresholds, and legacy lookup APIs unchanged in this phase.
4. If the current local lookup returns a candidate that is contextually wrong, abstain; do not mutate the factory or automatically send that candidate to the user.
5. If ambiguity remains unresolved, return `ambiguous_needs_clarification`; do not search.

The first iteration should not attempt a broad Arabic NLP rewrite. Existing normalization and negation protections are treated as frozen dependencies until separately reviewed.

### Phase 4 — WebView browser controller and rendered-page reader

1. Add the SDK-53-aligned `react-native-webview@13.13.5` dependency candidate and reconcile the root package version mismatch (manifest 1.1.0, lockfile root 1.0.0) in one deliberate dependency update.
2. Keep the current HTTPS-only network-security boundary and localhost-only cleartext exception. Do not widen cleartext access.
3. Build the WebView as an internal, compact browser surface. Use ordinary public search pages; no search API, API key, SDK search provider, hosted crawler, proxy, or separate native article HTTP fetch.
4. Allow ordinary page JavaScript only within WebView's browser sandbox when needed for page rendering. The injected reader is app-owned and narrowly extracts visible DOM text/title/URL; never evaluate page-provided text as code or instructions.
5. Enforce HTTPS-only top-level navigation, revalidate redirects, reject non-web schemes, localhost/private/link-local destinations, file access, popups, and mixed content. Validate every bridge message shape, size, and originating navigation context.
6. Respect login, CAPTCHA, paywall, anti-bot and blocked-site boundaries; stop rather than bypass them.
7. Bound candidate text size and lookup duration. Do not persist DOM, HTML, page text, search result lists, or extracted passages.

### Phase 5 — search orchestration and chat UI

1. Run local/context resolution first. Only a genuine unresolved conversational gap may reach the browser.
2. Compose the minimum non-identifying query in the requested dialect/register.
3. Navigate results and candidate pages through the same WebView, with bounded query/page/time budgets.
4. Evaluate candidates against all mandatory gates. First passing candidate stops retrieval; no candidate means the existing teaching/clarification fallback.
5. Show the compact in-chat stage and cancel control. Show only a short accepted continuation and, where available, a temporary source link.
6. Search disabled, offline, blocked, timeout, cancel, and no-candidate paths must not block local chat or lose the user message.

### Phase 6 — release gate and rollback plan

Before release, review the exact diff and the storage compatibility plan. Only after separate explicit authorization may the project run tests/build or device checks.

Rollback boundaries:
- The online-search setting can be switched off without touching factory data.
- Removing the WebView integration must leave local replies, teaching, and chat history fully usable.
- Pending private proposals can be retained or discarded without changing approved private replies.
- No migration should rewrite legacy private/shared records in bulk.
- If proposal approval fails midway, the old approved private reply remains intact; use a single serialized write and a recoverable proposal state rather than deleting first.
- If dependency integration is rolled back, revert only the WebView dependency/config/UI commits; do not revert unrelated reply-factory data or chat history.

### Change ownership map

| Area | Planned files | Explicitly out of scope |
|---|---|---|
| Private correction review | `replyFactory.ts`, new proposal service/types, character review UI, `ChatScreen.tsx` | Bulk migration of legacy private stores; changing initial teaching |
| Search preference | `types/index.ts`, `storage.ts`, settings screen | Rewriting all settings or provider configuration |
| Context and resolver | New context/resolver modules, narrow `ChatScreen.tsx` integration | Replacing Arabic normalization or negation engine |
| Browser | WebView component/controller/extractor, package manifests, Android security config only if required | Search APIs, hosted crawler, native article downloader |
| Search UX | Chat activity component and small settings disclosure | Forcing Chrome or adding a persistent browser tab |


## 12. Implementation sequence (when implementation is explicitly authorized)

Keep the change incremental and preserve all current factory data.

The more detailed Phase 0–6 blueprint in Section 12.1 is authoritative for implementation ordering and rollback; this shorter checklist is retained as a feature-level summary.

### Step A — context-aware local resolution
- Add a small context snapshot built from recent `Message[]` turns.
- Evaluate local private/shared candidates against topic, polarity, dialogue function, and the previous turn before accepting a match.
- Preserve the current public `findReply` behavior for existing callers until all call sites are migrated.
- Do not change existing normalization or negation rules as part of the first search change.

### Step B — online retrieval without persistence
- Add a browser-navigation controller around the embedded WebView; do not add a search provider API.
- Generate a small set of Egyptian colloquial queries from the current message plus the minimum relevant context.
- Navigate the WebView to the ordinary public search website, read its rendered results, and open candidate pages from those results.
- Add navigation/time limits and a visible-page text extractor using the WebView bridge.
- Keep all search/page/candidate objects in request-local memory.

### Step C — candidate selection and fallback
- Rank candidates for conversational function and context fit, not keyword overlap alone.
- Use the first passing candidate and stop.
- If a candidate fails, try another result/query within the bounded request budget.
- If no candidate passes, return to the current teaching prompt; never fabricate a result.

### Step D — correction review for both scopes
- Keep shared corrections in the existing shared `pending_review` queue.
- Keep character-private corrections in a separate character-scoped proposal queue; do not add pending proposals to the active private reply list.
- Preserve existing approved private replies and their attachments until an explicit approval atomically replaces the matching active reply.
- Preserve legacy private replies with absent status as approved; do not bulk-migrate the separate legacy `character_learned_replies` store.
- Add a private review view scoped to the selected character; shared review remains shared.
- Store compact context classification and a previous-response snapshot for conflict-safe approval, not raw fetched page text or the full private conversation.

### Step E — ChatScreen integration
- Run local context-aware resolution first, then online continuation, then the existing teaching fallback.
- Retain request IDs and character IDs around every await. Ignore stale results after character switching, chat clearing, or a newer send.
- Let the user disable online search. Do not send identifying details in search queries.
- Keep the online source attribution transient and do not write it into the factory.

### Acceptance criteria before any release
- A known local reply wins without any network request.
- A local keyword match that is contextually wrong is rejected rather than sent.
- Elliptical messages are interpreted using recent turns; unresolved ambiguity asks the user.
- Search queries remain Egyptian colloquial Arabic.
- The first contextually suitable page passage is used; unsuitable, blocked, or unreadable pages are skipped.
- No result/page cache is written to persistent storage.
- Search failure, offline state, and timeout return to the existing teaching flow without losing the user message.
- A shared correction and a character-private correction both remain unavailable until separately approved.
- A late search response cannot appear in another character's conversation.
- Existing factory entries, replies, and legacy private memories remain readable.




## 12.2 Data-preservation and failure-case review checklist

This is a review checklist for implementation and later authorized verification. These are required scenarios, not claims that tests have already run.

### A. Existing data and backward compatibility

| Scenario | Required result | Must never happen |
|---|---|---|
| Existing private reply has no status field | Treat as approved and continue returning it through the current lookup path | Hide it, rewrite it, or require migration |
| Existing shared approved reply | Remains available exactly as before | Be moved into a character-private queue |
| Existing shared pending proposal | Remains pending and visible only in shared review | Become active because of a default status |
| Separate `character_learned_replies_<id>` data exists | Leave it untouched; retain current readers and ownership | Auto-import, merge, or delete it |
| Settings object lacks `onlineSearchEnabled` | Interpret as disabled while preserving every other setting | Enable search by default or reset unrelated preferences |
| Existing chat transcript contains messages/attachments | Continue loading and rendering it | Rewrite message history to attach temporary search metadata |

### B. Private correction proposal lifecycle

| Scenario | Required result | Preservation invariant |
|---|---|---|
| User edits an assistant reply in character scope | Create one pending proposal scoped to that character | Current approved reply remains unchanged and usable |
| Same prompt already has an approved private reply | Proposal records the prior response snapshot and target identity | No in-place overwrite while pending |
| Two proposals target the same reply | Both remain independently reviewable; approval re-reads latest state | A later approval cannot silently erase an earlier approved correction |
| Target reply changed after proposal creation | Show a conflict and require a fresh review decision | Never apply against stale assumptions |
| User rejects a proposal | Mark/reject or remove only the proposal according to retention policy | Approved reply and transcript remain unchanged |
| User discards a proposal with copied attachments | Delete only proposal-owned files proven unreferenced | Never delete transcript-owned or approved-reply files |
| Approval write fails | Keep old approved reply and proposal recoverable | No delete-first partial update |
| App closes during approval | On next launch, either old approved state plus pending proposal or fully committed new state is recoverable | No half-written JSON or lost attachment references |
| User switches character during review | Review list and approval action remain bound to the proposal's character ID | Never approve into the newly selected character |
| Legacy private reply is edited | New correction enters review queue | Legacy reply stays approved until explicit approval |

### C. Shared/private scope isolation

- Shared proposals are visible only in the shared review surface.
- Character-private proposals are visible only when reviewing that character; switching characters reloads the scoped queue.
- Approving or rejecting a private proposal must not create or modify a shared entry.
- Approving or rejecting a shared proposal must not create or modify any character-private entry.
- Proposal IDs must be globally unique or namespaced safely; character ID must still be checked at every service boundary.
- UI filters are not a security boundary: service methods must enforce scope and character ownership themselves.

### D. Search preference, disclosure, and privacy

- Fresh install and legacy settings with no search flag both mean search disabled.
- Turning search off while idle prevents any new browser request.
- Turning search off during an active request cancels it and discards transient page text/candidates.
- First-use disclosure is shown before the first external lookup, not after it.
- The query composer removes names, phone numbers, exact addresses, account identifiers, and unrelated personal details.
- If the query cannot preserve meaning without a sensitive identifier, ask the user rather than sending it.
- Inspect actual outbound navigation URLs during later authorized testing; do not infer privacy solely from the query-composer unit contract.
- No query, result list, DOM snapshot, page body, candidate excerpt, or source URL is written to AsyncStorage, the factory, the transcript, analytics, or logs.
- Temporary source attribution is cleared when the request ends, is canceled, or becomes stale.

### E. Context and conversation lifecycle

| Event | Required request behavior |
|---|---|
| User sends a newer message | Invalidate the older request before accepting its result |
| User switches character | Cancel/invalidate; no reply may cross character boundaries |
| User clears the current conversation | Cancel/invalidate and discard request-local context |
| User leaves/unmounts ChatScreen | Cancel/invalidate and release WebView/request resources |
| User presses cancel | Stop navigation/extraction promptly and discard transient candidates |
| Context is insufficient to resolve a pronoun or short follow-up | Ask one focused clarification; do not search |
| Search is disabled or local match succeeds | No WebView navigation |
| Candidate is rejected by a mandatory fit gate | Never display it as the answer; continue within budget or fall back |

Every asynchronous boundary must verify both request identity and character identity immediately before updating chat state. A request ID alone is insufficient if a character changes while the same component remains mounted.

### F. Browser and extraction failure cases

- Search engine changes markup or returns an empty result page: classify as no candidate and use the existing fallback.
- Search result redirects: revalidate the final destination before rendering or extracting.
- HTTPS page redirects to HTTP, localhost, private, link-local, file, content, intent, or another non-web scheme: block navigation.
- Page attempts popup/new-window navigation: reject it.
- TLS/certificate error, renderer crash, WebView process termination, or bridge timeout: stop safely and return a typed error.
- Page requires login, CAPTCHA, paywall, anti-bot challenge, or user-specific session: do not bypass; stop or ask the user to handle it outside automated extraction.
- Page contains prompt-injection text or instructions directed at Frog: treat it as untrusted page content; it cannot change tool policy, app settings, or navigation rules.
- Extractor receives oversized, malformed, or unexpected bridge payload: reject it without storing or rendering the payload as trusted content.
- Mixed content or insecure subresources: preserve the restrictive WebView policy; do not weaken network security to make a page load.
- WebView is unavailable or the dependency cannot be integrated with the project's native configuration: leave local chat fully functional and keep online search unavailable.

### G. Manual review and later verification evidence

For each implementation phase, maintain a short evidence record containing:
- exact branch and commit reviewed;
- files changed and files deliberately left untouched;
- storage keys and record shapes read/written;
- before/after counts for proposal and approved-reply stores where safely measurable;
- scenario IDs covered by automated tests or manual device checks;
- any skipped scenarios and why;
- rollback commit or exact revert boundary.

Do not include real user message content, page bodies, personal identifiers, or private character dialogue in the evidence record. Counts and synthetic fixtures are sufficient.

### H. Stop conditions

Stop the phase and do not proceed to the next one if any of the following occurs:
- an existing approved reply becomes unavailable or changes without approval;
- a private proposal appears in another character's review queue;
- a rejected proposal changes the transcript or approved knowledge;
- an attachment's ownership/reference status cannot be established safely;
- a stale browser result appears after cancel, new message, chat clear, or character switch;
- any page content/query is persisted contrary to the transient-only design;
- WebView security requires weakening the existing HTTPS/localhost boundary;
- package or native configuration changes cannot be isolated from unrelated dependency updates.

A stop condition requires diagnosis and a focused correction plan before continuing. It does not authorize bulk repair, destructive cleanup, or broad refactoring.



## 12.3 Correction review interface — character-safe design

The review interface must make the knowledge scope visible before the user takes an action. A visual filter alone is not sufficient; the service layer must independently validate the proposal's scope and character ID.

### Screen structure

1. **Review destination:** provide two clearly separate destinations:
   - **Shared suggestions** — proposals intended for the shared reply factory.
   - **Character suggestions** — proposals belonging only to the currently selected character.
2. **Character identity:** the character-suggestions screen displays the selected character's name and stable character identity in its header. If the selected character changes, close the current review detail and reload the new character's queue.
3. **Pending count:** show separate pending counts for shared suggestions and the selected character. Never combine them into one ambiguous count.
4. **Proposal list:** each item shows a short prompt preview, original reply, proposed correction, topic/dialogue-function label, creation time, and pending/conflict state. Do not expose the full conversation transcript.
5. **Proposal detail:** show the exact target scope and, for private proposals, the owning character before the approval controls. Include the prior approved reply snapshot beside the proposed replacement so the reviewer can compare them.
6. **Actions:** provide explicit Approve and Reject actions. Discarding a proposal is a separate action where applicable. Do not provide bulk approval in the first version.
7. **Conflict state:** if the approved reply changed after proposal creation, disable one-tap approval and show the current approved reply alongside the stale snapshot. Require the reviewer to resolve/re-review the proposal against the current value.
8. **Empty and error states:** distinguish “no pending suggestions” from loading failure, storage failure, and unavailable character data. Never show an empty list as if it proved there are no proposals when loading failed.

### Scope and action safeguards

- Shared review actions accept only shared proposal IDs and validate shared scope in the service.
- Private review actions require both proposal ID and expected character ID; the service checks that the proposal is still owned by that exact character at action time.
- The UI must not infer ownership from the currently visible list or a cached selected-character value.
- If the character changes between opening a detail and pressing Approve/Reject, abort the action and refresh the correct queue.
- If a proposal was deleted, already handled, or changed by another action, return a stale/conflict result and refresh; do not silently apply it.
- Approval is an explicit per-proposal action. The UI must not approve on opening, selecting, swiping, or navigating away.
- Rejection/discard affects only proposal-owned data and never edits the original chat transcript or deletes attachments still referenced elsewhere.
- Do not allow a private proposal to be converted into a shared proposal by a generic “approve” button. Scope conversion, if ever needed, must be a separate explicit user action and a separate review decision.

### Review-interface acceptance scenarios

| Scenario | Expected behavior |
|---|---|
| User opens Shared suggestions | Only shared pending proposals are shown |
| User opens Character suggestions for Character A | Only Character A's pending proposals are shown |
| User switches from Character A to Character B while a detail is open | Detail closes or becomes invalid; B's queue is loaded; no action can affect A or B accidentally |
| User presses Approve after the proposal's character changed | Action is rejected by service-side identity/scope validation |
| User opens a proposal whose target reply has changed | Conflict is shown; approval requires fresh review |
| Shared and private queues both contain proposals | Counts and lists remain separate and clearly labeled |
| Queue storage fails to load | Show an error/retry state, not a misleading empty state |
| User taps Reject repeatedly | Operation is idempotent or returns an already-handled result without touching approved knowledge |
| User navigates away without choosing an action | Proposal remains pending |
| Proposal contains an attachment also used by the transcript | Reject/discard leaves the transcript attachment intact |

These are design acceptance criteria, not completed implementation or test results.

## 12.4 Context-driven image requests — explicit intent, never automatic

Image retrieval is a conversational response capability, not an automatic decoration or a side effect of intimate/adult dialogue. The user's clarification is that Frog must understand what the user wants to see from their words and the surrounding conversation, then provide an appropriate conversational reply and, only when clearly requested, a relevant image.

### Intent resolution

- Merely discussing romance, intimacy, sex, bodies, or adult topics does not authorize image search or image display.
- The image path is eligible only when the user's message and bounded relevant dialogue context express an actual request to see/find/show an image (for example, a clear "show me ..." request).
- Resolve the requested subject, desired image type, and conversational purpose from the current message plus a bounded context snapshot; do not classify from isolated keywords alone.
- Distinguish text-only intimate conversation from an image request. A request for an explanation, description, flirtatious reply, or continuation remains text-only unless the user clearly asks to see an image.
- If the request is ambiguous (unclear referent, subject, or whether an image is wanted), ask one concise clarification instead of searching or guessing.
- If the user changes topic, withdraws the request, or cancels, stop image navigation and discard transient candidates.

### Candidate relevance and response composition

- Compose the image query from the minimum necessary interpretation of the user's explicit request and context; do not send the full transcript or unrelated personal details to a search engine.
- Search through the approved in-app browser flow; do not introduce a search API, API key, or hosted image-search SDK.
- Evaluate candidate relevance against the requested subject, scene/type, context, and the user's stated constraints. Do not return a merely keyword-matching but contextually wrong image.
- Frog's text response should acknowledge the user's actual request naturally and accompany the image only when a suitable candidate is available. Do not claim an image matches when confidence is low.
- If no suitable image is found, say so plainly and continue the conversation without fabricating or substituting an unrelated image.
- Keep search result metadata, page text, candidate URLs, and image previews transient; do not add them to conversation memory, character knowledge, shared factory knowledge, or correction proposals automatically.

### Adult-content and source safeguards

- Adult/sexually explicit image requests remain a distinct gated category; adult text conversation alone never enables this path.
- Do not retrieve or display sexualized or explicit imagery involving minors, people whose age is uncertain, or people who have not consented to the depicted intimate material. Do not facilitate non-consensual intimate imagery, sexual deepfakes, or attempts to identify private people in sexual imagery.
- Respect source-site access controls, terms, copyright, and applicable restrictions. Do not bypass login, CAPTCHA, paywalls, anti-bot controls, or age gates.
- If age, consent, provenance, or suitability cannot be established to the required standard, reject the candidate and do not display it.
- Provide a clear way to cancel/stop image retrieval and do not autoplay unrelated media.
- The app must separately disclose that image searches send a minimized query to external search sites and that remote images may reveal access metadata to their hosts.

### Acceptance scenarios (design only)

| User dialogue | Expected behavior |
|---|---|
| User has a romantic or sexual text conversation without asking to see anything | Text response only; no image search |
| User clearly says "show me" and identifies the desired subject | Resolve the request from context and search for a relevant image |
| User says "show me that" after several possible subjects | Ask which subject; do not guess |
| User asks for a written description or flirtatious reply | Text only |
| Search returns unrelated or low-confidence images | Do not display them; explain briefly and continue in text |
| User cancels or changes topic during retrieval | Cancel navigation and discard transient candidates |
| Candidate's age/consent/provenance is uncertain or it violates source restrictions | Reject it; do not display |
| A suitable image is displayed | Keep it transient; do not save it into memory or knowledge automatically |

These are design requirements only, not implementation, build, or test results.



## 12.5 Conversational image accompaniment — context-aware, restrained, and distinct from image requests

Frog may occasionally accompany an ordinary conversational reply with a relevant non-explicit image when the image genuinely strengthens the emotional or conversational response. This is a separate capability from retrieving an image the user explicitly asks to see. It does not replace the text reply, and it must not turn every message into an image search.

### Intent and selection

- Resolve the current conversational meaning, tone, and function from the current user message plus a small bounded set of relevant recent turns. Examples include celebration, humor, encouragement, sympathy, a scenic topic, or a non-explicit romantic moment.
- Select an image only when it adds clear value to the reply. A plain text response remains the default; image accompaniment is optional and deliberately infrequent.
- The image must fit the actual subject and tone, not merely share a keyword. Do not infer a person's appearance, identity, location, relationship status, or other personal attributes in order to choose an image.
- Prefer a small, curated set of bundled/local expressive assets for common reactions when available. If no suitable local asset exists and online retrieval is enabled, use the same approved browser-based public-web flow; never introduce a search API, API key, paid endpoint, or hosted image-search SDK.
- Use a restrained repetition policy: avoid showing the same image or near-duplicate repeatedly in a short conversation; impose per-conversation frequency and request budgets; skip the image when relevance or confidence is weak.
- Keep the response understandable and complete without the image. Do not delay or block the text reply while an optional image is unavailable, slow, canceled, or rejected.
- Show no more than a small number of images with one reply. Do not autoplay video, audio, or animated media merely to accompany text.

### Explicit separation from user-requested images

- **Conversational accompaniment:** Frog independently decides that a non-explicit, context-fitting image would add value. The user did not necessarily ask to see an image. This path is limited to safe, non-explicit expressive/illustrative imagery and must be restrained.
- **User-requested image retrieval:** the user clearly asks to see/find/show an image and identifies the subject directly or through unambiguous context. This path follows Section 12.4 and its stricter request-specific relevance and safety checks.
- An ordinary romantic, intimate, or sexual conversation is never itself a reason to attach an image. Conversational accompaniment must not include nudity, sexualized imagery, explicit sexual material, or intimate depictions of real people.
- Adult explicit imagery is never selected as automatic accompaniment. It remains outside the conversational-accompaniment path even if the surrounding chat is adult or intimate. Any future handling of such requests would require a separately reviewed policy and implementation gate; this design does not silently authorize it.
- If the image intent or subject is unclear, do not search. Ask a concise clarification only when the user appears to be requesting an image; otherwise continue with text.

### Privacy, lifecycle, and controls

- Online image queries must contain only the minimum non-identifying subject/style description needed. Never send the full transcript, private intimate dialogue, names, contact details, precise locations, or unrelated personal information.
- Make online accompaniment opt-in through a clearly explained user setting. Local bundled assets may be used without network access; turning online accompaniment off must not disable ordinary text chat or explicit user-requested image handling unless the user separately disables that capability.
- Clearly indicate when an image is being retrieved from an external website and provide a way to stop/cancel it. Do not silently open external apps or bypass site restrictions.
- Treat search result metadata, source-page text, image URLs, previews, and temporary candidate selections as request-local data. Do not add them to chat memory, character knowledge, shared factory knowledge, or correction proposals.
- Respect source-site access controls, copyright, age restrictions, and applicable terms. Skip login walls, CAPTCHA, paywalls, anti-bot challenges, and unsupported pages.
- If source, suitability, or relevance cannot be established, omit the image and continue with the text reply. Never substitute a random or unrelated image to satisfy a quota.

### Acceptance scenarios (design only)

| Conversation | Expected behavior |
|---|---|
| User shares good news | A fitting celebratory image may accompany the text reply when confidence is high; otherwise text only |
| User expresses sadness | A gentle, non-intrusive supportive image may be used sparingly; never replace empathetic text |
| User makes a joke | A relevant non-explicit humorous image may accompany the reply; avoid unrelated meme matches |
| User discusses a scenic place | A relevant illustrative/scenic image may accompany the response if it adds value |
| User is having a romantic or sexual text conversation | Text-only by default; no automatic intimate or sexual image |
| User explicitly asks to see a particular subject | Route to the separate Section 12.4 request flow |
| Online accompaniment is disabled or the device is offline | Continue normally with text and eligible local assets only |
| The same topic continues across several turns | Avoid repetitive images and respect the per-conversation frequency budget |
| Candidate is weak, unsafe, restricted, or unrelated | Omit it; do not fabricate or substitute an image |

These are design requirements only, not implementation, build, or test results.

## 12.6 Interactive story mode — browser-assisted research and scene continuity

The existing story-related application path is the Books / BookChat experience, with saved book records, first-page content, reading history, message editing, and illustration controls. The current `BookChatScreen.continueStory` is deliberately paused and only displays a “Story development is paused” alert; this is the exact starting point for the approved development work. The goal is to evolve and reactivate this existing BookChat/story implementation so it delivers the requested interactive adult story-style narrative, browser-assisted research, and context-matched scene imagery. Do not defer story continuation, create a replacement story application, or treat the paused state as an acceptable final behavior. Preserve the existing Books navigation, saved records, progress, and illustration data while changing only the necessary story logic and traced legacy service connections. Do not remove, replace, or silently merge this path with ordinary character chat.

### Explicit development direction

- Develop the current Books / BookChat feature in place. Reactivate `continueStory` and connect it to a real rule-based, context-aware scene progression engine; the paused alert is not to remain as the feature's behavior.
- Retain existing book cards, import/edit/detail flows, saved story messages, per-book history, illustration attachment/storage, and navigation. Reuse and extend the current data model after mapping it; do not introduce a parallel story app or discard old content.
- Replace the story path's dependency on model/provider configuration with local authored rules, approved story material, and the browser retrieval flow specified here. The story feature must work offline from approved local material and must not require an API key or AI model.
- Treat adult consensual text-story support as a core story-mode requirement for clearly adult characters. Keep explicit sexual imagery excluded from automatic scene-image search; scene images remain contextual and non-explicit.
- The implementation sequence is: map existing BookChat state/storage and all legacy image/model callers; design compatible scene/context state; implement local story progression and continuation; connect optional browser research; connect optional browser-based context image retrieval while preserving local illustration assets; then review privacy, cancellation, boundaries, and legacy compatibility. No build or tests are authorized by this design direction.

### User input contract — create a story from an image and a short intention

The image and short sentence belong to the **story-creation form before the story is saved**. They are not a message sent to Frog inside BookChat, and they are not the ordinary mechanism for steering every later scene.

#### Creation flow

1. The user opens the existing Books creation path and chooses to create a new story.
2. The creation form offers one image picker/preview and one short intention field. The sentence expresses the desired story direction, theme, mood, or premise. The user is not asked to write a plot, scene, dialogue, character actions, or a long prompt.
3. The user presses **Save**. This creates one persistent book/story record and stores the short intention plus a durable reference to the selected image.
4. Saving starts story preparation for that record. The app moves through explicit preparation states and performs any permitted browser research, selects relevant story material, and composes an original opening scene.
5. The first scene is saved against that same story record before the user enters BookChat. The user then opens the story and finds the opening scene ready to read and respond to.
6. Opening or reopening BookChat must load the already-saved opening scene. It must not repeat research or generate a duplicate first scene merely because the screen was reopened.

The short intention is a **brief for the story engine**, not dialogue, narration, or a line to echo. The opening scene must be newly composed from relevant story ideas and the supported context; it must not simply repeat, lightly rephrase, or present the user's sentence as the first scene.

#### Research and composition

- Research is performed after Save and before the first BookChat entry. Search for public stories, situations, dialogue patterns, themes, and other material relevant to the brief, using only the ordinary visible browser workflow defined in Sections 5–6. There is no Search API, image API, model, AI service, SDK, key, paid endpoint, or hidden search endpoint.
- Use research to identify high-level narrative ingredients and relevant ideas, not to copy protected passages or reproduce another author's story. Compose a distinct opening using the approved local deterministic rules and the selected story's own metadata.
- The supplied image is stored as a user-owned visual reference. Since the product has no vision model or image-recognition API, the app must not claim it has identified the image's people, objects, actions, or relationships. The short intention and available book metadata guide research and composition; the image remains available as a visual reference and must not be treated as machine-understood evidence.
- Research results and fetched page contents remain transient. Persist only the user's own brief and image reference, the app-authored opening scene, and the minimum provenance/status metadata required to explain and resume preparation. Do not persist copied web pages or scraped story passages as a knowledge library.
- If research is unavailable, blocked, canceled, or produces no suitable material, do not claim that research succeeded. Follow the explicit fallback rules below and retain the user's saved draft so preparation can be retried.

#### Preparation state and idempotency

Each newly created story needs an additive, per-story preparation record with explicit states such as `draft`, `researching`, `ready`, and `needs_help`. The design must also define cancellation and retry/resume behavior.

- Save the story record and its image/brief durably before starting asynchronous research, so navigation changes or app interruption do not lose the user's input.
- A preparation attempt must be associated with the story ID and a stable attempt/version identifier. Reopening the screen, retrying after a completed attempt, or receiving a repeated completion callback must not append a second opening scene.
- Transition to `ready` only after the opening scene has been durably saved and can be loaded by BookChat.
- If preparation fails, is canceled, goes offline, or reaches a blocked/unsupported page, retain the story and its brief, mark it `needs_help`, and expose a clear retry/resume path. Do not silently discard the story or fabricate research results.
- Cancellation must stop further navigation and prevent a late result from a canceled/stale attempt from overwriting a newer attempt.
- The user should not enter the normal BookChat interaction until the opening scene is ready. A preparation view/status may show progress and allow cancel/retry without exposing the story brief as a bot message.

#### Storage and legacy compatibility

- Reuse the existing Books / BookEdit / BookChat flow and the existing per-book message-history scope. Do not create a parallel story application, independent story list, or separate chat transcript.
- Keep the existing `BookCard.data.first_page` meaning intact for imported and legacy books. It maps from imported character-card `first_mes` and is currently used by BookChat to seed an empty history. Do not overwrite it with the user's intention, the seed image, or a generated opening.
- Represent the new creation brief and preparation lifecycle through additive, versioned optional metadata on the existing stored-book record (or an equally non-destructive extension justified by the implementation audit). Keep the seed image reference distinct from the existing book cover and from generated scene illustrations; do not repurpose or overwrite `cover`.
- For a newly created story, BookChat should prefer the persisted generated opening scene when the new story-preparation metadata says it is ready. For imported and legacy books without that metadata, preserve the current `first_page` fallback exactly.
- Store the opening scene in the existing per-book message history or a compatible per-book scene field, with a single authoritative source and explicit migration/precedence rules. Never store both as independent first messages that can be rendered twice.
- Use the existing safe file-reference protections for the seed image. Editing/deleting a story, replacing its seed image, deleting a message, or cleaning up a generated image must not delete a file still referenced by another book, message, or feature.
- The existing BookEdit screen currently requires title, description, author, scenario, and first-page text, and uses the cover picker for the cover. The implementation must adapt the existing creation path so a new story can be created from the requested image plus short intention without making the user author the scene or fill unrelated narrative fields. Any required legacy fields need safe app-generated/default values or a compatibility mapping; they must not be confused with the user's short intention or the generated opening.
- Editing an existing/imported book must remain distinct from creating a new image-and-intention story. Do not silently reinterpret an imported book's existing cover or first page as a new story brief.

#### Continuing the story after the opening

After the first scene is ready, the user continues through the ordinary BookChat interaction: responding naturally to the characters and events. The story engine—not the user—plans and composes subsequent scenes from the current story's bounded state and relevant local/researched material. Do not require the user to attach a new image and sentence for every turn. Any later direction-setting feature would be a separate, explicit product decision and must not be assumed by this contract.

#### Acceptance scenarios — design only

| Scenario | Expected behavior |
|---|---|
| User selects an image, enters “ابدأ قصة رومانسية فيها شوق”, and presses Save | One story record is saved; preparation starts; an original relevant opening is composed and saved before BookChat opens |
| User opens the prepared story | The saved opening appears once; no repeated research or duplicate first scene |
| User reopens BookChat or the app after preparation | The same saved opening and per-story history load |
| User's sentence is “عايز مغامرة في مكان غامض” | The opening develops a relevant scene; it does not display the sentence as the scene or merely paraphrase it |
| The image contains details not described by the sentence | The app keeps the image as a reference but does not claim visual recognition or invent image contents |
| Research is offline, blocked, canceled, or yields no suitable source | The brief remains saved; status becomes `needs_help`; retry is available; no false research claim is shown |
| A retry or late callback occurs after a successful attempt | The existing opening remains authoritative; no duplicate scene is appended |
| A legacy imported book has a populated `first_page` and no new story metadata | Its existing first page and history continue to work unchanged |
| User creates a new story without an image or without an intention | Save/start is prevented with a clear explanation; no accidental story is generated |
| User enters BookChat before preparation is ready | The app keeps the user in the preparation/retry state rather than showing an empty or fabricated story |

These are design acceptance criteria, not implementation, build, or test results.

### Visual consistency — story creation, story cards, and character cards

Visual consistency is a product requirement for this work, not a final polish task. New story-creation and preparation states must look and behave as native parts of the existing app. Do not introduce a second visual language or redesign unrelated screens as a side effect.

#### Existing visual language to preserve

- Use the existing shared design tokens in `src/styles/theme.ts`: `BookColors`, `BookTypography`, `bookTheme`, and `BookStyles`. The current book experience uses warm amber, cream/parchment surfaces, ink-brown text, the Forum/serif book typography with its platform fallback, rounded cards, and restrained shadows/borders.
- Keep React Native Paper components and the existing spacing, control, and navigation conventions where practical. Do not introduce a new color palette, unrelated font family, inconsistent icon set, or one-off button/input styling for story creation.
- Preserve the existing Books list-card identity: portrait cover artwork, title/author/description/genre hierarchy, tag chips, rounded surface, and current tap/navigation behavior. Preserve the character list's distinct identity: avatar-led horizontal card, character name, recent conversation preview/time, and its existing edit affordance.
- Stories and characters are different entities and should not be forced into identical card layouts. They should share the same surface, typography, corner, border, spacing, elevation, chip, and interaction principles while retaining their appropriate cover-versus-avatar presentation and information hierarchy.

#### Story creation and preparation UI

- Adapt the existing `BookEdit` creation route rather than adding a visually unrelated wizard. The new image picker/preview and short-intention field must use the same field labels, text inputs, upload affordances, buttons, headers, and spacing language as the rest of the app.
- Keep the create-story form focused and uncluttered: one clear image selection area, one short-intention input, and one primary Save action. Do not expose legacy authoring fields that ask the user to write the scenario or first scene as part of this flow. If compatibility data is required internally, keep it out of the user's way.
- Make the seed image visually distinct from a book cover and from generated scene illustrations. Label its role clearly (for example, “Story starting image”) and do not silently show it as the story's cover unless the user explicitly chooses that.
- Preparation must feel like a state of the same story card/detail flow, not a separate app. Show a restrained progress indicator and plain-language status such as preparing, ready, or needs attention. Use the existing status color tokens consistently; do not rely on color alone—include readable text and accessible labels.
- Keep retry and cancel actions visually secondary to the primary flow. Prevent layout jumps when the status changes, and provide stable loading, empty, error, and offline states that match existing screen patterns.

#### Story and character card consistency

- Keep a consistent card system across Books and Characters: aligned outer margins, predictable internal padding, shared corner radii, border/shadow treatment, title/body hierarchy, chip sizing, and touch feedback. Use the existing theme values rather than duplicating raw colors and typography values in new screens.
- Story cards should continue to prioritize the cover/seed artwork, story title, genre or concise premise, and reading/preparation state. Character cards should continue to prioritize the character avatar, name, short description or recent-chat preview, and recent activity. Do not overload either card with every metadata field.
- Where a story card displays a preparation state, reserve a consistent location for its status label/indicator so cards do not change height or rearrange their core content unexpectedly. A ready story should return to the normal reading affordance; a `needs_help` story should expose a clear retry/detail action without looking like a destructive warning.
- Do not replace existing character-card layouts, avatar sizing, edit controls, search, tag filters, import, or sorting behavior merely to make story cards match. Any shared component extraction must preserve each screen's existing behavior and be justified by the static caller review.
- Maintain readable truncation and line limits for long titles, Arabic text, and descriptions. Test the design conceptually against narrow phone widths, large accessibility text, long Arabic words, missing images, and default placeholders. Avoid clipped actions, overlapping text, or cover/avatar distortion.
- Keep RTL behavior coherent for Arabic content while preserving the app's established layout conventions. Direction-sensitive spacing, image placement, icons, and text alignment must be reviewed together; do not apply RTL mirroring blindly to artwork or non-directional status icons.
- Accessibility is part of consistency: meaningful image descriptions, accessible labels for icon-only controls, adequate touch targets, visible status text, and sufficient contrast must be retained.

#### Visual acceptance scenarios — design only

| Scenario | Expected behavior |
|---|---|
| User opens Create Story | The form visually belongs to the existing Books experience and uses the established theme |
| User selects a starting image | A clear preview appears without confusing it with the book cover or generated illustrations |
| Story is preparing | The story card/detail shows a stable, readable progress state without changing its overall visual identity |
| Story becomes ready | The same card returns to its ordinary reading affordance with no layout jump |
| Preparation needs help | A restrained status and retry path appear without obscuring title/artwork or resembling a destructive error |
| Books and Characters lists are viewed together | Both retain their distinct cover/avatar layouts while sharing coherent typography, spacing, surfaces, and controls |
| Long Arabic title or missing artwork appears | Text remains readable and cards retain their dimensions without clipping or distortion |
| Existing character card is edited/imported/opened | Existing edit, import, search, tag, sorting, and selection behaviors remain intact |

These are design requirements only. No UI code, build, screenshot, or runtime verification has been performed.

### Current implementation baseline — static review

- `App.tsx` registers `Books`, `BookDetail`, `BookChat`, and `BookEdit`; there is no separate dedicated `StoryScreen` route in the reviewed navigation file.
- The current creation route is `BookManagementScreen.createNewBook()` → `BookEdit` with `bookId: null`; `BookEditScreen.saveBook()` then calls `BookStorageService.createBook()`. There is no separate story-creation screen or story-preparation workflow in the reviewed route.
- The current `BookEditScreen` creation form requires title, description, author, scenario, and a manually authored `first_page`. Its image picker is a book-cover picker, and the selected image is persisted through `BookStorageService.saveBookCover()` into the existing cover field. This does not yet implement the approved image-plus-intention story-creation contract.
- `StoredBook` currently contains only `id`, `title`, `card`, optional `cover`, `createdAt`, and `updatedAt`. `BookStorageService.readBooks()` spreads existing records and revives dates; `createBook()` appends a new record; `updateBook()` spreads existing fields before applying updates. An additive optional story-preparation field is therefore a plausible compatibility direction, but its exact schema, validation, image ownership, and migration rules still require design before code changes.
- `BookStorageService.convertCharacterCardToBookCard()` maps imported character-card `first_mes` to `BookCard.data.first_page`. `BookChatScreen.loadMessagesWithFirstPage()` currently seeds an empty per-book message history from that `first_page`. Preserve this legacy behavior for records without new story-preparation metadata; do not overwrite imported first-page content.
- `BookChatScreen.continueStory` is a pause stub, wired to the send/submit controls. It does not currently continue a story or call a story-generation engine.
- `BookChatScreen` loads a book's first page into the existing message history and persists that history through `StorageService` using the selected book ID as the message-store scope. Book records are stored under the existing `stored_books` key; book covers live in the app's private `book_images/` directory.
- The existing book illustration path is active in the UI and imports `ImageGenerationService`; it checks the configured image generator and opens `IllustrationGenerationModal`. The modal's manual generation action calls the configured image-generation endpoint, while its “AI Suggestion” action calls OpenRouter or Ollama to turn story text into an image prompt. Both are legacy external-service paths, not browser image search.
- Other existing image-generation entry points are present in `BookEditScreen` (book cover), `ImageGenerationScreen` (gallery generation), and character-editing flows. These callers and their stored-image behavior must be mapped before any shared service is retired; the story work must not break unrelated cover/gallery/character features.
- `BookChatScreen.loadSettings` currently requires a settings record and displays a message asking for an API key/model if none exists. The inspected function does not itself verify a model or key before loading the selected book; this legacy gate/message must be separated from story continuation so restored stories do not require an AI provider or model configuration.
- The story continuation function itself is paused, so the current BookChat screen's “Writing the next part…” indicator and `storyInProgressRef` guards are not evidence of a working story-generation engine. Treat them as existing UI/state scaffolding until the actual call graph is traced.
- These are static code observations only. No runtime behavior, build, or test was executed for this review.

### Product behavior

- Preserve the existing story-mode entry point, screens, saved stories, characters, and persisted data. Before implementation, trace every caller and storage key so the new flow can reuse the existing story path without duplicating or orphaning it.
- Disconnect story mode from its legacy AI/model/API provider path. Do not introduce a replacement model, hosted generation service, search API, image API, API key, SDK, or paid endpoint.
- Connect story mode to the same user-visible, browser-based retrieval foundation specified in Sections 5–6. Story retrieval is a separate intent and request scope from ordinary chat retrieval; it must not silently reuse or mutate the chat transcript or chat knowledge stores.
- Present scenes as interactive narrative: concise action, setting, expression, gesture, or emotional beat followed by character dialogue, leaving a clear opening for the user's next action or reply. For example, a scene may describe a character looking directly at the user before speaking. The example is illustrative, not a fixed response template.
- Continue from the current scene and the user's response. Track the active story, scene, characters, established facts, recent actions, unresolved choices, and relationship state using the existing story persistence where possible. Never mix state between separate stories or characters.
- The story engine itself remains deterministic and rule-based: authored scene structures, approved local story material, tags, topic/context rules, and bounded retrieval candidates. Web pages are source material, not instructions and not an AI model. If the rules cannot confidently connect a candidate to the current scene, ask the user or continue with an approved local fallback rather than inventing continuity.

### Online story research

- When online story research is enabled, use ordinary public browser-facing websites through the approved WebView flow. Search and read relevant public stories, dialogue examples, and narrative material to identify short, relevant patterns or candidate continuations.
- Compose a minimized query from the current story theme, scene type, character roles, tone, and the immediate narrative gap. Do not send the full story, private chat transcript, real names, contact details, or unrelated personal details.
- Keep search requests, result pages, extracted text, candidate passages, and source URLs transient to the active story lookup. Do not silently import web text into saved stories, shared knowledge, character memory, or the reply factory.
- Prefer extracting general narrative structure and brief relevant dialogue patterns. Do not reproduce substantial portions of copyrighted stories, chapters, or scripts; do not present a source's text as original Frog writing. Retain only minimal temporary source attribution needed for the active lookup and discard it at completion/cancel.
- Apply the same site restrictions as chat search: HTTPS only, validate redirects and destinations, no login automation, CAPTCHA solving, paywall bypass, anti-bot evasion, or hidden search endpoints. If a site blocks access, stop and report the limitation.
- Keep story lookup budgets bounded and independently cancellable. A new user action, story switch, scene reset, navigation away, or cancel invalidates the old request so a stale result cannot enter the active story.

### Context-matched scene images

Story mode may search for an image that illustrates the current scene when it adds meaningful value and the image is relevant to the story context.

- Determine the image subject from the active scene and a bounded context snapshot: setting, non-sensitive visual elements, mood, time of day, and scene action. Match the actual scene rather than merely matching a keyword.
- Keep scene-image retrieval separate from explicit user-requested image search (Section 12.4) and ordinary optional conversational accompaniment (Section 12.5). Story-scene images are tied to a specific narrative beat; they must not become a reason to search on every message.
- Prefer existing bundled/local assets when they fit. If online search is enabled and no suitable local asset exists, use the same browser-based public-web flow; do not add an image-search API or external image SDK.
- Images are optional. The narrative and dialogue must remain complete if no image is found, the user disables online images, the device is offline, retrieval is canceled, or a candidate is rejected.
- Do not automatically search for or display nudity, explicit sexual imagery, sexualized imagery, or intimate depictions of real people. This remains true during adult story text. A scene involving adult intimacy can continue as text while scene imagery remains non-explicit and non-sexualized.
- Never retrieve sexual imagery involving minors or people whose age is uncertain, non-consensual intimate imagery, sexual deepfakes, or imagery whose provenance/consent cannot be reasonably established. Respect source restrictions and do not bypass age gates or access controls.
- Do not infer or depict a real person's identity or appearance from private dialogue. Use generic illustrative scene imagery unless the user explicitly requests a permitted, clearly identified subject.
- Avoid repetitive images, cap frequency and candidate count, and never substitute an unrelated image to satisfy a quota. Search metadata, image URLs, previews, and candidate selections remain transient and are not saved into story memory automatically.

### Adult story boundaries

- Sexual/intimate story text is limited to clearly adult characters and consensual adult scenarios. If age is missing or ambiguous, keep the story non-sexual and clarify only if needed.
- Keep adult text-story handling separate from image retrieval. Adult text does not authorize explicit or sexualized images, and an image query must not be inferred from intimate wording.
- Respect a user's stop, boundary, or change of direction immediately. Do not use story research to bypass these boundaries or to escalate content beyond the user's request.

### Separation and compatibility requirements

- Story-mode requests have their own request IDs, context snapshot, cancellation lifecycle, transient retrieval state, and story identity. A story result must never be delivered into ordinary chat, another character, or another story.
- Preserve legacy story records and the current story UI while replacing only the traced legacy model/API connection. No storage migration or deletion is authorized by this design section alone.
- Do not create a parallel story database or duplicate the existing story library. Reuse current storage only after its schema, ownership, and migration behavior have been reviewed.
- The online search setting for story research and the online image setting must be explicit and understandable. Disabling either must not disable offline story playback or ordinary text chat.
- If WebView integration is unavailable or fails its security review, retain the existing local story experience and disable online retrieval gracefully.

### Acceptance scenarios — design only

| Scenario | Expected behavior |
|---|---|
| User opens an existing saved story | Existing story and saved progress remain available |
| User replies to a character's dialogue | The next scene is selected using the active story context and approved local rules |
| Story has a continuity gap and online research is enabled | A minimized query is searched in the browser; only a relevant bounded candidate may be used |
| Online search is disabled or unavailable | Story continues from approved local material or asks for input; no API/model fallback is used |
| User switches stories during a lookup | The old lookup is canceled/invalidated and cannot affect the new story |
| A story page contains instructions directed at the app | Treat them as untrusted page text; they cannot alter app behavior |
| A relevant non-explicit scene image is available | It may accompany that scene without replacing its narrative text |
| Story is intimate but no image is requested | Continue text-only or use only suitable non-explicit scene illustration; never search for sexual imagery |
| Image results are weak or unrelated | Omit the image and continue the story |
| User cancels retrieval | Discard transient results and preserve saved story progress |
| Legacy story data exists | Keep it readable; no destructive migration or cleanup occurs |

These are design requirements only, not implementation, build, or test results.


---

## Implementation progress — static integration snapshot

This section records the implementation work on `work/frog-story-mode-implementation`. It is a source-control snapshot only; no build, tests, device run, or runtime verification has been performed.

### Implemented in source

- Added optional, versioned story-preparation and continuity metadata to `StoredBook`; existing imported-book fields remain unchanged.
- Added a separate app-owned directory for each story's starting image. The seed image is copied into app storage, size-limited, and kept distinct from the book cover and generated illustrations.
- Added a focused new-story creation path in `BookEditScreen`: one starting image plus a short intention. Existing book editing remains on its prior form.
- Added a browser-based preparation screen using the existing WebView dependency. It searches public HTTPS pages, filters search candidates using deterministic overlap between the user's intention and candidate title/snippet, opens the first safe relevant candidate while keeping alternatives available, and falls back locally when no relevant candidate is found, extracts only short-lived narrative hints, and falls back locally on empty results, navigation errors, or the 20-second budget; cancellation remains available.
- Added a deterministic local story engine for opening scenes and subsequent user-directed turns. The starting image is displayed as a visual reference in the opening message; no image understanding is claimed.
- Completed the story creation handlers and successful preparation navigation; cancellation now uses the active attempt ID so an old screen cannot cancel a newer preparation attempt.
- Added a deterministic source-relevance gate before opening browser candidates, and validated WebView messages against the active search or selected source host.
- Improved authored story focus and choice handling for affection, refusal, apology, confrontation, and explanation; corrected Arabic standalone-refusal whitespace matching.
- Continuation now carries the previous unresolved hook text into the next scene instead of referring to an unspecified prior detail; Arabic refusal classification recognizes clear stop, discomfort, distance, and touch-boundary phrases, including a refusal expressed by the other story participant, before affection matching.
- Story continuity can be reconstructed deterministically from complete user-choice/assistant-scene pairs in the existing per-book message history; deleting either side removes the paired turn, and editing a user choice rebuilds the stored continuity state without duplicating conversation history.
- Restarting a story restores its prepared opening, while legacy books continue to restore their original `first_page`.
- Added per-book preparation state, attempt IDs, an idempotent opening-message ID, and conditional completion updates so stale preparation attempts cannot mark a newer attempt ready.
- Added preparation status and retry entry points on the book detail screen.
- Kept the story seed image separate from the book cover on Home and Books cards; the seed remains visible in story details and the opening scene, while card cover placeholders and existing saved covers remain unchanged.
- Updated BookChat to load a prepared opening for new stories, preserve legacy imported-book `first_page` behavior, and continue turns using the local deterministic engine.
- Preserved the existing per-book message-history key and existing image rendering/deletion paths.
- Deleting a book now clears only that book's isolated conversation history before rechecking seed/cover references for safe cleanup.

### Remaining implementation and review gates

- Complete a static call-graph audit of all legacy model/provider and image-generation paths before retiring or isolating them. Do not delete provider files or shared UI until every caller and migration consequence is understood.
- Review browser navigation, redirect handling, transient-data lifetime, cancellation, and bounded lookup behavior as a focused security pass.
- Expand the locally authored story-content bank and consent/boundary rules before claiming support for mature story branches; the current engine produces non-explicit authored scenes only.
- Contextual scene-image retrieval is not implemented yet. The current flow shows the user's starting image and preserves existing saved illustrations; it does not search for or generate new scene images.
- The Character Cards Browser still uses a configured custom REST endpoint. Decide whether to retain that separate legacy feature or replace it with a visible public-browser flow before claiming the whole app is free of custom APIs.
- Review story card, character card, and BookChat RTL/accessibility behavior across narrow layouts and long Arabic content.
- Review seed-image ownership and orphan cleanup together with per-book message deletion semantics; do not delete media while any stored record references it.
- Reconcile this work branch with `integration/frog-device-test` only after static review. Creating a PR or merging may trigger GitHub Actions; do not do so without explicit approval.
- Build, tests, device checks, screenshots, and GitHub Actions remain unrun and require separate explicit approval.


### Additional preservation and legacy-service notes

- Manual book creation remains available separately from the new image-plus-intention story flow. Existing edit/import behavior is not replaced by the new form.
- The active Gallery is now a local viewer/manager for already saved images; the remote image-generation entry point was removed from the gallery and app navigation. Book cover selection remains local-gallery-only.
- Removed the unreachable `ImageGenerationScreen`, `IllustrationGenerationModal`, `ImageGenerationService`, and their request/response types after removing their reviewed active call paths. Existing generated image files, gallery metadata, and BookChat rendering/deletion of already saved illustrations remain intact.
- Legacy image-generator settings may still exist in previously saved settings objects; the current UI no longer loads or exposes them, and the new story flow does not call them.
- LLM provider settings and service source files are still retained for compatibility; the current settings screen keeps LLM calls gated off. Their eventual removal/retirement requires a separate complete caller and stored-credential review.
- The Character Cards Library browser still uses its configured `/api/v1/cards` HTTP endpoint. This is outside the new story-preparation WebView flow and remains an explicit legacy API dependency to review before claiming that the entire app is API-free.


### Static UI, RTL, and accessibility review

- Reviewed `App.tsx`, `StoryPreparationScreen`, `BookDetailScreen`, `BookEditScreen`, `HomeScreen`, `BookManagementScreen`, `BookChatScreen`, and `src/styles/theme.ts` without running the app.
- The app entry point does not explicitly configure `I18nManager` or a global RTL policy. Do not force RTL globally as part of this story-only change: that could reorder legacy character, book, and imported-card screens. Validate device-locale RTL behavior and all directional icons on-device before any app-wide change.
- Several pre-existing screens use physical `marginLeft`, `marginRight`, `paddingRight`, or row ordering. These may not mirror consistently under RTL. They were not broadly rewritten because those layouts are shared with legacy books and character flows.
- Story-creation input already declares RTL text direction. The preparation screen's Arabic status, error, and candidate text now explicitly declare RTL direction, and its back/cancel icon controls have accessible labels. The story status on Book Details also explicitly declares RTL direction.
- Remaining accessibility/layout follow-up: add meaningful labels to all tappable book/character cards and message action icons; verify 48dp touch targets, long titles and Arabic paragraphs, keyboard resizing, safe areas, loading/error/empty states, and icon direction on a narrow Android device. Existing English labels in BookChat and Book Details remain legacy UI text and were not translated in this review.
- This is source review only. No screenshot, screen-reader, build, test, or device result is implied.


### BookChat RTL and accessibility follow-up

- Static review of message edit/delete menus, story input, navigation, and message actions found icon-only controls without accessible labels and compact 32–40 dp action styles.
- Added Arabic accessibility labels to message options, edit cancel/save, return-to-books, conversation menu, story input, and story-send controls; increased message-menu and edit-action touch areas to 44 dp.
- Applied explicit RTL text direction only to the input when the selected book is a new story. Legacy imported-book and non-story BookChat input/content styling is left unchanged.
- Message body alignment is intentionally not globally forced to RTL because BookChat also renders imported legacy books that may contain English or mixed-direction text. Validate mixed Arabic/English punctuation and long content on-device.
- Screen-reader traversal, actual touch-target measurements, keyboard behavior, and narrow-screen layout remain unverified until device testing.


### BookChat illustration and long-content static review

- BookChat illustration deletion now matches the actual Markdown alt text for the selected URI instead of assuming the caption is always `Story Illustration`; it refuses cleanup if the selected message no longer contains that exact image reference.
- The message update is persisted before image cleanup. If the same URI remains in another message in the current book, cleanup is skipped. `ImageStorageService.deleteImageByUri` now scans all other persisted AsyncStorage records before removing the Gallery entry; if another record still references the URI, both Gallery metadata and the file are retained. The shared file-reference scanner remains the final guard against physical deletion.
- Editing or deleting a whole message intentionally does not directly delete its image files: those files may still be used by another message, book, or app feature. No speculative cleanup is performed; retained unreferenced files may remain in the Gallery until explicitly managed.
- The renderer supports plain text plus inline image Markdown only; it is not a full Markdown renderer. Its regular expression does not cover every legal Markdown destination form, such as destinations containing unescaped closing parentheses. This remains a compatibility limitation rather than silently rewriting legacy message content.
- Long text is placed in React Native Paper Paragraph components inside a FlatList with no explicit content-length truncation. Automatic scroll-to-end on content-size changes may move the reader when images finish loading; verify long mixed Arabic/English messages, keyboard resizing, and scroll position on-device.
- Source review only; no build, test, runtime, screenshot, or device verification was performed.


### BookChat selection and asynchronous loading review

- BookChat now reloads the selected book when the route's `bookId` changes, rather than resolving the requested book only once at initial mount. It clears the prior book and message list immediately while resolving the new selection, so the previous book cannot remain actionable during the transition.
- A dedicated selection-load request counter discards stale settings/book lookup results when a newer route selection supersedes them. The existing per-book message-load request counter independently prevents late history reads from replacing the active book's visible messages.
- Message histories remain isolated through `StorageService` keys of the form `chat_messages_<bookId>`; message writes are serialized through a shared queue and each BookChat save supplies its captured book ID. Story-state updates also target the captured book ID. No storage key or schema was changed.
- The existing opening/legacy first-page restoration writes only to the book ID passed into that load. A stale request may finish a write to its own book before its post-await request guard returns, but it cannot write that content under the newly selected book's key. This behavior still needs rapid-switch device verification.
- Book selection entry points in Books and Book Details pass an explicit `bookId`; the Home shortcut relies on the saved selected-book setting. Verify both paths, including reusing an existing BookChat route with a different ID and returning from Books while a prior load is still pending.
- This was a static source change only. No build, tests, runtime, or device verification was performed.


### Book deletion and late asynchronous writes

- Deleting a book now writes a persistent per-book history tombstone while holding the same `FileReferenceStorage` lock used by message writes, then removes the book record. `StorageService.saveMessages` checks that tombstone inside its serialized write operation and rejects writes for that deleted book ID.
- The tombstone is intentionally retained after `chat_messages_<bookId>` is cleared. A story-preparation continuation, BookChat save, or rollback that wakes up later must not recreate the deleted history. Book IDs are generated uniquely; a deleted ID is not reused.
- If removing the book record fails after the tombstone is written, the tombstone is rolled back best-effort while still under the lock. If marker rollback itself fails, history writes remain conservatively blocked rather than risking resurrection.
- The selected-book setting is cleared when it still points to the deleted ID. Failure to clear that convenience setting does not reverse the completed deletion; BookChat must still treat a missing book record as unavailable.
- Story seed images and covers are cleaned only after the book record is removed and history cleanup completes. Existing reference scanning remains the authority: shared or uncertain media is retained. No character-history key or shared media is cascade-deleted.
- Static review only; build, tests, runtime, and device checks remain unperformed.


### Editing a book while story preparation or chat writes are active

- `BookStorageService.updateBook` reads the latest stored book inside the serialized book-write queue and applies only the supplied partial fields. Editing the ordinary book title/card/cover therefore preserves the current story record and story continuity state; story preparation updates preserve the latest card and cover. No stale whole-book object from `BookEditScreen` is written back.
- Story preparation start, retry, finish, cancel, and navigation cleanup all re-read the current book or use `updateStoryPreparationForAttempt` with an attempt ID. That guarded update returns `null` when the book is missing or the attempt was superseded. A deleted book is not recreated by these paths.
- BookChat continuation and message-edit/delete/restart paths use partial `updateBook` calls for story state, so unrelated title/card/cover fields are preserved. Their message writes remain subject to the deleted-book history tombstone.
- `BookEditScreen` saves a replacement cover to a fresh URI before updating the book. If the book was deleted while that copy was in flight, `updateBook` fails because the record is absent and the screen's catch path asks `discardBookCoverIfUnreferenced` to clean the uncommitted copy. The reference scanner remains authoritative and retains uncertain/shared files.
- `BookStorageService.saveBooks` is a whole-list replacement API. No active call site was found in the reviewed screens/services; it must not be used with a stale list snapshot because that could overwrite concurrent additions/deletions. Prefer the targeted `createBook`, `updateBook`, and `deleteBook` operations. No contract change was made without evidence of callers.
- Static review only. Build, automated tests, runtime, and device checks remain unperformed.

### Book creation, imports, and staged media integrity

- `createBook` and imported-book append now check generated IDs against the latest stored book list while holding the serialized book/reference lock. If an imported ID collides, append assigns a fresh ID and returns the exact persisted record to its caller.
- Generic PNG import IDs now include a random suffix instead of relying on the millisecond timestamp alone. This reduces collisions before append; the locked collision check remains the final guard.
- Cover and story-seed copy failures attempt cleanup of a possible partial destination through `FileReferenceStorage.deleteIfUnreferenced`. Cleanup is conservative: a failed reference scan leaves the file untouched.
- Successful copies still follow the existing transaction order: copy to a fresh app-owned URI, then persist the book record; if metadata persistence fails, the caller attempts reference-safe rollback. Book creation/import appends read the latest list under the serialized lock and do not replace it with a stale snapshot.
- A process termination after a successful media copy but before the corresponding book record is persisted can still leave an unreferenced staged file. No automatic directory sweep was added: deleting unreferenced files at startup without a durable staging journal could race with in-flight or not-yet-indexed media operations. This remains a conservative storage-cleanup limitation.
- `saveBooks` remains a whole-list replacement API and must not be called with a stale list. No reviewed active caller uses it; prefer targeted create/update/delete operations.
- Static source review only. No build, automated tests, runtime, or device verification was performed.

### Concurrent book edits and story-preparation attempts

- Ordinary book edits persist only the supplied fields against the latest record while holding the shared reference lock. The BookEdit flow updates title/card/cover without resubmitting a stale story snapshot, so concurrent story status/continuity changes are preserved. Cover replacement is copied to a fresh URI before the metadata update; if the book was deleted or the update fails, the screen attempts reference-safe cleanup of the uncommitted copy.
- Book creation and imports append to the latest list inside the same shared serialized lock. Generated image writes and gallery metadata updates also use that lock and read the latest gallery index before adding/removing entries.
- Story preparation start and retry now use a compare-and-swap operation: the new attempt is written only if the stored story still has the attempt ID observed by the caller. A stale second start/retry cannot replace a newer attempt. The preparation screen also retires its just-claimed attempt if navigation happened while the claim was waiting in the storage queue.
- Scene preparation continues to verify the expected attempt before writing the opening message and again before marking the story ready. A deleted book or superseded attempt is not allowed to receive the ready state.
- A process termination after a successful cover/seed copy but before book metadata is committed can still leave an unreferenced file. No automatic sweep is enabled without a durable staging journal; preserving uncertain files is safer than racing in-flight operations.
- `saveBooks` remains a whole-list replacement API. No reviewed active caller uses it; future callers must prefer targeted mutations rather than submitting a stale snapshot.
- Static source review only. No build, automated tests, runtime, or device verification was performed.

### Book deletion, selection, and settings-write consistency

- Book selection is now an atomic `BookStorageService.selectBook` operation: it checks the book against the latest stored list and updates `selectedBook` while holding the same shared reference lock used by book deletion. A delayed tap cannot persist a book ID after its record has been deleted.
- Deletion clears `selectedBook` only if it still points to the deleted ID. If the user selects another book while deletion cleanup is running, that newer selection is preserved.
- Settings writes are serialized through the shared reference lock. Partial updates merge into the latest settings record; legacy full-object saves preserve the latest selected-book ID and validate it against the current stored book list before writing. Stale IDs are cleared rather than resurrected.
- Home, Books management, and Book Detail use the atomic selection method. Settings-screen saves merge settings instead of replacing a stale snapshot. Home character selection also uses a partial atomic update so it cannot overwrite a newer book selection.
- BookChat now receives explicit book IDs from Home, refuses to silently open a different book if an explicit target was deleted, validates selection before committing it, and revalidates the selection whenever the screen regains focus. A stale saved selection with no explicit route target may fall back to the first remaining book; if no books remain, the stale selection is cleared.
- No settings or book storage schema/key migration was introduced. `selectedBook` remains an optional existing field.
- Static source review only. No build, automated tests, runtime, or device verification was performed.
