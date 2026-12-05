# Frog conversation search: privacy gate and settings

## Scope of this change

This stage adds only a local opt-in preference and a pure, rule-based classifier.
It does not open a browser, perform a network request, or connect the classifier
to ChatScreen. Browser implementation and chat integration remain separate work.

## User-controlled setting

- `AppSettings.onlineSearchEnabled` is an optional boolean for backward compatibility.
- Missing, malformed, or legacy values are read as `false`.
- The setting is stored with Frog-owned preferences in AsyncStorage.
- The settings screen requires the user to turn it on explicitly.
- Saving the setting does not itself start a lookup.

## Context classification

`classifyConversationSearchIntent` accepts only the current message string.
It has no dependency on character storage, chat history, profile, memory, or network.
It returns either a local-only reason or a public-information query candidate.

The classifier rejects:
- messages containing first/second-person or relationship/personal-context cues;
- messages containing email addresses, URLs, or phone-like identifiers;
- messages longer than 240 characters;
- messages without a recognized public-question or current-information cue.

This is a conservative heuristic, not a guarantee that every eligible phrase is
non-sensitive. The caller must still require the saved opt-in setting and must
not append conversation history, character names/cards, profile details, or
memory to the returned query. Results must remain temporary and untrusted.

## Deferred work

No WebView code, navigation policy, origin validation, page extraction, network
access, cancellation flow, chat reply changes, builds, tests, or workflow runs
are included in this stage.


## Stage 3: isolated browser security policy

`src/services/conversationSearchBrowser.ts` contains pure URL and page-message
policy helpers. It is intentionally not connected to `ChatScreen` or mounted
inside a WebView in this stage.

- Search URLs are built only from a bounded query and the fixed DuckDuckGo HTML
  search origin.
- URL parsing accepts HTTPS only, rejects credentials and non-standard ports,
  rejects IP-literal hosts, and blocks common local/private hostname suffixes.
- Top-level navigation is limited to the search host or the exact host of the
  explicitly selected result. A cross-host redirect is rejected.
- Search result redirects are resolved as data only; the destination is parsed
  again before it can be considered.
- Page messages have strict type, count, and size limits. Titles, snippets, URLs,
  and extracted article text are bounded and control characters are removed.
- Page content is always untrusted data. Shape validation does not prove the
  sender's origin or the truth of the content.

### Security limitations that remain

- React Native WebView documents that `onShouldStartLoadWithRequest` is not
  called for the first Android load. The caller must validate the initial URL
  before assigning `source`; this callback alone is not an initial-load guard.
- The documented `onMessage` payload exposes message data, not a trusted
  origin identity. A page can forge messages. Consumers must treat every
  message as hostile and validate it against the currently expected page/state;
  they must never treat a message as proof of origin.
- URL checks do not control DNS resolution or subresource requests. They do not
  guarantee protection against DNS rebinding or a public page loading private
  network resources. A hard guarantee against private-network access requires
  network-layer egress controls not provided by this JavaScript policy.
- No authentication, cookies, local files, app secrets, chat history, character
  data, or memory are supplied to the browser.

The browser wrapper is not mounted by story preparation or any chat screen.
No builds, tests, workflow runs, or merges were performed.


`src/components/ConversationSearchBrowser.tsx` is the isolated WebView wrapper.
It validates the initial URL before mounting, rejects popups and disallowed
top-level navigations, tracks the current allowed page, clears that page context
after a blocked navigation, and forwards only bounded parsed message shapes.
It disables cookies, DOM storage, cache, file access, universal file access,
mixed content, and automatic window opening. It receives no conversation or
character context. It is not mounted by any screen in this stage.


## Stage 4: deterministic result evaluation

`src/services/conversationSearchEvaluation.ts` evaluates at most five bounded
search candidates using simple local token overlap:

- URLs are parsed again with the HTTPS/public-looking URL policy.
- Titles and snippets are control-character-cleaned and length-limited.
- Results with no usable text, weak query overlap, or instruction-like text
  aimed at an AI assistant are rejected.
- Accepted items are only labelled `candidate`; this is a relevance heuristic,
  not a fact check, source endorsement, or proof of accuracy.
- Page excerpts are transient, bounded to 1,200 characters, and rejected if
  they contain recognized instruction-like patterns.
- The module has no storage, character, chat, memory, or ReplyFactory imports.
  It cannot approve or persist a result.

The evaluator does not execute, obey, or convert page instructions into Frog
instructions. A malicious page can still disguise instructions as ordinary
prose or present false facts; keyword filtering cannot solve semantic prompt
injection or verify truth. Any future UI must render excerpts as inert text,
show the source hostname, and require explicit user teaching/review before
content can become durable knowledge.

This stage does not wire the evaluator into the browser component, ChatScreen,
or story flow. No builds, tests, workflow runs, or merges were performed.
