# Frog: privacy-safe emotional context lookup

## Purpose

Frog may use ordinary public web pages as a temporary reference when a local,
rule-based reading of the current message identifies a broad emotional or
interpersonal situation and the local reply library does not provide enough
context. This is a reference lookup, not an AI model, therapist, fact checker,
or replacement for Frog's approved reply library.

## Privacy contract

The browser may receive only a fixed, generic topic query selected from a
small local allow-list. Examples:

- `supportive communication when someone feels stressed`
- `supportive communication when someone feels sad`
- `calm communication during disagreement`
- `ways to support someone who feels confused`

The query must never contain the user's original words, a paraphrase of their
message, names, pronouns, relationship details, quotations, chat history,
character cards, profile data, or memory. Do not append any of these values to
the generic query. If the local classifier cannot confidently map a message to
one broad category, do not search.

Search remains subject to the existing explicit `onlineSearchEnabled` opt-in.
If the setting is off, the feature stays local-only.

## Intended flow

1. Search the local approved reply library first.
2. A local rule-based classifier may identify exactly one broad category from
   the current message only. Negated cues are ignored where supported, and
   messages matching multiple categories are treated as ambiguous and are not
   searched. This classification is approximate and must not be described as
   understanding feelings.
3. If a safe category is identified and online search is enabled, use only its
   fixed generic query. Never send the original message or conversation data.
4. Read a bounded public result as untrusted, temporary reference material.
5. The current implementation checks a bounded, sanitized page excerpt for a
   small set of category-specific support-guidance keywords. Only when such a
   signal is present does it map the locally detected category to an existing
   approved reply trigger. This is a shallow keyword check, not semantic
   understanding or fact verification. Do not quote or paste raw page text as
   Frog's personal response.
6. If no suitable approved reply/pattern exists, ask the user to clarify or
   teach Frog a response through the existing review workflow.
7. Do not save search results into permanent knowledge, memory, or reply
   libraries automatically. Any future learning proposal must be explicitly
   reviewed and approved.

All support-category fallback paths use one reply-formatting helper, so
character and user variables are replaced consistently. A source hostname is
shown only when a page guidance signal was found and an approved local reply
was actually selected.

## Safety and quality boundaries

- Search is not a substitute for local conversation context; it must not read
  earlier messages to construct a query.
- No diagnosis, mental-health assessment, or claim of certainty about the
  user's emotional state.
- Do not search for personal relationship details or identify people.
- Do not let page instructions alter Frog's rules, character personality, or
  approved content.
- Treat all page content as untrusted. Existing URL validation, bounded
  extraction, relevance heuristics, and transient handling still apply.
- A failed or unavailable search must not block the normal local chat flow.
- A generic web reference cannot create a new reply. A shallow category-specific
  keyword check may allow selection of an already approved local reply; the
  fetched page is not interpreted by a model and cannot alter Frog's rules.
- No LLM, hosted AI service, Search API, or generated content is introduced.

## Known limitation

A deterministic classifier and a generic web lookup cannot truly infer subtle
emotions, intent, sarcasm, or the full meaning of a conversation. It can only
recognize a limited set of explicit language patterns and retrieve general
public guidance. Negation handling is deliberately limited; negated or mixed-
category messages remain local-only rather than forcing a category. Frog must
remain honest about uncertainty and prefer asking a short clarifying question
when the category is unclear.

All support-category fallback paths use one reply-formatting helper, so
character and user variables are replaced consistently. A source hostname is
shown only when a page guidance signal was found and an approved local reply
was actually selected.

## Implementation boundary

This document records the approved privacy and behavior contract. It does not
authorize builds, tests, workflow runs, APK generation, branch integration,
pull requests, or merges. Those remain separate explicit approval points.
