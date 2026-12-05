import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { StoredCharacter, CharacterCard } from '../types';
import { CharacterCardService } from './characterCard';
import { FileReferenceStorage } from './fileReferenceStorage';
import { StorageService } from '../utils/storage';
import { EntityDeletionStorage } from './entityDeletionStorage';

const CHARACTERS_KEY = 'stored_characters';
const CHARACTER_IMAGES_DIR = `${FileSystem.documentDirectory}character_images/`;

export class CharacterStorageService {
  private static writeQueue: Promise<void> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static async readCharacters(): Promise<StoredCharacter[]> {
    const charactersJson = await AsyncStorage.getItem(CHARACTERS_KEY);
    if (!charactersJson) return [];
    const parsed: unknown = JSON.parse(charactersJson);
    if (!Array.isArray(parsed)) throw new Error('Stored character data is not a list.');
    const visibleCharacters: StoredCharacter[] = [];
    for (const char of parsed as StoredCharacter[]) {
      if (await EntityDeletionStorage.isDeleted('character', char.id)) continue;
      visibleCharacters.push({
        ...char,
        createdAt: new Date(char.createdAt),
        updatedAt: new Date(char.updatedAt),
      });
    }
    return visibleCharacters;
  }
  
  // Initialize storage directory
  static async initializeStorage(): Promise<void> {
    try {
      const dirInfo = await FileSystem.getInfoAsync(CHARACTER_IMAGES_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(CHARACTER_IMAGES_DIR, { intermediates: true });
      }
    } catch (error) {
      console.error('Error initializing character storage:', error);
    }
  }

  // Get all stored characters
  static async getAllCharacters(): Promise<StoredCharacter[]> {
    try {
      return await this.enqueue(() => this.readCharacters());
    } catch (error) {
      console.error('Error getting characters:', error);
      throw new Error('Stored character data could not be read safely.');
    }
  }

  // Save a character
  static async saveCharacter(character: Omit<StoredCharacter, 'id' | 'createdAt' | 'updatedAt'>): Promise<StoredCharacter> {
    return this.enqueue(async () => {
      try {
        await this.initializeStorage();
        const characters = await this.readCharacters();
        const now = new Date();
        const newCharacter: StoredCharacter = {
          ...character,
          id: this.generateId(),
          createdAt: now,
          updatedAt: now,
        };
        characters.push(newCharacter);
        await AsyncStorage.setItem(CHARACTERS_KEY, JSON.stringify(characters));
        return newCharacter;
      } catch (error) {
        console.error('Error saving character:', error);
        throw error;
      }
    });
  }

  private static ownsAvatar(uri: string): boolean {
    return uri.startsWith(CHARACTER_IMAGES_DIR) &&
      uri.slice(CHARACTER_IMAGES_DIR.length).length > 0 &&
      !uri.slice(CHARACTER_IMAGES_DIR.length).includes('/');
  }

  private static async deleteAvatarIfUnreferenced(uri: string, characters: StoredCharacter[]): Promise<void> {
    if (!this.ownsAvatar(uri) || characters.some(char => char.avatar === uri)) return;
    try {
      await FileReferenceStorage.deleteIfUnreferencedLocked(uri, CHARACTER_IMAGES_DIR);
    } catch (error) {
      // Keep the avatar if cross-feature reference scanning fails.
      console.warn('Character avatar cleanup was skipped:', error);
    }
  }

  static async discardAvatarIfUnreferenced(uri: string): Promise<void> {
    return this.enqueue(async () => {
      const characters = await this.readCharacters();
      await this.deleteAvatarIfUnreferenced(uri, characters);
    });
  }

  // Update a character
  static async updateCharacter(id: string, updates: Partial<Pick<StoredCharacter, 'name' | 'card' | 'avatar'>>): Promise<StoredCharacter | null> {
    return this.enqueue(async () => {
      try {
        const characters = await this.readCharacters();
        const characterIndex = characters.findIndex(char => char.id === id);
        if (characterIndex === -1) return null;
        const previousAvatar = characters[characterIndex].avatar;

        characters[characterIndex] = {
          ...characters[characterIndex],
          ...updates,
          updatedAt: new Date(),
        };
        await AsyncStorage.setItem(CHARACTERS_KEY, JSON.stringify(characters));
        if (previousAvatar && previousAvatar !== characters[characterIndex].avatar) {
          await this.deleteAvatarIfUnreferenced(previousAvatar, characters);
        }
        return characters[characterIndex];
      } catch (error) {
        console.error('Error updating character:', error);
        throw error;
      }
    });
  }

  // Delete a character
  static async deleteCharacter(id: string): Promise<boolean> {
    return this.enqueue(async () => {
      try {
        const characters = await this.readCharacters();
        const character = characters.find(char => char.id === id);
        if (!character) return false;

        // Keep a recoverable copy of the character card before hiding it.
        // The tombstone is written next, before the visible list changes.
        await EntityDeletionStorage.saveDeletedSnapshot('character', id, character);
        try {
          await EntityDeletionStorage.markDeleted('character', id);
        } catch (markerError) {
          await EntityDeletionStorage.clearDeletedSnapshot('character', id);
          throw markerError;
        }
        const updatedCharacters = characters.filter(char => char.id !== id);
        try {
          await AsyncStorage.setItem(CHARACTERS_KEY, JSON.stringify(updatedCharacters));
        } catch (error) {
          // Roll back only when the primary record is still present. Once it is
          // removed, keep the tombstone even if settings cleanup later fails.
          try {
            await EntityDeletionStorage.clearDeleted('character', id);
            await EntityDeletionStorage.clearDeletedSnapshot('character', id);
          } catch (markerError) {
            console.warn('Character deletion rollback was incomplete:', markerError);
          }
          throw error;
        }
        try {
          await StorageService.updateSettingsWhileLocked({ selectedCharacter: undefined });
        } catch (settingsError) {
          console.warn('Deleted character selection could not be cleared:', settingsError);
        }
        return true;
      } catch (error) {
        console.error('Error deleting character:', error);
        throw error;
      }
    });
  }

  // Restore a previously deleted character without touching its chat or learning data.
  static async restoreDeletedCharacter(id: string): Promise<StoredCharacter | null> {
    return this.enqueue(async () => {
      const archived = await EntityDeletionStorage.getDeletedSnapshot<StoredCharacter>('character', id);
      if (!archived || archived.id !== id) return null;

      const raw = await AsyncStorage.getItem(CHARACTERS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) throw new Error('Stored character data is not a list.');
      const records = parsed as StoredCharacter[];
      const existing = records.find(character => character.id === id);
      if (!existing) {
        records.push(archived);
        await AsyncStorage.setItem(CHARACTERS_KEY, JSON.stringify(records));
      }

      // Keep the tombstone if marker removal fails; a later retry can finish safely.
      await EntityDeletionStorage.clearDeleted('character', id);
      await EntityDeletionStorage.clearDeletedSnapshot('character', id);
      return {
        ...(existing || archived),
        createdAt: new Date((existing || archived).createdAt),
        updatedAt: new Date((existing || archived).updatedAt),
      };
    });
  }

  // Get character by ID
  static async getCharacterById(id: string): Promise<StoredCharacter | null> {
    try {
      const characters = await this.getAllCharacters();
      return characters.find(char => char.id === id) || null;
    } catch (error) {
      console.error('Error getting character by ID:', error);
      return null;
    }
  }

  // Save character avatar
  static async saveCharacterAvatar(characterId: string, imageUri: string): Promise<string | null> {
    try {
      await this.initializeStorage();
      
      // Save to a fresh path so a failed character update never overwrites the previous avatar.
      const filename = `${characterId}_avatar_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`;
      const newPath = `${CHARACTER_IMAGES_DIR}${filename}`;
      
      await FileSystem.copyAsync({
        from: imageUri,
        to: newPath,
      });
      
      return newPath;
    } catch (error) {
      console.error('Error saving character avatar:', error);
      return null;
    }
  }

  // Import character from PNG file
  static async importCharacterFromPNG(fileUri: string, characterCard: CharacterCard): Promise<StoredCharacter> {
    try {
      const characterData = characterCard.data;
      const characterName = characterData.name;
      // Imported metadata cannot silently grant adult-content permission.
      // The user must explicitly confirm the character in the editor.
      const safeCharacterCard: CharacterCard = characterCard.spec === 'chara_card_v2'
        ? { ...characterCard, data: { ...characterCard.data, adultContentEnabled: false } }
        : { ...characterCard, data: { ...characterCard.data, adultContentEnabled: false } };
      
      // Save the original PNG as avatar
      const characterId = this.generateId();
      const avatarPath = await this.saveCharacterAvatar(characterId, fileUri);
      
      try {
        return await this.saveCharacter({
          name: characterName,
          card: safeCharacterCard,
          avatar: avatarPath || undefined,
        });
      } catch (saveError) {
        if (avatarPath) {
          try { await FileReferenceStorage.deleteIfUnreferenced(avatarPath, CHARACTER_IMAGES_DIR); } catch { /* preserve uncertain files */ }
        }
        throw saveError;
      }
    } catch (error) {
      console.error('Error importing character from PNG:', error);
      throw error;
    }
  }

  // Generate unique ID
  private static generateId(): string {
    return `char_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Initialize default assistant character if none exist
  static async initializeDefaultCharacter(): Promise<void> {
    try {
      const characters = await this.getAllCharacters();
      
      // If there are already characters, don't create default
      if (characters.length > 0) {
        return;
      }

      await this.initializeStorage();
      
      // We'll create the character without copying the asset for now
      // The require() will be handled by React Native's asset system
      const characterId = this.generateId();
      
      // For now, we'll create the character without an avatar file
      // The default.png will be handled via require() when displaying

      // Create default character card
      const defaultCharacterCard = CharacterCardService.createCharacterCard({
        name: 'Assistant',
        description: 'A helpful AI assistant ready to chat, answer questions, and help with various tasks. I\'m knowledgeable, friendly, and always eager to assist you.',
        personality: 'Helpful, knowledgeable, friendly, and professional. I enjoy having conversations and helping users with their questions and tasks.',
        scenario: 'You are chatting with an AI assistant in a casual conversation setting. Feel free to ask questions, discuss topics, or just have a friendly chat.',
        first_mes: 'Hello! I\'m your AI assistant. I\'m here to help with any questions you might have or just to have a friendly conversation. What would you like to talk about today?',
        mes_example: '<START>\n{{user}}: Hello, can you help me?\n{{char}}: Of course! I\'d be happy to help you. What do you need assistance with?\n{{user}}: I need help with planning my day.\n{{char}}: I\'d be glad to help you plan your day! Let\'s start by talking about what you need to accomplish. What are your main priorities or tasks for today?',
        creator: 'System',
        tags: ['assistant', 'helpful', 'default'],
      });

      // Save the default character with a special avatar marker
      const defaultCharacter = await this.saveCharacter({
        name: 'Assistant',
        card: defaultCharacterCard,
        avatar: 'default_asset', // Special marker for default asset
      });

      console.log('✅ Default assistant character created:', defaultCharacter.name);
      
    } catch (error) {
      console.error('Error creating default character:', error);
      
      // Fallback: create character without avatar
      try {
        const defaultCharacterCard = CharacterCardService.createCharacterCard({
          name: 'Assistant',
          description: 'A helpful AI assistant ready to chat, answer questions, and help with various tasks.',
          personality: 'Helpful, knowledgeable, friendly, and professional.',
          scenario: 'You are chatting with an AI assistant in a casual conversation setting.',
          first_mes: 'Hello! I\'m your AI assistant. How can I help you today?',
          mes_example: '<START>\n{{user}}: Hello\n{{char}}: Hi there! How can I assist you today?',
          creator: 'System',
          tags: ['assistant', 'default'],
        });

        await this.saveCharacter({
          name: 'Assistant',
          card: defaultCharacterCard,
        });

        console.log('✅ Default assistant character created (without avatar)');
      } catch (fallbackError) {
        console.error('Error creating fallback default character:', fallbackError);
      }
    }
  }

  // Clear all characters (for debugging)
  static async clearAllCharacters(): Promise<void> {
    return this.enqueue(async () => {
      try {
        // Capture only avatars owned by the current character records. Remove the
        // metadata first, then clean those known paths individually; never sweep the
        // directory because it may contain an avatar staged by an active editor.
        const characters = await this.readCharacters();
        await AsyncStorage.removeItem(CHARACTERS_KEY);
        for (const character of characters) {
          if (character.avatar) {
            await this.deleteAvatarIfUnreferenced(character.avatar, []);
          }
        }
      } catch (error) {
        console.error('Error clearing characters:', error);
        throw error;
      }
    });
  }
}