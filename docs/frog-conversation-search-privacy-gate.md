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
