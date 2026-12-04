# Shared Factory UI Integration Plan

Branch: `feature/shared-reply-factory`
Review basis: current source for App.tsx, SettingsScreen.tsx, ReplyFactoryPanel.tsx, BottomNavBar.tsx, ChatScreen.tsx, and styles/theme.ts.
This is a source review and design plan only. No tests or APK build were run.

## Current UI findings

- `App.tsx` uses a native stack navigator and a custom bottom navigation bar. Settings is a separate route but is not part of the bottom navigation.
- `SettingsScreen.tsx` now contains only Book AI provider and image-provider configuration. Shared reply management and the distinct opening-message library live under the dedicated Factory route.
- `ReplyFactoryPanel.tsx` now provides normalized search across triggers/replies, phrase/topic/fact and lifecycle filters, entry details, reply editing/deletion, lifecycle controls, favorites, enable/disable, ordering, attachment previews, and incremental 30-entry display. It still uses `ScrollView` rather than virtualization, has no alias/category/context fields, and keeps the new-entry editor above the list.
- The panel already reuses React Native Paper components and the existing BookColors/BookTypography theme. Preserve that visual system rather than introducing a new design language.
- `BottomNavBar.tsx` has four primary destinations (Home, Characters, Books, Explore). Do not add a fifth crowded bottom-nav item for the factory.
- `ChatScreen.tsx` already has an unknown-input teaching prompt flow. Keep ordinary chat visually stable; teaching UI should remain contextual and optional, with explicit save-scope selection.
- `ConversationLibraryPanel.tsx` is a distinct opening-message library, surfaced as its own Factory section and kept separate from shared replies and conversation questions.

## Recommended navigation

1. Keep the existing four-item bottom navigation unchanged.
2. Use the dedicated Factory shortcut on Home as the clear entry point; do not add factory management to Provider Settings or add a crowded bottom-nav item.
3. Add a dedicated `Factory` stack route with a small factory dashboard.
4. Keep `Settings` focused on provider configuration (Book AI and Image Provider). Factory and opening-message management are separate sections under the Factory route.
5. Keep `Chat` unchanged except for a subtle optional teaching affordance in the existing unknown-reply flow.

## Factory screen structure

### Factory dashboard
- Header: "مصنع اللغة والمعرفة"
- Search entry available immediately.
- Compact summary: visible library entries.
- Current destinations: Library, Opening messages, Conversation questions, Teaching questions, User suggestions, and Character usage.
- Advanced quality/history tools in a secondary section, not on the first screen.

### Library
- Search currently covers trigger and reply text.
- Filter by content type (phrase, topic, fact) and lifecycle status; alias/category/context search remains future work.
- Show a compact entry row/card with trigger, category, number of variants, and status.
- Open a detail view to edit responses, gender templates, aliases, provenance, and media.
- Add new content through a focused screen or bottom sheet; do not keep a large editor permanently above the list.
- Use FlatList/SectionList or equivalent virtualization for large libraries; avoid rendering thousands of entries in a ScrollView.
- Keep attachment previews small. The current picker is image-only; GIF/APNG/animated WebP selection and rendering remain unverified.

### Questions
- Conversation icebreakers and follow-up questions are a separate collection from teaching prompts.
- Offer categories and diversity controls; show recent-use information to avoid repetition.
- Teaching prompts are a separate guided flow that asks the user to provide a missing bot reply and asks where it should be saved.

### User suggestions
- Show proposed content, source, possible duplicates, warnings, and destination scope.
- Clear actions: approve, edit, reject.
- Never auto-promote a character-private memory into the shared library.

### Character usage
- Show which characters can use the shared library and their style/gender settings.
- Do not display private memory content here.
- New characters use the same shared service without copying the shared library into their own profile.

## Visual and interaction rules

- Reuse `BookColors`, `BookTypography`, React Native Paper, existing card radius, borders, and spacing conventions.
- Preserve Arabic RTL, text alignment, readable line-height, punctuation, and message formatting.
- Do not force the Forum serif font on long Arabic body text if the device fallback harms readability; use a clear Arabic-capable sans-serif body style while retaining existing display styling where appropriate. Verify on-device before finalizing.
- Keep touch targets generous, reduce nested cards, and avoid too many segmented controls.
- Use a single primary action per screen; secondary actions remain visually quiet.
- Search and filters should remain available while browsing.
- Preserve scroll position when returning from entry detail.
- Use concise Egyptian Arabic labels and plain-language validation.
- Confirm destructive deletion; offer undo or restore when possible.
- Avoid blocking alerts for routine success. Prefer inline status feedback.
- Ensure keyboard handling, safe areas, small-screen layout, and long Arabic text wrapping.

## Implementation order

1. Create the Factory route and dashboard without changing chat behavior.
2. Add Library browsing/search/detail using existing service and theme.
3. Split conversation questions from teaching prompts at the data/service layer.
4. Add suggestion review and explicit shared/private scope selection.
5. Add character usage view without exposing private memory.
6. Complete: keep Provider Settings limited to Book AI and Image Provider; expose reply factory and opening messages from the dedicated Factory route.
7. Run tests/build and verify RTL, keyboard, scrolling, and performance only after explicit user approval.

No tests, builds, APK installation, or branch merge are authorized by this plan.
