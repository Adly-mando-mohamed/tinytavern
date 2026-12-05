import { Message, StoryContinuityState, StoredBook } from '../types';
import { BookStorageService } from './bookStorage';
import { StoryEngineService, StoryResearchHints } from './storyEngine';
import { StorageService } from '../utils/storage';

export class StoryPreparationService {
  static async prepare(
    bookId: string,
    hints: StoryResearchHints = {},
    source: 'local' | 'browser' = 'local',
    expectedAttemptId?: string
  ): Promise<StoredBook> {
    const initialBook = await BookStorageService.getBookById(bookId);
    if (!initialBook?.story) throw new Error('This book is not a newly created story.');

    const attemptId = expectedAttemptId || initialBook.story.attemptId || `attempt_${bookId}`;
    if (initialBook.story.attemptId && initialBook.story.attemptId !== attemptId) {
      throw new Error('Story preparation attempt is no longer current.');
    }
    const existingMessages = await StorageService.getMessages(bookId);
    const openingId = initialBook.story.openingMessageId || `story_opening_${bookId}`;
    let opening = existingMessages.find(message => message.id === openingId);

    if (initialBook.story.status === 'ready' && opening) return initialBook;

    const startedBook = await BookStorageService.updateStoryPreparationForAttempt(
      bookId,
      attemptId,
      {
        ...initialBook.story,
        status: 'researching',
        attemptId,
        openingMessageId: openingId,
        startedAt: initialBook.story.startedAt || new Date().toISOString(),
        lastErrorCode: undefined,
      }
    );
    if (!startedBook) throw new Error('Story preparation attempt was canceled or superseded.');

    try {
      if (!opening) {
        if (existingMessages.length > 0) {
          throw new Error('Existing story history has no authoritative opening scene.');
        }
        opening = StoryEngineService.composeOpening(initialBook, hints);
        opening.id = openingId;
        await StorageService.saveMessages([opening], bookId);
      }

      const latestBook = await BookStorageService.getBookById(bookId);
      if (!latestBook?.story || latestBook.story.attemptId !== attemptId) {
        throw new Error('Story preparation attempt is no longer current.');
      }

      const tone = StoryEngineService.classifyTone(latestBook.story.intention);
      const state: StoryContinuityState = {
        version: 1,
        sceneNumber: 1,
        tone,
        unresolvedHook: opening.content.slice(-240),
        updatedAt: new Date().toISOString(),
      };
      const readyBook = await BookStorageService.updateStoryPreparationForAttempt(
        bookId,
        attemptId,
        {
          ...latestBook.story,
          status: 'ready',
          openingMessageId: openingId,
          openingScene: opening.content,
          researchSource: source,
          preparedAt: new Date().toISOString(),
          lastErrorCode: undefined,
        },
        state
      );
      if (!readyBook) throw new Error('Story preparation was canceled or superseded.');
      return readyBook;
    } catch (error) {
      const latestBook = await BookStorageService.getBookById(bookId);
      if (latestBook?.story?.attemptId === attemptId) {
        await BookStorageService.updateStoryPreparationForAttempt(
          bookId,
          attemptId,
          {
            ...latestBook.story,
            status: 'needs_help',
            lastErrorCode: 'PREPARATION_FAILED',
          }
        );
      }
      throw error;
    }
  }

  static getOpeningMessage(book: StoredBook): Message | null {
    if (!book.story?.openingScene?.trim()) return null;
    return {
      id: book.story.openingMessageId || `story_opening_${book.id}`,
      role: 'assistant',
      content: book.story.openingScene,
      timestamp: book.story.preparedAt ? new Date(book.story.preparedAt) : new Date(),
    };
  }

  static async retry(bookId: string): Promise<StoredBook> {
    const book = await BookStorageService.getBookById(bookId);
    if (!book?.story) throw new Error('This book has no story preparation record.');
    const attemptId = `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const claimed = await BookStorageService.beginStoryPreparationAttempt(
      bookId,
      book.story.attemptId,
      {
        ...book.story,
        status: 'draft',
        attemptId,
        startedAt: undefined,
        preparedAt: undefined,
        lastErrorCode: undefined,
      }
    );
    if (!claimed) throw new Error('Story preparation attempt changed before retry could start.');
    return this.prepare(bookId, {}, 'local', attemptId);
  }
}
