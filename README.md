<div align="center">
  <img src="assets/splash-icon.png" alt="Frog Logo" width="200" />
</div>

# Frog — Character Conversations & Interactive Stories

Frog is a free, open-source mobile app for character-based conversations and interactive stories. Its core is built from authored dialogue, local character memories, reviewed knowledge, and a deterministic story engine.

## Features

### Character conversations
- Character Card v2/v3 PNG import and export
- Independent conversation history for every character
- Shared reply library and private character replies
- Knowledge suggestions with review before approval
- Arabic phrase matching, context safeguards, and variable replacement
- Image and GIF attachments selected from the device

### Interactive stories
- Create a story using a starting image and a short intention
- Visible browser research through public HTTPS pages
- Local preparation and opening-scene composition
- Independent story history, preparation state, and continuity
- Edit, restart, and continue stories without mixing their memories
- Manual books and legacy character-card imports remain supported

The story engine uses locally authored structures and deterministic rules. Its variety grows through the story material and conversation content maintained in the project.

### Local media and storage
- Browse, view, share, and delete images saved on the device
- Keep existing gallery illustrations and old book-history media
- Select character avatars, book covers, and story starting images locally
- Protect shared files from deletion while another saved item references them

## Privacy and browsing
- Character conversations, saved replies, and story histories are stored locally.
- Story research uses a visible browser surface and ordinary public web pages.
- Search text is built from limited story topics rather than uploading the full conversation.
- The selected starting image stays on the device.
- Search results and extracted page text are temporary; they are not added automatically to character knowledge.

## Getting started

Requirements:
- Node.js 18 or newer
- npm
- Expo tooling compatible with the versions in `package.json`

Install dependencies:

```sh
npm install
```

Start the development server:

```sh
npx expo start
```

For the experimental Android build path from Termux, follow [TERMUX_BUILD.md](TERMUX_BUILD.md). No build or device verification is implied by these instructions.

## Project structure

```
src/
├── screens/
│   ├── ChatScreen.tsx
│   ├── BookChatScreen.tsx
│   ├── StoryPreparationScreen.tsx
│   ├── GalleryScreen.tsx
│   └── CharacterManagementScreen.tsx
├── services/
│   ├── replyFactory.ts
│   ├── characterLearning.ts
│   ├── storyEngine.ts
│   ├── storyPreparation.ts
│   ├── storyResearch.ts
│   ├── bookStorage.ts
│   └── imageStorage.ts
├── utils/
│   └── storage.ts
├── types/
└── styles/
    └── theme.ts
```

## Contributing
1. Create a focused feature branch.
2. Keep each character's memory and each story's history isolated.
3. Preserve local character-card import/export compatibility.
4. Keep new knowledge pending until it is reviewed and approved.
5. Document privacy and storage implications of browser or media changes.

## License

MIT — see [LICENSE](LICENSE).
