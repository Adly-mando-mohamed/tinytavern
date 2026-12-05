<div align="center">
  <img src="assets/splash-icon.png" alt="TinyTavern Logo" width="200" />
</div>

# Frog — Character Chat & Interactive Stories

Frog is a free, open-source mobile application built from the TinyTavern codebase. It combines local character conversations, reusable reply and knowledge libraries, character cards, books, and private per-story reading history.

> **Current implementation direction:** character chat and interactive stories use local, authored rules and saved content. OpenAI, OpenRouter, Ollama, and local language-model generation are disabled in the current Frog integration. Story preparation uses a visible WebView to review public HTTPS pages; it does not call a search API, send the user's full intention, upload the selected image, or use an AI model. The image is kept as a visual reference only and is not analyzed by the app.

## Screenshots

<div align="center">
  <img src="assets/screenshot/homescreen.png" alt="Home Screen" width="200" />
  <img src="assets/screenshot/chats.png" alt="Character Chat" width="200" />
  <img src="assets/screenshot/story.png" alt="Story Mode" width="200" />
  <img src="assets/screenshot/gallery.png" alt="Local Gallery" width="200" />
</div>

## Features

### Character conversations

- Character Card v2/v3 PNG import and export
- Independent conversation history per character
- Local reply and knowledge libraries
- Private character replies and shared reusable content
- Arabic variable replacement and message attachments

### Interactive stories

- Create a story with one starting image and a short intention
- Save starts story preparation automatically
- Visible WebView research against an allowlist of public HTTPS sources
- The first safe search-ranked result is reviewed automatically; alternatives remain available
- Empty results, blocked pages, navigation errors, or the 20-second lookup limit fall back to local authored material
- The opening scene is composed locally and saved before BookChat opens
- The starting image appears as a visual reference; it is not interpreted by a vision model
- Each story has its own preparation status, continuity state, and message history
- Reopening a story does not repeat the research or duplicate the opening scene
- Manual book creation and imported legacy books remain supported; legacy `first_page` behavior is preserved

The local story engine is deterministic and rule-based. It uses curated themes, authored scene structures, and bounded research hints. It is not a generative AI model, and its narrative variety depends on the locally authored content.

### Local gallery

- Browse, view, share, and delete images already saved on the device
- Existing saved illustrations remain available in the gallery and in old book histories
- Remote AI image generation and its active navigation paths have been removed
- Book covers and story starting images are selected from local device storage

### Interface and storage

- Warm amber, cream, parchment, and ink-brown book theme
- Separate visual identities for portrait book cards and horizontal character cards
- Local storage through AsyncStorage and app-owned media directories
- Story images remain separate from book covers and generated legacy illustrations

## Privacy and network behavior

- Story creation never uploads the selected starting image.
- The user's full intention is not sent as a search query. The app builds a bounded query from curated topic terms.
- Browser research is visible, limited to allowlisted HTTPS hosts, and bounded to 20 seconds.
- Extracted page text and candidate metadata are transient. The app stores the user's own intention and starting image locally, minimal preparation/continuity metadata, and the app-authored opening scene; it does not persist copied web pages.
- No OpenAI, OpenRouter, Ollama, local-model, image-generation, or search API request is part of the active story flow.
- The Character Cards Library browser remains a separate legacy feature that uses a user-configured `/api/v1/cards` endpoint. It is not used by story preparation.

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm
- Expo tooling compatible with the versions in `package.json`

### Installation

```bash
git clone https://github.com/Adly-mando-mohamed/tinytavern.git
cd tinytavern
npm install
```

Start the Expo development server:

```bash
npx expo start
```

For Android or iOS native development, use the Expo workflow appropriate to your development environment. No build or device verification is implied by these instructions.

## Configuration

### Dormant language-model settings

The Settings screen retains legacy provider fields for compatibility with existing saved settings. They are inactive in the current integration: model discovery, connection tests, generation requests, and Termux Ollama start/stop actions are disabled. Do not add API keys expecting them to power character chat or story continuation.

### Character Cards Library

The separate Character Cards Browser can use a custom library server URL configured under Settings → Libraries. This is a legacy HTTP API integration and is not used by the new story preparation flow.

## Book workflows

### Create a new story

1. Open **Books** and choose **Create Story**.
2. Select a starting image from the device.
3. Enter a short intention describing the direction or mood.
4. Save. Frog begins visible browser research and prepares an original opening scene.
5. When research is unavailable or no suitable source is found, Frog uses the local authored fallback.
6. Open the prepared story in BookChat and guide later scenes through your replies.

The short intention is a brief for the story engine, not a line to repeat as narration. The starting image is a visual reference only.

### Create or import a manual book

Manual book creation remains available separately. Existing character-card imports continue to map the character card's `first_mes` into the legacy book `first_page` field.

## Project structure

```
src/
├── screens/
│   ├── ChatScreen.tsx
│   ├── BookChatScreen.tsx
│   ├── BookEditScreen.tsx
│   ├── BookManagementScreen.tsx
│   ├── BookDetailScreen.tsx
│   ├── StoryPreparationScreen.tsx
│   ├── GalleryScreen.tsx
│   └── CharacterManagementScreen.tsx
├── services/
│   ├── storyEngine.ts
│   ├── storyPreparation.ts
│   ├── storyResearch.ts
│   ├── bookStorage.ts
│   ├── replyFactory.ts
│   └── imageStorage.ts
├── utils/
│   └── storage.ts
├── types/
└── styles/
    └── theme.ts
```

## Contributing

1. Fork the repository.
2. Create a focused feature branch.
3. Keep story history and media isolated per story.
4. Preserve legacy book import and `first_page` compatibility.
5. Do not add model, search, or image-generation APIs to story preparation.
6. Document security and privacy implications of any browser or storage change.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
