export interface MessageAttachment {
  id: string;
  uri: string;
  type: 'image' | 'gif';
  fileName?: string;
  mimeType?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: MessageAttachment[];
  replyScope?: 'shared' | 'character';
}

export interface AppSettings {
  selectedCharacter?: string;
  selectedBook?: string;
  // Online lookup is an explicit opt-in and remains off for existing installs.
  onlineSearchEnabled?: boolean;
  // Contextual character image search is a separate explicit opt-in.
  characterMediaSearchEnabled?: boolean;
}

// Character Card Interfaces
export interface CharacterCardV2Data {
  name: string;
  description: string;
  personality: string;
  scenario: string;
  first_mes: string;
  mes_example: string;
  creator?: string;
  character_version?: string;
  system_prompt?: string;
  post_history_instructions?: string;
  alternate_greetings?: string[];
  tags?: string[];
  creator_notes?: string;
  talkativeness?: number;
  botGender?: 'female' | 'male';
  userAddressGender?: 'masculine' | 'feminine' | 'neutral';
  // Per-character conversational temperament; absent legacy values default to shy.
  conversationStyle?: 'shy' | 'bold';
  // Explicit per-character confirmation that this fictional character is an adult.
  adultContentEnabled?: boolean;
}

export interface CharacterCardV2 {
  spec: 'chara_card_v2';
  spec_version: '2.0';
  data: CharacterCardV2Data;
}

export interface CharacterCardV3Data extends CharacterCardV2Data {
  character_version: string;
  creator: string;
  creator_notes: string;
  extensions?: {
    depth_prompt?: {
      depth: number;
      prompt: string;
      role: string;
    };
    fav?: boolean;
    talkativeness?: string;
    world?: string;
  };
  group_only_greetings?: string[];
  system_prompt: string;
}

export interface CharacterCardV3 {
  spec: 'chara_card_v3';
  spec_version: '3.0';
  data: CharacterCardV3Data;
  avatar?: string;
  chat?: string;
  create_date?: string;
  creatorcomment?: string;
  description?: string;
  fav?: boolean;
  first_mes?: string;
  mes_example?: string;
  name?: string;
  personality?: string;
  scenario?: string;
  tags?: string[];
  talkativeness?: number;
}

export type CharacterCard = CharacterCardV2 | CharacterCardV3;

export interface StoredCharacter {
  id: string;
  name: string;
  card: CharacterCard;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Interactive Book Interfaces - Compatible with Character Card structure
export interface BookData {
  title: string;        // Maps from character 'name'
  description: string;  // Maps from character 'description'
  author: string;       // Maps from character 'creator'
  genre?: string;       // Optional field for book categorization
  scenario: string;     // Maps from character 'scenario'
  first_page: string;   // Maps from character 'first_mes'
  tags?: string[];      // Maps from character 'tags'
  cover_image?: string; // Optional cover image
  creator_notes?: string; // Maps from character 'creator_notes'
  summary?: string;     // Optional summary field
}

export interface BookCard {
  spec: 'interactive_book_v1';
  spec_version: '1.0';
  data: BookData;
}

export type StoryPreparationStatus = 'draft' | 'researching' | 'ready' | 'needs_help';

export interface StoryPreparationMetadata {
  version: 1;
  intention: string;
  seedImageUri: string;
  status: StoryPreparationStatus;
  attemptId?: string;
  openingMessageId?: string;
  openingScene?: string;
  researchSource?: 'local' | 'browser';
  startedAt?: string;
  preparedAt?: string;
  lastErrorCode?: string;
}

export interface StoryContinuityState {
  version: 1;
  sceneNumber: number;
  tone: 'romance' | 'mystery' | 'adventure' | 'fantasy' | 'general';
  lastChoice?: string;
  unresolvedHook?: string;
  updatedAt: string;
}

export interface StoredBook {
  id: string;
  title: string;
  card: BookCard;
  cover?: string;
  createdAt: Date;
  updatedAt: Date;
  story?: StoryPreparationMetadata;
  storyState?: StoryContinuityState;
}

// Saved Gallery Image Metadata
export type ImageOrientation = 'vertical' | 'horizontal';

export interface GeneratedImage {
  id: string;
  filename: string;
  prompt: string;
  orientation: ImageOrientation;
  uri: string;
  createdAt: Date;
}
