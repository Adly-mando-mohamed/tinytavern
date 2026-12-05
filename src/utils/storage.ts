import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, Message } from '../types';
import { FileReferenceStorage } from '../services/fileReferenceStorage';

const SETTINGS_KEY = 'app_settings';
const MESSAGES_KEY = 'chat_messages';
const DELETED_BOOK_MESSAGES_KEY_PREFIX = 'deleted_book_messages_';
const USER_PROFILE_KEY = 'user_profile';

let messageWriteQueue: Promise<void> = Promise.resolve();
const enqueueMessageWrite = <T,>(operation: () => Promise<T>): Promise<T> => {
  const result = messageWriteQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
  messageWriteQueue = result.then(() => undefined, () => undefined);
  return result;
};

export const StorageService = {
  async saveSettings(settings: AppSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving settings:', error);
      throw error;
    }
  },

  async getSettings(): Promise<AppSettings | null> {
    try {
      const settings = await AsyncStorage.getItem(SETTINGS_KEY);
      if (!settings) return null;
      
      const parsed = JSON.parse(settings);
      
      // Migration: Convert old settings format to new format
      if (parsed.apiKey && !parsed.provider) {
        const migratedSettings: AppSettings = {
          provider: 'openrouter',
          providerSettings: {
            openrouter: {
              apiKey: parsed.apiKey,
            },
          },
          selectedModel: parsed.selectedModel || '',
          systemPrompt: parsed.systemPrompt || 'You are a helpful AI assistant.',
          selectedCharacter: parsed.selectedCharacter,
        };
        
        // Save migrated settings
        await this.saveSettings(migratedSettings);
        return migratedSettings;
      }
      
      // Keep older saved settings compatible with providers added in later versions.
      parsed.providerSettings = parsed.providerSettings || {};
      return parsed;
    } catch (error) {
      console.error('Error getting settings:', error);
      return null;
    }
  },

  // Call only while FileReferenceStorage.withReferenceLock is already held.
  // The persistent marker prevents delayed BookChat/story-preparation writes
  // from recreating history after a book has been deleted.
  async markBookDeletedWhileLocked(bookId: string): Promise<void> {
    await AsyncStorage.setItem(`${DELETED_BOOK_MESSAGES_KEY_PREFIX}${bookId}`, '1');
  },

  // Used only to roll back a failed book-record deletion in the same lock.
  async clearBookDeletionMarkerWhileLocked(bookId: string): Promise<void> {
    await AsyncStorage.removeItem(`${DELETED_BOOK_MESSAGES_KEY_PREFIX}${bookId}`);
  },

  async saveMessages(messages: Message[], characterId?: string): Promise<void> {
    return enqueueMessageWrite(async () => {
      try {
        if (characterId && await AsyncStorage.getItem(`${DELETED_BOOK_MESSAGES_KEY_PREFIX}${characterId}`) === '1') {
          throw new Error('Cannot save chat history for a deleted book.');
        }
        const key = characterId ? `${MESSAGES_KEY}_${characterId}` : MESSAGES_KEY;
        await AsyncStorage.setItem(key, JSON.stringify(messages));
      } catch (error) {
        console.error('Error saving messages:', error);
        throw error;
      }
    });
  },

  async getMessages(characterId?: string): Promise<Message[]> {
    try {
      const key = characterId ? `${MESSAGES_KEY}_${characterId}` : MESSAGES_KEY;
      const messages = await AsyncStorage.getItem(key);
      if (!messages) return [];
      const parsed: unknown = JSON.parse(messages);
      if (!Array.isArray(parsed)) throw new Error('Stored chat history is not a list.');
      return parsed as Message[];
    } catch (error) {
      console.error('Error getting messages:', error);
      throw new Error('Stored chat history could not be read safely.');
    }
  },

  async clearMessages(characterId?: string): Promise<void> {
    return enqueueMessageWrite(async () => {
      try {
        const key = characterId ? `${MESSAGES_KEY}_${characterId}` : MESSAGES_KEY;
        await AsyncStorage.removeItem(key);
      } catch (error) {
        console.error('Error clearing messages:', error);
        throw error;
      }
    });
  },

  // Legacy method for backward compatibility - clears all chat history
  async clearAllMessages(): Promise<void> {
    return enqueueMessageWrite(async () => {
      try {
        const allKeys = await AsyncStorage.getAllKeys();
        const messageKeys = allKeys.filter(key => key.startsWith(MESSAGES_KEY));
        await AsyncStorage.multiRemove(messageKeys);
      } catch (error) {
        console.error('Error clearing all messages:', error);
        throw error;
      }
    });
  },

  async saveUserProfile(profile: { name: string; avatar?: string }): Promise<void> {
    try {
      await FileReferenceStorage.withReferenceLock(() => AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile)));
    } catch (error) {
      console.error('Error saving user profile:', error);
      throw error;
    }
  },

  async getUserProfile(): Promise<{ name: string; avatar?: string } | null> {
    try {
      const profile = await AsyncStorage.getItem(USER_PROFILE_KEY);
      return profile ? JSON.parse(profile) : null;
    } catch (error) {
      console.error('Error getting user profile:', error);
      return null;
    }
  },
};