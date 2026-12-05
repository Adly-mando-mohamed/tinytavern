<div align="center">
  <img src="assets/splash-icon.png" alt="TinyTavern Logo" width="200" />
</div>

# Frog — Character Chat & Creative Library

A free and open-source mobile application built from the TinyTavern codebase. Frog combines character conversations, reusable reply and knowledge libraries, character cards, books, local conversation history, and optional image generation.

> **Current Frog integration build:** ordinary character conversations use the built-in reply and knowledge systems. OpenAI, OpenRouter, Ollama, and local language-model execution are disabled. Provider settings remain visible and saved, but no LLM connection or generation requests are made. Book screens and saved reading progress remain available; interactive story continuation is temporarily paused. Image generation is a separate configurable feature and is not an LLM chat provider. The legacy provider notes below are retained for reference and do not describe active connections in this build.

## Screenshots

<div align="center">
  <img src="assets/screenshot/homescreen.png" alt="Home Screen" width="200" />
  <img src="assets/screenshot/chats.png" alt="Character Chat" width="200" />
  <img src="assets/screenshot/story.png" alt="Story Mode" width="200" />
  <img src="assets/screenshot/gallery.png" alt="Gallery" width="200" />
</div>

_Character selection, character details, character editing, and provider settings screens_

## Features

### 💬 Character Conversations

- Chat with customizable characters using the built-in reply and knowledge libraries
- Character Card v2/v3 support (PNG import/export)
- Per-character conversation history and private reply scope
- Variable replacement system ({{char}}, {{user}})
- Search and filter characters by name and tags

### 📚 Books and Reading

- Book creation, editing, import/export, and page-style reading
- Convert character cards into interactive books
- Page-style reading interface with book covers
- Template variables for personalized storytelling
- Saved reading progress is preserved; interactive continuation is paused in the current Frog build
- **AI-generated illustrations** to enhance storytelling experience
- Insert custom artwork during story progression

### 🎨 AI Image Generation Gallery

- Generate images using AI with customizable prompts
- Support for landscape and portrait orientations
- Local storage and gallery management
- Download images to device photo gallery
- Configurable image generation service (Stable Diffusion WebUI API compatible)
- Integration with story illustrations in interactive books

### 🛠️ Technical Features

- **Cross-Platform**: iOS, Android, and Web support
- **LLM providers**: screens and saved settings are retained, but language-model connections are disabled in the current Frog build
- **AI Image Generation**: Stable Diffusion WebUI API compatible services
- **Beautiful UI**: Book-inspired theme with serif fonts and warm colors
- **Profile System**: Personalized experience with user profiles
- **Data Management**: Local storage with AsyncStorage
- **Media Library Integration**: Save generated images to device gallery

### 🆓 Open & Free

- Completely free with no subscriptions
- Open source (MIT licensed)
- No data collection or tracking
- Self-hosted option available

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Expo CLI (for mobile development)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/tinytavern.git
   cd tinytavern
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Run the application**

   **For Web:**

   ```bash
   npm run web
   ```

   **For Mobile (Development):**

   ```bash
   npx expo start -c --tunnel
   ```

   Then scan the QR code with Expo Go app on your phone.

   **For Production Build:**

   ```bash
   npx expo prebuild
   # Follow platform-specific build instructions
   ```

## Configuration

### Legacy LLM Provider Notes (inactive in the current Frog build)

#### OpenRouter

1. Register at [OpenRouter](https://openrouter.ai/)
2. Get your API key from the dashboard
3. In the app, go to Settings → LLM Provider → Add your API key
4. Choose from 60+ free models available

#### Ollama

1. Install [Ollama](https://ollama.ai/) on your local machine or server
2. Run Ollama server: `ollama serve`
3. In the app, configure Ollama host (e.g., `localhost` or `https://your-domain.com`)
4. Set port only if needed (leave empty for HTTPS domains)
5. Pull desired models: `ollama pull model-name`

**Note**: For cloud deployments, just enter your domain (like `https://ollama.yourdomain.com`) and leave the port field empty.

### Ollama on Android with Termux (controls paused in the current Frog build)

TinyTavern can start the Ollama server already installed in Termux without opening the Termux terminal each time.

1. Open Termux once and make sure Ollama is installed and can run.
2. In Termux, create or edit \`~/.termux/termux.properties\` and set \`allow-external-apps=true\`, then run \`termux-reload-settings\`.
3. In Android Settings, open TinyTavern → App permissions → Additional permissions and allow **Run commands in Termux environment**.
4. In TinyTavern, choose Ollama and use the **Start Ollama and load models** control.

The integration starts Ollama bound to \`127.0.0.1:11434\`. It only stops an Ollama process whose PID was recorded when TinyTavern started it; an independently started Ollama process is left running. Stopping the server never deletes model files.

Enabling external commands grants TinyTavern permission to execute commands in the Termux environment. Only enable this for an app you trust. Termux must remain installed; Android battery management may still stop background processes.

### Setting up AI Image Generation

#### Compatible Services

The app works with any service that has a `/txt2img` endpoint compatible with Stable Diffusion WebUI API:

1. **Novita AI**: Professional cloud service
   - Base URL: `https://api.novita.ai/v3/async`
   - Requires API key authorization
2. **Self-hosted Stable Diffusion WebUI**:

   - Base URL: `http://localhost:7860/sdapi/v1`
   - No authorization required by default

3. **Custom Services**: Any API compatible with SD WebUI format

#### Configuration Steps

1. Go to Settings → Image Provider
2. Enter your base URL (without `/txt2img`)
3. Set port if needed (leave empty for HTTPS)
4. Add authorization key if required
5. Test connection to verify setup
6. Use Gallery feature to generate images

## Character Management

### Importing Characters

1. **From Character Card websites:**

   - Visit sites like [Character Tavern](https://character-tavern.com/)
   - Download character cards as PNG files
   - Import them using the upload button in the Characters screen

2. **From SillyTavern:**

   - Export your existing characters as PNG files from SillyTavern
   - Import them directly into TinyTavern

3. **Dual Purpose Import:**
   - Character cards can be imported as characters OR interactive books
   - Same PNG files work for both features

### Creating Characters

Create custom AI characters with:

- Name and description
- Personality traits
- Scenario/background
- First message (supports {{char}} and {{user}} variables)
- Custom avatar
- Tags for organization

## Interactive Books

### Creating Books

1. **Manual Creation:**

   - Create books from scratch with title, author, genre
   - Write opening scenarios and first pages
   - Add book covers and descriptions

2. **From Character Cards:**
   - Import any character card PNG as an interactive book
   - Character data automatically converts to book format:
     - Character name → Book title
     - Creator → Author
     - First message → First page
     - Scenario → Book setting

### Book Features

- **Variable System**: Use {{user}}, {{char}}, {{book}}, {{author}} in your content
- **Page-Style Interface**: Reading experience mimics real books
- **Choice-Driven**: Your decisions shape the story progression
- **Book Covers**: Visual covers enhance the reading experience
- **Persistent Progress**: Each book maintains its own story progression
- **AI Illustrations**: Generate and insert custom artwork during story progression
- **Smart Suggestions**: AI analyzes story content to suggest relevant illustrations

## App Structure

```
src/
├── screens/           # Application screens
│   ├── HomeScreen.tsx           # Main landing page
│   ├── ChatScreen.tsx           # Character conversations
│   ├── BookChatScreen.tsx       # Interactive book reading
│   ├── GalleryScreen.tsx        # AI image gallery
│   ├── ImageGenerationScreen.tsx # AI image creation
│   ├── CharacterManagementScreen.tsx
│   ├── BookManagementScreen.tsx
│   └── SettingsScreen.tsx       # Provider configuration
├── services/          # API and storage services
│   ├── characterCard.ts         # Character card processing
│   ├── bookStorage.ts          # Book data management
│   ├── imageStorage.ts         # Image gallery management
│   ├── imageGeneration.ts      # AI image generation API
│   ├── openrouter.ts           # OpenRouter API
│   └── ollama.ts               # Ollama API
├── utils/            # Utility functions
│   ├── variableReplacement.ts  # Template variables
│   └── storage.ts              # AsyncStorage wrapper
├── types/            # TypeScript type definitions
├── styles/           # Theme and styling
│   └── theme.ts               # Book-inspired theme
└── components/       # Reusable components
    ├── ImageViewerModal.tsx    # Full-screen image viewer
    └── IllustrationGenerationModal.tsx # Story illustration creator
```

## Key Features Explained

### Character Cards & Dual-Purpose Import

TinyTavern supports Character Card v2 and v3 formats with a unique twist - the same PNG character card can be imported as either:

- **Character**: For traditional AI conversations
- **Interactive Book**: For story-driven experiences

This innovative approach means your existing character collection doubles as a library of interactive stories.

### Variable Replacement System

Both characters and books support template variables:

- `{{char}}` - Character/protagonist name
- `{{user}}` - Reader's name
- `{{book}}` - Book title (books only)
- `{{author}}` - Author name (books only)

### Separate Data Management

- **Characters**: Individual chat histories per character
- **Books**: Story progression tracking with choice history
- **Profile System**: User preferences enhance personalization

### Beautiful Book Theme

The app features a carefully designed book-inspired interface:

- Warm amber color palette
- Serif typography for readability
- Page-style layouts for books
- Elegant shadows and borders

## Contributing

We welcome contributions! Please feel free to submit issues, feature requests, or pull requests.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

If you encounter any issues or have questions:

- Open an issue on GitHub
- Check existing issues for solutions
- Contribute to the documentation

## Why TinyTavern?

While there are many paid AI chat apps available, TinyTavern offers something unique:

### 💝 For Character Chat Enthusiasts

- **Complete freedom** - No subscription fees or hidden costs
- **Privacy first** - Your data stays with you
- **Full compatibility** - Works with existing SillyTavern characters
- **Unlimited conversations** - No message limits or restrictions

### 📖 For Interactive Story Lovers

- **Innovative dual-purpose** - Turn character cards into interactive books
- **AI-powered storytelling** - Every choice creates unique narratives
- **Portable reading** - Take your stories anywhere
- **Community driven** - Share and discover new interactive experiences

### 🔓 For Everyone

- **Open source transparency** - Code you can trust and modify
- **Cross-platform** - Works on all devices
- **Self-hostable** - Complete control over your AI infrastructure
- **No vendor lock-in** - Your data, your choice

---

**TinyTavern** - Your personal AI companion and interactive storyteller, completely free and open source.
