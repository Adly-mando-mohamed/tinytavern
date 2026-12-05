<div align="center">
  <img src="assets/splash-icon.png" alt="Frog Logo" width="200" />
</div>

# Frog — Character Chat & Creative Library

Frog is a free, open-source mobile application built from the TinyTavern codebase. It focuses on Egyptian-Arabic character conversations powered by built-in reply and knowledge libraries, character cards, local conversation history, books, and previously saved media.

## Current Frog scope

- Character chat uses built-in reply, conversation-question, teaching-question, and shared conversation-library systems.
- No OpenAI, OpenRouter, Ollama, local language-model, or other model-provider integration is included in this Frog build.
- No image-generation feature or image-generation service is included.
- Existing images saved by earlier versions remain readable in the gallery and in saved character, book, and story records. The app does not regenerate them.
- Book creation, editing, covers, saved chapters, and reading history remain available. Interactive story continuation is currently paused.
- Termux is supported only as an optional Android build environment. The app does not inspect, launch, stop, or send commands to Termux.
- The optional Character Cards Library browser can connect only to a base URL explicitly configured in Settings.

## Screenshots

<div align="center">
  <img src="assets/screenshot/homescreen.png" alt="Home Screen" width="200" />
  <img src="assets/screenshot/chats.png" alt="Character Chat" width="200" />
  <img src="assets/screenshot/story.png" alt="Book Reading" width="200" />
  <img src="assets/screenshot/gallery.png" alt="Saved Media Gallery" width="200" />
</div>

## Features

### Character conversations
- Customizable characters with Character Card v2/v3 import/export
- Built-in reply and knowledge libraries
- Per-character conversation history and private reply scope
- Variable replacement for character and user names
- Search and filter characters by name and tags

### Books and reading
- Create, edit, import, export, and manage books
- Convert character cards into book records
- Page-style reader with book covers
- Per-book saved reading history
- Previously attached illustrations remain visible; new illustration generation is not available
- Interactive story continuation is paused in this build

### Saved media
- View previously saved gallery images
- View images already attached to characters, books, and story pages
- Share or manually delete supported saved gallery items
- No automatic generation, download-to-gallery, or new gallery-image creation

### Technical
- Expo / React Native application for Android, iOS, and Web
- Local persistence with AsyncStorage and app-private files
- Book-inspired theme and profile support
- Built-in conversation logic; no model API credentials or model servers required

## Getting started

### Prerequisites
- Node.js and npm
- Expo tooling for development
- Android SDK / Java for native Android builds

### Install dependencies

```bash
npm ci
```

### Start the development server

```bash
npx expo start
```

### Android build

Use the repository's Android build workflow or the documented optional Termux build path in [TERMUX_BUILD.md](TERMUX_BUILD.md). Termux is a build environment only; no Termux runtime integration is bundled in the app.

## Settings

Settings contains only the optional Character Cards Library base URL. Leave it empty to keep online character-card browsing disconnected. No AI/model provider configuration, API key entry, connection test, image-generation endpoint, or Termux control is available.

## Character management

Characters can be created manually or imported from compatible Character Card PNG files. Character records support name, description, personality, scenario, first message, avatar, and tags.

## Interactive books

Books can be created manually or imported from compatible character cards. Book data includes title, author, description, scenario, first page, cover, and template variables such as `{{user}}`, `{{char}}`, `{{book}}`, and `{{author}}`.

Existing story messages and image attachments are retained. Users can read and manage saved progress, but story continuation and illustration generation are not active in this Frog build.

## Project layout

```
src/
├── screens/       # Chat, books, gallery, character and settings screens
├── services/      # Built-in reply/knowledge, card, book and image-storage services
├── components/    # Shared UI components
├── utils/         # Storage and variable helpers
├── types/         # Application data types
└── styles/        # Theme and design tokens
```

## License

MIT. See [LICENSE](LICENSE).
