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
  private static readonly STORAGE_KEY = 'conversation_question_bank_v1';
  private static readonly LEGACY_IDS = /^reply_question_v4_\d+$/;

  static async getQuestions(): Promise<ConversationQuestion[]> {
    const raw = await AsyncStorage.getItem(this.STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('بيانات بنك أسئلة المحادثة غير صالحة.');
      return parsed as ConversationQuestion[];
    }

    const entries = await ReplyFactoryService.getEntries();
    const legacy = entries
      .flatMap(entry => entry.replies.map(reply => ({ entry, reply })))
      .filter(({ entry, reply }) =>
        this.LEGACY_IDS.test(reply.id) ||
        entry.normalizedTrigger === ReplyFactoryService.normalize('اسألني سؤال')
      )
      .map(({ reply }) => ({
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
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(legacy));
    return legacy;
  }

  static async addQuestion(text: string): Promise<ConversationQuestion> {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('اكتب السؤال الأول.');
    const questions = await this.getQuestions();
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
  }

  static async updateQuestion(id: string, text: string): Promise<void> {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('السؤال لا يمكن أن يكون فارغًا.');
    const questions = await this.getQuestions();
    if (questions.some(item => item.id !== id && ReplyFactoryService.normalize(item.text) === ReplyFactoryService.normalize(clean))) {
      throw new Error('فيه سؤال تاني بنفس الصياغة تقريبًا.');
    }
    const index = questions.findIndex(item => item.id === id);
    if (index < 0) throw new Error('السؤال المطلوب غير موجود.');
    questions[index] = { ...questions[index], text: clean, updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
  }

  static async setEnabled(id: string, isEnabled: boolean): Promise<void> {
    const questions = await this.getQuestions();
    const index = questions.findIndex(item => item.id === id);
    if (index < 0) throw new Error('السؤال المطلوب غير موجود.');
    questions[index] = { ...questions[index], isEnabled, updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
  }

  static async deleteQuestion(id: string): Promise<void> {
    const questions = await this.getQuestions();
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions.filter(item => item.id !== id)));
  }

  static async getRandomQuestion(): Promise<ConversationQuestion | null> {
    const enabled = (await this.getQuestions()).filter(item => item.isEnabled);
    if (!enabled.length) return null;
    return enabled[Math.floor(Math.random() * enabled.length)];
  }
}
