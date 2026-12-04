import AsyncStorage from '@react-native-async-storage/async-storage';
import { ReplyFactoryService } from './replyFactory';

export interface TeachingQuestion {
  id: string;
  text: string;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  origin: 'built_in' | 'user_created';
}

export class TeachingQuestionBankService {
  private static writeQueue: Promise<unknown> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation, operation);
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static readonly STORAGE_KEY = 'teaching_question_bank_v1';
  private static readonly STARTER_QUESTIONS = [
    'ممكن تعلّمني أرد عليك إزاي لما تقول: «{{input}}»؟',
    'إيه الرد اللي تحب تسمعه مني على كلامك: «{{input}}»؟',
    'اكتبلي مثال للرد المناسب لما تقول: «{{input}}».',
    'تحب أرد عليك بإيه وبأي أسلوب لما تشاركني الكلام ده: «{{input}}»؟',
  ];

  private static async readQuestions(): Promise<TeachingQuestion[]> {
    const raw = await AsyncStorage.getItem(this.STORAGE_KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('بيانات بنك أسئلة التعليم غير صالحة.');
      return parsed as TeachingQuestion[];
    }

    const now = new Date().toISOString();
    const initial = this.STARTER_QUESTIONS.map((text, index): TeachingQuestion => ({
      id: 'teaching_question_builtin_' + index,
      text,
      isEnabled: true,
      createdAt: now,
      updatedAt: now,
      origin: 'built_in',
    }));
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  static async getQuestions(): Promise<TeachingQuestion[]> {
    return this.enqueue(() => this.readQuestions());
  }

  static async addQuestion(text: string): Promise<TeachingQuestion> {
    return this.enqueue(async () => {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('اكتب صياغة السؤال الأول.');
    if (!clean.includes('{{input}}')) throw new Error('أضف {{input}} في المكان اللي هتظهر فيه رسالة المستخدم.');
    const questions = await this.readQuestions();
    if (questions.some(item => ReplyFactoryService.normalize(item.text) === ReplyFactoryService.normalize(clean))) {
      throw new Error('صياغة السؤال دي موجودة بالفعل.');
    }
    const now = new Date().toISOString();
    const question: TeachingQuestion = {
      id: 'teaching_question_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      text: clean, isEnabled: true, createdAt: now, updatedAt: now, origin: 'user_created',
    };
    questions.push(question);
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions));
    return question;
  
    });
  }

  static async updateQuestion(id: string, text: string): Promise<void> {
    return this.enqueue(async () => {
    const clean = text.trim().replace(/\s+/g, ' ');
    if (!clean) throw new Error('صياغة السؤال لا يمكن أن تكون فارغة.');
    if (!clean.includes('{{input}}')) throw new Error('لازم تحتوي الصياغة على {{input}}.');
    const questions = await this.readQuestions();
    if (questions.some(item => item.id !== id && ReplyFactoryService.normalize(item.text) === ReplyFactoryService.normalize(clean))) {
      throw new Error('فيه صياغة تانية مطابقة تقريبًا.');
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
    await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(questions.filter(item => item.id !== id)));
  
    });
  }

  static async getRandomPrompt(input: string): Promise<string | null> {
    return this.enqueue(async () => {
      const enabled = (await this.readQuestions()).filter(item => item.isEnabled);
      if (!enabled.length) return null;
      const selected = enabled[Math.floor(Math.random() * enabled.length)];
      return selected.text.replace(/\{\{input\}\}/g, input.trim());
    });
  }
}
