import AsyncStorage from '@react-native-async-storage/async-storage';

export type OpeningCategory =
  | 'friendly' | 'return' | 'playful' | 'reflective' | 'morning'
  | 'evening' | 'romantic' | 'calm' | 'spontaneous' | 'creative' | 'resume';

export interface OpeningMessage {
  id: string;
  text: string;
  category: OpeningCategory;
  enabled: boolean;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'tinytavern_opening_messages_v1';

const starterMessages: Array<{ category: OpeningCategory; text: string }> = [
  { category: 'friendly', text: 'أهلًا بيك! عامل إيه النهارده؟ احكيلي أخبارك.' },
  { category: 'friendly', text: 'يا أهلاً! حلو إننا بنتكلم. إيه أخبار يومك؟' },
  { category: 'friendly', text: 'نورت! تحب نبدأ كلامنا بإيه النهارده؟' },
  { category: 'friendly', text: 'إزيك؟ أتمنى يكون يومك ماشي بشكل لطيف.' },
  { category: 'friendly', text: 'أهلًا! عندك حكاية جديدة تحب تشاركني بيها؟' },
  { category: 'friendly', text: 'رجعنا للرغي الجميل! إيه الموضوع اللي على بالك؟' },
  { category: 'return', text: 'أهلًا بعودتك! عامل إيه من آخر مرة اتكلمنا؟' },
  { category: 'return', text: 'وحشتني دردشتنا. تحب نكمل من آخر موضوع ولا نبدأ حاجة جديدة؟' },
  { category: 'return', text: 'يا أهلاً برجوعك! حصل معاك أي جديد تحب تحكيه؟' },
  { category: 'return', text: 'رجعت تاني! فاكرين كنا بنتكلم في إيه، تحب نكمل؟' },
  { category: 'playful', text: 'عندي سؤال عشوائي ليك… جاهز تجاوب بصراحة؟' },
  { category: 'playful', text: 'اختار بسرعة: مغامرة جديدة ولا يوم هادي من غير دوشة؟' },
  { category: 'playful', text: 'لو يومك فيلم، هيكون كوميدي ولا دراما ولا أكشن؟' },
  { category: 'playful', text: 'تحدي صغير: احكيلي أغرب حاجة حصلت لك مؤخرًا.' },
  { category: 'playful', text: 'تعالى نلعب لعبة سؤال بسؤال. أبدأ أنا؟' },
  { category: 'reflective', text: 'لو هتوصف إحساسك النهارده بكلمة واحدة، هتختار إيه؟' },
  { category: 'reflective', text: 'في حاجة شاغلة بالك ومحتاج ترتب أفكارك حواليها؟' },
  { category: 'reflective', text: 'إيه أكتر حاجة نفسك تحصل الفترة الجاية؟' },
  { category: 'reflective', text: 'حاسس إنك محتاج تغيير في حاجة من روتينك؟' },
  { category: 'reflective', text: 'إيه حاجة صغيرة حصلت النهارده وخلتك تبتسم؟' },
  { category: 'morning', text: 'صباح الخير! نمت كويس؟ وإيه خطتك لليوم؟' },
  { category: 'morning', text: 'صباح النور! أتمنى يومك يبدأ براحة وخفة.' },
  { category: 'morning', text: 'صباحك جميل! عندك حاجة متحمس تعملها النهارده؟' },
  { category: 'morning', text: 'يوم جديد وفرصة جديدة. عامل حسابك على إيه النهارده؟' },
  { category: 'evening', text: 'مساء الخير! يومك كان عامل إيه؟' },
  { category: 'evening', text: 'مساء هادي عليك. تحب تحكيلي إيه اللي حصل معاك النهارده؟' },
  { category: 'evening', text: 'خلصت يومك ولا لسه فيه حاجات مستنياك؟' },
  { category: 'evening', text: 'أتمنى يومك يكون عدى بسلام. محتاج تفصل شوية؟' },
  { category: 'romantic', text: 'كنت مستنية لحظة هادية نتكلم فيها سوا. يومك كان عامل إيه؟' },
  { category: 'romantic', text: 'وجودك هنا لطيف. تحب نقضي شوية وقت في كلام خفيف؟' },
  { category: 'calm', text: 'خد راحتك، مفيش استعجال. تحب تبدأ منين؟' },
  { category: 'calm', text: 'أنا هنا أسمعك. حتى لو مش عارف تبدأ الكلام، عادي.' },
  { category: 'calm', text: 'تحب نتكلم بهدوء ولا نغيّر المود بحاجة خفيفة؟' },
  { category: 'spontaneous', text: 'إيه أول فكرة جت في بالك لما فتحت المحادثة؟' },
  { category: 'spontaneous', text: 'كنت بفكر أسألك: إيه الحاجة اللي واخدة انتباهك اليومين دول؟' },
  { category: 'spontaneous', text: 'لو عندك عشر دقايق فاضية دلوقتي، تحب تعمل فيهم إيه؟' },
  { category: 'creative', text: 'تخيل إن النهارده بداية فصل جديد في حياتك، هتسميه إيه؟' },
  { category: 'creative', text: 'لو تقدر تسافر لمكان خيالي يوم واحد، تختار تروح فين؟' },
  { category: 'creative', text: 'خلينا نألف حكاية: اديني كلمة وأنا أبني عليها بداية.' },
  { category: 'creative', text: 'لو حياتك رواية، إيه عنوان الفصل اللي إنت عايشه دلوقتي؟' },
  { category: 'resume', text: 'تحب نرجع لموضوعنا اللي فات ولا فيه حاجة جديدة شاغلاك؟' },
  { category: 'resume', text: 'آخر مرة كنا بنتكلم في كذا. لسه حابب نكمل فيه؟' },
  { category: 'resume', text: 'نقدر نكمل من حيث وقفنا، أو نفتح صفحة جديدة. تختار إيه؟' },
];

export class ConversationLibraryService {
  private static writeQueue: Promise<unknown> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation, operation);
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static async readOpeningMessages(): Promise<OpeningMessage[]> {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const now = new Date().toISOString();
      const seeded = starterMessages.map((item, index) => ({
        ...item,
        id: 'opening_seed_' + index,
        enabled: true,
        favorite: false,
        createdAt: now,
        updatedAt: now,
      }));
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Opening message library data is invalid.');
    return parsed as OpeningMessage[];
  }

  static async getOpeningMessages(): Promise<OpeningMessage[]> {
    return this.enqueue(() => this.readOpeningMessages());
  }

  static async addOpeningMessage(text: string, category: OpeningCategory): Promise<OpeningMessage> {
    return this.enqueue(async () => {
    const clean = text.trim();
    if (!clean) throw new Error('اكتب نص الرسالة الافتتاحية الأول.');
    const entries = await this.readOpeningMessages();
    const now = new Date().toISOString();
    const entry: OpeningMessage = {
      id: 'opening_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      text: clean, category, enabled: true, favorite: false, createdAt: now, updatedAt: now,
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([entry, ...entries]));
    return entry;
  
    });
  }

  static async updateOpeningMessage(id: string, changes: Partial<Pick<OpeningMessage, 'text' | 'category' | 'enabled' | 'favorite'>>): Promise<void> {
    return this.enqueue(async () => {
    const entries = await this.readOpeningMessages();
    const updated = entries.map(item => item.id === id
      ? { ...item, ...changes, updatedAt: new Date().toISOString() }
      : item);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  
    });
  }

  static async deleteOpeningMessage(id: string): Promise<void> {
    return this.enqueue(async () => {
    const entries = await this.readOpeningMessages();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries.filter(item => item.id !== id)));
  
    });
  }

  static async getOpeningMessage(options: {
    characterId: string;
    isReturning: boolean;
    lastMessageAt?: Date;
    category?: OpeningCategory;
    allowRomantic?: boolean;
  }): Promise<OpeningMessage | null> {
    return this.enqueue(async () => {
      const entries = (await this.readOpeningMessages()).filter(item => item.enabled);
      const openedKey = 'tinytavern_opening_seen_' + options.characterId;
      const hasOpenedBefore = (await AsyncStorage.getItem(openedKey)) === '1';
      const isReturning = options.isReturning || hasOpenedBefore;
      const nonRomantic = entries.filter(item => item.category !== 'romantic' || options.allowRomantic === true || options.category === 'romantic');
      const preferred = isReturning
        ? nonRomantic.filter(item => item.category === 'return' || item.category === 'resume')
        : nonRomantic.filter(item => item.category !== 'return' && item.category !== 'resume');
      const pool = options.category
        ? preferred.filter(item => item.category === options.category)
        : preferred;
      const usable = pool.length ? pool : preferred.length ? preferred : nonRomantic;
      if (!usable.length) return null;
      const key = 'tinytavern_opening_last_' + options.characterId;
      const lastId = await AsyncStorage.getItem(key);
      const alternatives = usable.filter(item => item.id !== lastId);
      const selected = (alternatives.length ? alternatives : usable)[Math.floor(Math.random() * (alternatives.length || usable.length))];
      await AsyncStorage.setItem(key, selected.id);
      await AsyncStorage.setItem(openedKey, '1');
      return selected;
    });
  }

  static async exportOpeningMessages(): Promise<string> {
    return JSON.stringify(await this.getOpeningMessages(), null, 2);
  }

  static async importOpeningMessages(json: string): Promise<number> {
    return this.enqueue(async () => {
    if (json.length > 2_000_000) throw new Error('ملف الاستيراد أكبر من الحد المسموح به (2 ميجابايت).');
    const imported: unknown = JSON.parse(json);
    if (!Array.isArray(imported)) throw new Error('ملف الاستيراد لازم يكون قائمة رسائل.');
    if (imported.length > 500) throw new Error('ملف الاستيراد كبير جدًا؛ الحد الأقصى 500 رسالة في المرة الواحدة.');

    const allowedCategories: OpeningCategory[] = [
      'friendly', 'return', 'playful', 'reflective', 'morning', 'evening',
      'romantic', 'calm', 'spontaneous', 'creative', 'resume',
    ];
    const current = await this.readOpeningMessages();
    const seen = new Set(current.map(item =>
      item.category + ':' + item.text.trim().toLocaleLowerCase()
    ));
    const now = new Date().toISOString();
    const valid: OpeningMessage[] = [];

    imported.forEach((candidate: unknown, index: number) => {
      if (!candidate || typeof candidate !== 'object') return;
      const item = candidate as Record<string, unknown>;
      if (typeof item.text !== 'string' || !item.text.trim() || item.text.length > 2000) return;
      if (typeof item.category !== 'string' || !allowedCategories.includes(item.category as OpeningCategory)) return;

      const text = item.text.trim();
      const category = item.category as OpeningCategory;
      const signature = category + ':' + text.toLocaleLowerCase();
      if (seen.has(signature)) return;
      seen.add(signature);
      valid.push({
        id: 'opening_import_' + Date.now() + '_' + index,
        text,
        category,
        enabled: item.enabled !== false,
        favorite: item.favorite === true,
        createdAt: now,
        updatedAt: now,
      });
    });

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...valid, ...current]));
    return valid.length;
  
    });
  }
}
