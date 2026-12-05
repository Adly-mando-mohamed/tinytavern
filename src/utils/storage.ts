import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, Message } from '../types';
import { FileReferenceStorage } from '../services/fileReferenceStorage';
import { EntityDeletionStorage } from '../services/entityDeletionStorage';
import { CharacterLearningService } from '../services/characterLearning';

const SETTINGS_KEY = 'app_settings';
const MESSAGES_KEY = 'chat_messages';
const DELETED_BOOK_MESSAGES_KEY_PREFIX = 'deleted_book_messages_';
const USER_PROFILE_KEY = 'user_profile';
const BOOKS_STORAGE_KEY = 'stored_books';

const validateSelectedBook = async (settings: AppSettings): Promise<AppSettings> => {
  if (!settings.selectedBook) return settings;
  const booksJson = await AsyncStorage.getItem(BOOKS_STORAGE_KEY);
  if (!booksJson) return { ...settings, selectedBook: undefined };
  const books: unknown = JSON.parse(booksJson);
  if (!Array.isArray(books) || !books.some((book: { id?: unknown }) => book?.id === settings.selectedBook)) {
    return { ...settings, selectedBook: undefined };
  }
  return settings;
};

let messageWriteQueue: Promise<void> = Promise.resolve();
let settingsWriteQueue: Promise<void> = Promise.resolve();

const enqueueMessageWrite = <T,>(operation: () => Promise<T>): Promise<T> => {
  const result = messageWriteQueue.then(
    () => FileReferenceStorage.withReferenceLock(operation),
    () => FileReferenceStorage.withReferenceLock(operation)
  );
  messageWriteQueue = result.then(() => undefined, () => undefined);
  return result;
};

const enqueueSettingsWrite = <T,>(operation: () => Promise<T>): Promise<T> => {
  const result = settingsWriteQueue.then(
    () => FileReferenceStorage.withReferenceLock(operation),
    () => FileReferenceStorage.withReferenceLock(operation)
  );
  settingsWriteQueue = result.then(() => undefined, () => undefined);
  return result;
};

// Read only Frog-owned preferences. Legacy provider credentials/configuration are
// deliberately excluded and are overwritten by getSettings() migration.
const readSettingsValue = async (): Promise<AppSettings | null> => {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Stored app settings are invalid.');
  }
  const value = parsed as Record<string, unknown>;
  return {
    selectedCharacter: typeof value.selectedCharacter === 'string' ? value.selectedCharacter : undefined,
    selectedBook: typeof value.selectedBook === 'string' ? value.selectedBook : undefined,
    // Missing/invalid values intentionally migrate to false (opt-in only).
    onlineSearchEnabled: value.onlineSearchEnabled === true,
    characterMediaSearchEnabled: value.characterMediaSearchEnabled === true,
  };
};

export const StorageService = {
  async saveSettings(settings: AppSettings): Promise<void> {
    return enqueueSettingsWrite(async () => {
      const current = await readSettingsValue();
      const next = await validateSelectedBook({
        ...current,
        ...settings,
        selectedBook: settings.selectedBook || current?.selectedBook,
      });
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    });
  },

  async updateSettings(updates: Partial<AppSettings>): Promise<AppSettings | null> {
    return enqueueSettingsWrite(async () => {
      const current = await readSettingsValue();
      const next = await validateSelectedBook({ ...current, ...updates });
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  },

  // Call only while FileReferenceStorage.withReferenceLock is already held.
  async updateSettingsWhileLocked(updates: Partial<AppSettings>): Promise<AppSettings | null> {
    const current = await readSettingsValue();
    const next = await validateSelectedBook({ ...current, ...updates });
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    return next;
  },

  // Call only while FileReferenceStorage.withReferenceLock is already held.
  // Remove the selected character's transcript, while retaining any media still
  // referenced by shared replies, another character, a book, or the gallery.
  async deleteCharacterMessagesWhileLocked(characterId: string): Promise<void> {
    if (!characterId.trim()) return;
    const key = `${MESSAGES_KEY}_${characterId}`;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('بيانات محادثة الشخصية غير صالحة؛ لم يتم حذفها.');
    const attachments: NonNullable<Message['attachments']> = [];
    for (const message of parsed as Message[]) {
      if (Array.isArray(message?.attachments)) {
        for (const attachment of message.attachments) {
          if (attachment && typeof attachment.uri === 'string') attachments.push(attachment);
        }
      }
    }
    await AsyncStorage.removeItem(key);
    await CharacterLearningService.discardAttachmentsIfUnreferenced(attachments, true);
  },

  async clearSelectedBookIfMatches(bookId: string): Promise<void> {
    return enqueueSettingsWrite(async () => {
      const current = await readSettingsValue();
      if (!current || current.selectedBook !== bookId) return;
      const next = { ...current, selectedBook: undefined };
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    });
  },

  async getSettings(): Promise<AppSettings | null> {
    try {
      return await enqueueSettingsWrite(async () => {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (!raw) return null;
        const current = await readSettingsValue();
        if (!current) return null;
        const safe = await validateSelectedBook(current);
        // Rewrite legacy settings without provider credentials, model endpoints,
        // image-generation configuration, or remote card-library URLs.
        if (JSON.stringify(JSON.parse(raw)) !== JSON.stringify(safe)) {
          await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(safe));
        }
        return safe;
      });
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
        if (characterId && await EntityDeletionStorage.isDeleted('character', characterId)) {
          throw new Error('Cannot save chat history for a deleted character.');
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
