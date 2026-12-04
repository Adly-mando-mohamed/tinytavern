import AsyncStorage from '@react-native-async-storage/async-storage';
import { ReplyFactoryService } from './replyFactory';

export interface ConversationQuestion {
  id: string;
  text: string;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  origin: 'built_in' | 'user_created' | 'legacy_migrated';
}

export class ConversationQuestionBankService {
  private static writeQueue: Promise<unknown> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation, operation);
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static readonly STORAGE_KEY = 'conversation_question_bank_v1';
  private static readonly LEGACY_IDS = /^reply_question_v4_\d+$/;
  private static readonly MIGRATION_VERSION_KEY = 'conversation_question_bank_migration_version';
  private static readonly MIGRATION_VERSION = '2';
  private static readonly DELETED_LEGACY_IDS_KEY = 'conversation_question_bank_deleted_legacy_ids_v1';

  private static async getDeletedLegacyIds(): Promise<Set<string>> {
    const raw = await AsyncStorage.getItem(this.DELETED_LEGACY_IDS_KEY);
    if (!raw) return new Set<string>();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.some(item => typeof item !== 'string')) {
      throw new Error('سجل حذف أسئلة المحادثة القديمة غير صالح.');
    }
    return new Set(parsed as string[]);
  }

  private static async mergeLegacyQuestions(
    existing: ConversationQuestion[],
    deletedIds: Set<string>
  ): Promise<ConversationQuestion[]> {
    const entries = await ReplyFactoryService.getEntries();
    const legacy = entries
      .flatMap(entry => entry.replies.map(reply => ({ entry, reply })))
      .filter(({ entry, reply }) =>
        typeof reply.text === 'string' && reply.text.trim().length > 0 &&
        !deletedIds.has(reply.id) && (
          this.LEGACY_IDS.test(reply.id) ||
          entry.normalizedTrigger === ReplyFactoryService.normalize('اسألني سؤال')
        )
      )
      .map(({ entry, reply }) => ({
        id: reply.id,
        text: reply.text,
        isEnabled: (entry.status === undefined || entry.status === 'approved') &&
          reply.isEnabled !== false && (reply.status === undefined || reply.status === 'approved'),
        createdAt: reply.createdAt,
        updatedAt: reply.createdAt,
        origin: reply.origin === 'built_in' ? 'built_in' as const
          : reply.origin === 'user_taught' || reply.origin === 'editor_created' ? 'user_created' as const
          : 'legacy_migrated' as const,
      }));

    const ids = new Set(existing.map(item => item.id));
    const normalizedTexts = new Set(existing.map(item => ReplyFactoryService.normalize(item.text)));
    const merged = [...existing];
    for (const question of legacy) {
      const normalized = ReplyFactoryService.normalize(question.text);
      if (ids.has(question.id) || normalizedTexts.has(normalized)) continue;
      ids.add(question.id);
      normalizedTexts.add(normalized);
      merged.push(question);
    }
    return merged;
  }

  private static async readQuestions(): Promise<ConversationQuestion[]> {
    const raw = await AsyncStorage.getItem(this.STORAGE_KEY);
    const deletedIds = await this.getDeletedLegacyIds();
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('بيانات بنك أسئلة المحادثة غير صالحة.');
      const original = parsed as ConversationQuestion[];
      let questions = original.filter(item => !deletedIds.has(item.id));
      const migrationVersion = await AsyncStorage.getItem(this.MIGRATION_VERSION_KEY);
      if (migrationVersion !== this.MIGRATION_VERSION) {
        questions = await this.mergeLegacyQuestions(questions, deletedIds);
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
        await AsyncStorage.setItem(this.MIGRATION_VERSION_KEY, this.MIGRATION_VERSION);
      } else if (questions.length !== original.length) {
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
      }
      return questions;
    }

    const initial = await this.mergeLegacyQuestions([], deletedIds);
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(initial));
    await AsyncStorage.setItem(this.MIGRATION_VERSION_KEY, this.MIGRATION_VERSION);
    return initial;
  }

  static async getQuestions(): Promise<ConversationQuestion[]> {
    return this.enqueue(() => this.readQuestions());
  }

  static async addQuestion(text: string): Promise<ConversationQuestion> {
    return this.enqueue(async () => {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('اكتب السؤال الأول.');
    const questions = await this.readQuestions();
    if (questions.some(item => ReplyFactoryService.normalize(item.text) === ReplyFactoryService.normalize(clean))) {
      throw new Error('السؤال ده موجود بالفعل.');
    }
    const now = new Date().toISOString();
    const question: ConversationQuestion = {
      id: 'conversation_question_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      text: clean,
      isEnabled: true,
      createdAt: now,
      updatedAt: now,
      origin: 'user_created',
    };
    questions.push(question);
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
    return question;
  
    });
  }

  static async updateQuestion(id: string, text: string): Promise<void> {
    return this.enqueue(async () => {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('السؤال لا يمكن أن يكون فارغًا.');
    const questions = await this.readQuestions();
    if (questions.some(item => item.id !== id && ReplyFactoryService.normalize(item.text) === ReplyFactoryService.normalize(clean))) {
      throw new Error('فيه سؤال تاني بنفس الصياغة تقريبًا.');
    }
    const index = questions.findIndex(item => item.id === id);
    if (index < 0) throw new Error('السؤال المطلوب غير موجود.');
    questions[index] = { ...questions[index], text: clean, updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
  
    });
  }

  static async setEnabled(id: string, isEnabled: boolean): Promise<void> {
    return this.enqueue(async () => {
    const questions = await this.readQuestions();
    const index = questions.findIndex(item => item.id === id);
    if (index < 0) throw new Error('السؤال المطلوب غير موجود.');
    questions[index] = { ...questions[index], isEnabled, updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
  
    });
  }

  static async deleteQuestion(id: string): Promise<void> {
    return this.enqueue(async () => {
    const questions = await this.readQuestions();
    if (!id.startsWith('conversation_question_')) {
      const deletedIds = await this.getDeletedLegacyIds();
      deletedIds.add(id);
      await AsyncStorage.setItem(this.DELETED_LEGACY_IDS_KEY, JSON.stringify(Array.from(deletedIds)));
    }
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions.filter(item => item.id !== id)));
  
    });
  }

  static async getRandomQuestion(): Promise<ConversationQuestion | null> {
    return this.enqueue(async () => {
      const enabled = (await this.readQuestions()).filter(item => item.isEnabled);
      if (!enabled.length) return null;
      return enabled[Math.floor(Math.random() * enabled.length)];
    });
  }
}
