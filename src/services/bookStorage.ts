import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { StoredBook, BookCard, CharacterCard } from '../types';
import { FileReferenceStorage } from './fileReferenceStorage';
import { EntityDeletionStorage } from './entityDeletionStorage';

const BOOKS_KEY = 'stored_books';
const BOOK_IMAGES_DIR = `${FileSystem.documentDirectory}book_images/`;
const STORY_SEED_IMAGES_DIR = `${FileSystem.documentDirectory}story_seed_images/`;

export class BookStorageService {
  private static writeQueue: Promise<void> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static async readBooks(): Promise<StoredBook[]> {
    const booksJson = await AsyncStorage.getItem(BOOKS_KEY);
    if (!booksJson) return [];
    const parsed: unknown = JSON.parse(booksJson);
    if (!Array.isArray(parsed)) throw new Error('Stored book data is not a list.');
    const visibleBooks: StoredBook[] = [];
    for (const book of parsed as StoredBook[]) {
      if (await EntityDeletionStorage.isDeleted('book', book.id)) continue;
      visibleBooks.push({
        ...book,
        createdAt: new Date(book.createdAt),
        updatedAt: new Date(book.updatedAt),
      });
    }
    return visibleBooks;
  }

  private static async writeBooks(books: StoredBook[]): Promise<void> {
    const visibleBooks: StoredBook[] = [];
    for (const book of books) {
      if (await EntityDeletionStorage.isDeleted('book', book.id)) continue;
      visibleBooks.push(book);
    }
    await AsyncStorage.setItem(BOOKS_KEY, JSON.stringify(visibleBooks));
  }

  private static async appendBook(book: StoredBook): Promise<void> {
    return this.enqueue(async () => {
      const books = await this.readBooks();
      books.push(book);
      await this.writeBooks(books);
    });
  }
  
  // Initialize storage directory
  static async initializeStorage(): Promise<void> {
    try {
      const dirInfo = await FileSystem.getInfoAsync(BOOK_IMAGES_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(BOOK_IMAGES_DIR, { intermediates: true });
      }
      const seedDirInfo = await FileSystem.getInfoAsync(STORY_SEED_IMAGES_DIR);
      if (!seedDirInfo.exists) {
        await FileSystem.makeDirectoryAsync(STORY_SEED_IMAGES_DIR, { intermediates: true });
      }
    } catch (error) {
      console.error('Error initializing book storage:', error);
    }
  }

  // Get all stored books
  static async getAllBooks(): Promise<StoredBook[]> {
    try {
      return await this.enqueue(() => this.readBooks());
    } catch (error) {
      console.error('Error getting books:', error);
      throw new Error('Stored book data could not be read safely.');
    }
  }

  // Get book by ID
  static async getBookById(id: string): Promise<StoredBook | null> {
    try {
      const books = await this.getAllBooks();
      return books.find(book => book.id === id) || null;
    } catch (error) {
      console.error('Error getting book by ID:', error);
      return null;
    }
  }

  // Save books to storage
  static async saveBooks(books: StoredBook[]): Promise<void> {
    return this.enqueue(async () => {
      try {
        await this.writeBooks(books);
      } catch (error) {
        console.error('Error saving books:', error);
        throw error;
      }
    });
  }

  // Create new book
  static async createBook(bookData: {
    title: string;
    card: BookCard;
    cover?: string;
    story?: StoredBook['story'];
    storyState?: StoredBook['storyState'];
  }): Promise<StoredBook> {
    return this.enqueue(async () => {
      try {
        const books = await this.readBooks();
        const now = new Date();
        const newBook: StoredBook = {
          id: Date.now() + '_' + Math.random().toString(36).slice(2, 8),
          title: bookData.title,
          card: bookData.card,
          cover: bookData.cover,
          story: bookData.story,
          storyState: bookData.storyState,
          createdAt: now,
          updatedAt: now,
        };
        books.push(newBook);
        await this.writeBooks(books);
        return newBook;
      } catch (error) {
        console.error('Error creating book:', error);
        throw error;
      }
    });
  }

  static async saveStorySeedImage(storyId: string, imageUri: string): Promise<string> {
    await this.initializeStorage();
    if (!imageUri.startsWith('file://') && !imageUri.startsWith('content://')) {
      throw new Error('Starting image must be selected from local device storage.');
    }
    const sourceInfo = await FileSystem.getInfoAsync(imageUri);
    if (!sourceInfo.exists || sourceInfo.isDirectory) {
      throw new Error('The selected starting image is no longer available.');
    }
    if ('size' in sourceInfo && typeof sourceInfo.size === 'number' && sourceInfo.size > 10 * 1024 * 1024) {
      throw new Error('Starting image must be 10 MB or smaller.');
    }
    const sourcePath = imageUri.split(/[?#]/)[0];
    const sourceName = sourcePath.split('/').pop() || '';
    const extension = sourceName.includes('.') ? sourceName.split('.').pop()!.toLowerCase() : 'jpg';
    const safeExtension = /^[a-z0-9]{1,5}$/.test(extension) ? extension : 'jpg';
    const fileName = `story_${storyId}_seed_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExtension}`;
    const destinationUri = `${STORY_SEED_IMAGES_DIR}${fileName}`;
    try {
      await FileSystem.copyAsync({ from: imageUri, to: destinationUri });
      return destinationUri;
    } catch (error) {
      try {
        await FileReferenceStorage.deleteIfUnreferenced(destinationUri, STORY_SEED_IMAGES_DIR);
      } catch {
        // Preserve uncertain files if reference scanning or cleanup fails.
      }
      throw error;
    }
  }

  private static ownsStorySeed(uri: string): boolean {
    return FileReferenceStorage.ownsDirectChild(uri, STORY_SEED_IMAGES_DIR);
  }

  private static async deleteStorySeedIfUnreferenced(uri: string, books: StoredBook[]): Promise<void> {
    if (!this.ownsStorySeed(uri) || books.some(book => book.story?.seedImageUri === uri)) return;
    try {
      await FileReferenceStorage.deleteIfUnreferencedLocked(uri, STORY_SEED_IMAGES_DIR);
    } catch (error) {
      console.warn('Story seed cleanup was skipped:', error);
    }
  }

  static async discardStorySeedImageIfUnreferenced(uri: string): Promise<void> {
    return this.enqueue(async () => {
      const books = await this.readBooks();
      await this.deleteStorySeedIfUnreferenced(uri, books);
    });
  }

  static async createStory(intention: string, imageUri: string): Promise<StoredBook> {
    const normalizedIntention = intention.trim();
    if (!normalizedIntention) throw new Error('A short story intention is required.');
    if (normalizedIntention.length > 240) throw new Error('Story intention must be 240 characters or fewer.');
    if (!imageUri.trim()) throw new Error('A starting image is required.');

    const storyId = `story_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let seedImageUri: string | undefined;
    try {
      seedImageUri = await this.saveStorySeedImage(storyId, imageUri);
      const card: BookCard = {
        spec: 'interactive_book_v1',
        spec_version: '1.0',
        data: {
          title: (normalizedIntention.split(/[.!؟?،,]/)[0].trim().slice(0, 36) || 'قصة جديدة'),
          description: normalizedIntention,
          author: 'Frog',
          scenario: normalizedIntention,
          first_page: '',
          tags: ['قصة جديدة'],
          summary: normalizedIntention,
        },
      };
      return await this.createBook({
        title: card.data.title,
        card,
        story: {
          version: 1,
          intention: normalizedIntention,
          seedImageUri,
          status: 'draft',
          attemptId: `attempt_${storyId}`,
          openingMessageId: `story_opening_${storyId}`,
        },
      });
    } catch (error) {
      if (seedImageUri) {
        try {
          await FileReferenceStorage.deleteIfUnreferenced(seedImageUri, STORY_SEED_IMAGES_DIR);
        } catch {
          // Preserve uncertain files if reference scanning fails.
        }
      }
      throw error;
    }
  }

  static async beginStoryPreparationAttempt(
    bookId: string,
    expectedAttemptId: string | undefined,
    nextStory: NonNullable<StoredBook['story']>
  ): Promise<StoredBook | null> {
    return this.enqueue(async () => {
      const books = await this.readBooks();
      const index = books.findIndex(item => item.id === bookId);
      if (index < 0 || !books[index].story ||
          books[index].story!.attemptId !== expectedAttemptId) return null;
      const nextBook: StoredBook = {
        ...books[index],
        story: nextStory,
        updatedAt: new Date(),
      };
      books[index] = nextBook;
      await this.writeBooks(books);
      return nextBook;
    });
  }

  static async updateStoryPreparationForAttempt(
    bookId: string,
    attemptId: string,
    story: NonNullable<StoredBook['story']>,
    storyState?: StoredBook['storyState']
  ): Promise<StoredBook | null> {
    return this.enqueue(async () => {
      const books = await this.readBooks();
      const index = books.findIndex(item => item.id === bookId);
      if (index < 0 || books[index].story?.attemptId !== attemptId) return null;
      const nextBook: StoredBook = {
        ...books[index],
        story,
        ...(storyState ? { storyState } : {}),
        updatedAt: new Date(),
      };
      books[index] = nextBook;
      await this.writeBooks(books);
      return nextBook;
    });
  }

  private static ownsCover(uri: string): boolean {
    return uri.startsWith(BOOK_IMAGES_DIR) &&
      uri.slice(BOOK_IMAGES_DIR.length).length > 0 &&
      !uri.slice(BOOK_IMAGES_DIR.length).includes('/');
  }

  private static async deleteCoverIfUnreferenced(uri: string, books: StoredBook[]): Promise<void> {
    if (!this.ownsCover(uri) || books.some(book => book.cover === uri)) return;
    try {
      await FileReferenceStorage.deleteIfUnreferencedLocked(uri, BOOK_IMAGES_DIR);
    } catch (error) {
      // Keep the cover if cross-feature reference scanning fails.
      console.warn('Book cover cleanup was skipped:', error);
    }
  }

  static async discardBookCoverIfUnreferenced(uri: string): Promise<void> {
    return this.enqueue(async () => {
      const books = await this.readBooks();
      await this.deleteCoverIfUnreferenced(uri, books);
    });
  }

  // Update existing book
  static async updateBook(bookId: string, updates: {
    title?: string;
    card?: BookCard;
    cover?: string;
    story?: StoredBook['story'];
    storyState?: StoredBook['storyState'];
  }): Promise<StoredBook> {
    return this.enqueue(async () => {
      try {
        const books = await this.readBooks();
        const bookIndex = books.findIndex(book => book.id === bookId);
        if (bookIndex === -1) throw new Error('Book not found');

        const previousCover = books[bookIndex].cover;
        const previousSeed = books[bookIndex].story?.seedImageUri;
        const nextBook: StoredBook = {
          ...books[bookIndex],
          ...updates,
          updatedAt: new Date(),
        };

        books[bookIndex] = nextBook;
        await this.writeBooks(books);

        if (previousCover && previousCover !== nextBook.cover) {
          await this.deleteCoverIfUnreferenced(previousCover, books);
        }
        if (previousSeed && previousSeed !== nextBook.story?.seedImageUri) {
          await this.deleteStorySeedIfUnreferenced(previousSeed, books);
        }
        return nextBook;
      } catch (error) {
        console.error('Error updating book:', error);
        throw error;
      }
    });
  }

  // Delete book
  static async deleteBook(bookId: string): Promise<void> {
    return this.enqueue(async () => {
      try {
        const books = await this.readBooks();
        const book = books.find(item => item.id === bookId);
        if (!book) return;
        // The marker survives process interruption and prevents stale full-list writes
        // from restoring this book after its primary record is removed.
        await EntityDeletionStorage.markDeleted('book', bookId);
        await this.writeBooks(books.filter(item => item.id !== bookId));

        if (book.cover) {
          await this.deleteCoverIfUnreferenced(book.cover, books.filter(item => item.id !== bookId));
        }
      } catch (error) {
        console.error('Error deleting book:', error);
        throw error;
      }
    });
  }

  // Save book cover image
  static async saveBookCover(bookId: string, imageUri: string): Promise<string> {
    try {
      await this.initializeStorage();
      // Always copy to a fresh path; never overwrite a cover still referenced by a saved book.
      const fileName = `book_${bookId}_cover_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const destinationUri = `${BOOK_IMAGES_DIR}${fileName}`;
      
      await FileSystem.copyAsync({
        from: imageUri,
        to: destinationUri,
      });

      return destinationUri;
    } catch (error) {
      console.error('Error saving book cover:', error);
      throw error;
    }
  }

  // Convert Character Card to Book Card
  static convertCharacterCardToBookCard(characterCard: CharacterCard): BookCard {
    const characterData = characterCard.data;
    
    const bookCard: BookCard = {
      spec: 'interactive_book_v1',
      spec_version: '1.0',
      data: {
        title: characterData.name || 'Untitled Story',
        description: characterData.description || 'An interactive story',
        author: characterData.creator || 'Unknown Author',
        scenario: characterData.scenario || 'A mysterious adventure begins...',
        first_page: characterData.first_mes || 'Welcome to this interactive story. What would you like to happen first?',
        tags: characterData.tags || undefined,
        creator_notes: characterData.creator_notes || undefined,
        // Optional fields
        genre: undefined, // Will be set manually if needed
        summary: characterData.description, // Use description as summary
      },
    };

    return bookCard;
  }

  // Import book from character PNG
  static async importBookFromCharacterPNG(imageUri: string, characterCard: CharacterCard): Promise<StoredBook> {
    try {
      await this.initializeStorage();
      
      // Convert character card to book card
      const bookCard = this.convertCharacterCardToBookCard(characterCard);
      
      const bookId = Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      const coverUri = await this.saveBookCover(bookId, imageUri);
      
      const newBook: StoredBook = {
        id: bookId,
        title: bookCard.data.title,
        card: bookCard,
        cover: coverUri,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      try {
        await this.appendBook(newBook);
        return newBook;
      } catch (saveError) {
        try { await FileReferenceStorage.deleteIfUnreferenced(coverUri, BOOK_IMAGES_DIR); } catch { /* preserve uncertain files */ }
        throw saveError;
      }
    } catch (error) {
      console.error('Error importing book from character PNG:', error);
      throw error;
    }
  }

  // Import book from PNG (generic - supports both book and character cards)
  static async importBookFromPNG(imageUri: string, cardData: BookCard | CharacterCard): Promise<StoredBook> {
    try {
      await this.initializeStorage();
      
      let bookCard: BookCard;
      
      // Check if it's a character card and convert it
      if ('spec' in cardData && (cardData.spec === 'chara_card_v2' || cardData.spec === 'chara_card_v3')) {
        bookCard = this.convertCharacterCardToBookCard(cardData as CharacterCard);
      } else {
        bookCard = cardData as BookCard;
      }
      
      const bookId = Date.now().toString();
      const coverUri = await this.saveBookCover(bookId, imageUri);
      
      const newBook: StoredBook = {
        id: bookId,
        title: bookCard.data.title,
        card: bookCard,
        cover: coverUri,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      try {
        await this.appendBook(newBook);
        return newBook;
      } catch (saveError) {
        try { await FileReferenceStorage.deleteIfUnreferenced(coverUri, BOOK_IMAGES_DIR); } catch { /* preserve uncertain files */ }
        throw saveError;
      }
    } catch (error) {
      console.error('Error importing book from PNG:', error);
      throw error;
    }
  }

  // Initialize default book (optional)
  static async initializeDefaultBook(): Promise<void> {
    try {
      const books = await this.getAllBooks();
      if (books.length === 0) {
        const defaultBookCard: BookCard = {
          spec: 'interactive_book_v1',
          spec_version: '1.0',
          data: {
            title: 'Welcome to Interactive Stories',
            description: 'A sample interactive book to get you started with TinyTavern\'s storytelling features. You can import any character card PNG and convert it to an interactive book!',
            author: 'TinyTavern Team',
            genre: 'Tutorial',
            scenario: 'You are about to embark on an interactive storytelling adventure where your choices shape the narrative. Character cards can be imported and automatically converted to interactive books.',
            first_page: 'Welcome to the world of interactive storytelling! This book was created using the same format as character cards. Import any character PNG to create your own interactive adventure. What would you like to happen next?',
            tags: ['tutorial', 'welcome', 'interactive', 'character-conversion'],
            summary: 'An introductory book demonstrating how character cards can be converted to interactive stories.',
            creator_notes: 'This example shows how character card data (name→title, creator→author, first_mes→first_page) maps to book format.',
          },
        };

        await this.createBook({
          title: defaultBookCard.data.title,
          card: defaultBookCard,
          cover: 'default_book_asset',
        });
      }
    } catch (error) {
      console.error('Error initializing default book:', error);
    }
  }
}