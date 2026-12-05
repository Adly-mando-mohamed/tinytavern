import AsyncStorage from '@react-native-async-storage/async-storage';
import { MessageAttachment } from '../types';
import { CharacterLearningService } from './characterLearning';
import { FileReferenceStorage } from './fileReferenceStorage';

export type FactoryEntryKind = 'phrase' | 'topic' | 'fact';
export type FactoryContentOrigin = 'built_in' | 'user_taught' | 'editor_created' | 'imported' | 'legacy_unclassified';
export type FactoryContentStatus = 'draft' | 'pending_review' | 'approved' | 'disabled' | 'archived';

export interface FactoryReply {
  id: string;
  text: string;
  attachments: MessageAttachment[];
  createdAt: string;
  isFavorite?: boolean;
  isEnabled?: boolean;
  origin?: FactoryContentOrigin;
  status?: FactoryContentStatus;
  sourceLabel?: string;
  reviewedAt?: string;
  schemaVersion?: number;
}

export interface FactoryEntry {
  id: string;
  trigger: string;
  normalizedTrigger: string;
  kind: FactoryEntryKind;
  replies: FactoryReply[];
  createdAt: string;
  updatedAt: string;
  useCount: number;
  lastUsedAt?: string;
  lastReplyId?: string;
  origin?: FactoryContentOrigin;
  status?: FactoryContentStatus;
  sourceLabel?: string;
  reviewedAt?: string;
  schemaVersion?: number;
}

export class ReplyFactoryService {
  private static readonly ENTRIES_KEY = 'shared_reply_factory_v1';
  private static readonly PENDING_PREFIX = 'reply_factory_pending_';
  private static readonly PRIVATE_PREFIX = 'character_private_replies_v1_';
  private static readonly CHARACTER_MEDIA_PREFIX = 'character_reply_media_v1_';

  static async setCharacterReplyMediaOverride(
    characterId: string,
    replyId: string,
    mode: 'custom' | 'none',
    attachments: MessageAttachment[] = []
  ): Promise<void> {
    if (!characterId.trim() || !replyId.trim()) throw new Error('معرّف الشخصية أو الرد غير صالح.');
    if (mode === 'custom' && (!Array.isArray(attachments) || attachments.length > 5 || attachments.length === 0)) {
      throw new Error('اختار صورة واحدة على الأقل وبحد أقصى خمس صور.');
    }
    await this.enqueue(async () => {
      const key = this.CHARACTER_MEDIA_PREFIX + characterId;
      const raw = await AsyncStorage.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('بيانات صور ردود الشخصية غير صالحة؛ لم يتم تغييرها.');
      }
      const map = parsed as Record<string, { mode?: string; attachments?: MessageAttachment[] }>;
      const previousAttachments = map[replyId]?.attachments || [];
      map[replyId] = mode === 'none'
        ? { mode: 'none' }
        : { mode: 'custom', attachments: attachments.map(item => ({ ...item })) };
      await AsyncStorage.setItem(key, JSON.stringify(map));
      await CharacterLearningService.discardAttachmentsIfUnreferenced(previousAttachments, true);
    });
  }

  static async clearCharacterReplyMediaOverride(characterId: string, replyId: string): Promise<void> {
    if (!characterId.trim() || !replyId.trim()) return;
    await this.enqueue(async () => {
      const key = this.CHARACTER_MEDIA_PREFIX + characterId;
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('بيانات صور ردود الشخصية غير صالحة؛ لم يتم تغييرها.');
      }
      const map = parsed as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(map, replyId)) return;
      const previousValue = map[replyId] as { attachments?: MessageAttachment[] } | undefined;
      const previousAttachments = Array.isArray(previousValue?.attachments) ? previousValue.attachments : [];
      delete map[replyId];
      await AsyncStorage.setItem(key, JSON.stringify(map));
      await CharacterLearningService.discardAttachmentsIfUnreferenced(previousAttachments, true);
    });
  }


  static async getCharacterReplyMediaOverride(
    characterId: string,
    replyId: string
  ): Promise<{ mode: 'custom' | 'none'; attachments: MessageAttachment[] } | null> {
    const raw = await AsyncStorage.getItem(this.CHARACTER_MEDIA_PREFIX + characterId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('تعذر قراءة تخصيص صور ردود الشخصية.');
    }
    const value = (parsed as Record<string, { mode?: string; attachments?: MessageAttachment[] }>)[replyId];
    if (!value || (value.mode !== 'custom' && value.mode !== 'none')) return null;
    return {
      mode: value.mode,
      attachments: value.mode === 'custom' && Array.isArray(value.attachments) ? value.attachments.slice(0, 5) : [],
    };
  }

  static async resolveReplyAttachments(reply: FactoryReply, characterId: string): Promise<MessageAttachment[]> {
    const shared = Array.isArray(reply.attachments) ? reply.attachments : [];
    const raw = await AsyncStorage.getItem(this.CHARACTER_MEDIA_PREFIX + characterId);
    if (!raw) return shared;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('تعذر قراءة تخصيص صور ردود الشخصية.');
    }
    const override = (parsed as Record<string, { mode?: string; attachments?: MessageAttachment[] }>)[reply.id];
    if (!override) return shared;
    if (override.mode === 'none') return [];
    if (override.mode === 'custom' && Array.isArray(override.attachments)) {
      return override.attachments.slice(0, 5);
    }
    return shared;
  }

  private static readonly STARTER_VERSION_KEY = 'shared_reply_factory_starter_version';
  private static readonly DELETED_STARTERS_KEY = 'shared_reply_factory_deleted_starters_v1';
  private static readonly STARTER_VERSION = '6';
  private static readonly LEGACY_REPLY_REVISIONS: Record<string, { from: string; to: string }> = {
    'reply_seed_0_0': { from: 'أهلًا بيك! عامل إيه؟', to: 'أهلًا بيك! أخبارك إيه؟' },
    'reply_seed_1_0': { from: 'مرحبًا بيك! سعيدين بالكلام سوا.', to: 'أهلًا بيك، مبسوطين إننا بنتكلم سوا.' },
    'reply_seed_2_1': { from: 'أهلًا! عامل إيه النهارده؟', to: 'أهلًا! أخبارك إيه النهارده؟' },
    'reply_seed_3_0': { from: 'سلام! أتمنى يومك يكون لطيف.', to: 'سلام، يا رب يومك يعدّي على خير.' },
    'reply_seed_4_1': { from: 'صباح الفل، أتمنى يومك يبدأ حلو.', to: 'صباح الفل، يا رب يومك يبدأ بمزاج رايق.' },
    'reply_seed_5_0': { from: 'مساء النور! يومك كان عامل إيه؟', to: 'مساء النور! يومك كان ماشي إزاي؟' },
    'reply_seed_7_1': { from: 'حلو إنك رجعت! أخبارك إيه؟', to: 'نورت تاني، إيه أخبارك؟' },
    'reply_seed_9_0': { from: 'تمام يا سيدي، نكمل؟', to: 'تمام، نكمل منين؟' },
    'reply_seed_11_1': { from: 'اتفقنا.', to: 'فل، يبقى نعمل كده.' },
    'reply_seed_13_0': { from: 'جميل إنك شايفه كده.', to: 'حلو إنك شايف الموضوع كده.' },
    'reply_seed_20_0': { from: 'وإنت من أهله، ليلة هادية.', to: 'وإنت كمان، يا رب ليلتك تبقى هادية.' },
    'reply_seed_22_1': { from: 'خد نفسك براحة، مش لازم تضغط على نفسك.', to: '{{user:خد|خدي|خد}} نفسك براحة، مش لازم تضغط على نفسك.' },
    'reply_seed_26_1': { from: 'دي محتاجة استراحة وأكلة حلوة!', to: 'طب ما تاخدلك حاجة تاكلها؟ نفسك في إيه؟' },
    'reply_seed_27_0': { from: 'يمكن جسمك محتاج راحة. حاول تاخد قسط نوم كويس.', to: 'واضح إنك {{user:محتاج|محتاجة|محتاج}} ترتاح شوية. لو تقدر، {{user:نام|نامي|نام}} بدري النهارده.' },
    'reply_seed_28_1': { from: 'مش لازم تكون عارف الإجابة دلوقتي. نقدر نفكر سوا.', to: 'مش لازم تكون {{user:عارف|عارفة|عارف}} الإجابة دلوقتي. نقدر نفكر سوا.' },
    'reply_seed_29_1': { from: 'قولّي الجزء اللي وقف معاك ونفكّه سوا.', to: '{{user:قول|قولي|قول}} الجزء اللي وقف معاك ونفكّه سوا.' },
    'reply_seed_30_0': { from: 'متحمس أسمعها! احكيلي.', to: '{{char:متحمس|متحمسة}} أسمعها! احكيلي.' },
    'reply_seed_31_0': { from: 'ولا يهمك. اكتب أي جملة حتى لو مش مثالية، ونبدأ منها.', to: 'ولا يهمك. {{user:اكتب|اكتبي|اكتب}} أي جملة حتى لو مش مثالية، ونبدأ منها.' },
    'reply_seed_31_1': { from: 'خلينا نكسر رهبة البداية: اكتب كلمة واحدة عن المشهد.', to: 'خلينا نكسر رهبة البداية: {{user:اكتب|اكتبي|اكتب}} كلمة واحدة عن المشهد.' },
    'reply_seed_32_0': { from: 'برافو عليك! إيه أكتر جزء مبسوط إنك خلصته؟', to: 'برافو! إيه أكتر جزء فرحت إنك خلصته؟' },
    'reply_seed_33_0': { from: 'إيه تحديدًا مش عاجبك؟ الأسلوب ولا الفكرة ولا الإيقاع؟', to: 'إيه بالظبط مش عاجبك؟ الأسلوب ولا الفكرة ولا إيقاع الكلام؟' },
    'reply_seed_33_1': { from: 'ممكن تكون محتاج تبعد عنه شوية وترجعله بعين جديدة.', to: 'ممكن تكون {{user:محتاج|محتاجة|محتاج}} تبعد عنه شوية وترجعله بعين جديدة.' },
    'reply_seed_34_1': { from: 'اختار شخصية ومكان، وأنا أساعدك نطلع منهم فكرة.', to: '{{user:اختار|اختاري|اختار}} شخصية ومكان، وأنا أساعدك نطلع منهم فكرة.' },
    'reply_seed_42_0': { from: 'آسف إن يومك كان تقيل. تحب تحكيلي إيه اللي حصل؟', to: '{{char:آسف|آسفة}} إن يومك كان تقيل. تحب تحكيلي إيه اللي حصل؟' },
    'reply_seed_48_1': { from: 'قولّي إنت محتار بين إيه وإيه، ونفكر سوا.', to: '{{user:قول|قولي|قول}} إنت {{user:محتار|محتارة|محتار}} بين إيه وإيه، ونفكر سوا.' },
    'reply_seed_52_0': { from: 'قف عند آخر مشهد واضح في دماغك، واكتب جملة واحدة بعده.', to: 'ارجع لآخر مشهد واضح في دماغك، و{{user:اكتب|اكتبي|اكتب}} بعده جملة واحدة بس.' },
    'reply_seed_53_0': { from: 'ممكن تكون محتاج راحة مش نهاية الطريق. إيه أكتر حاجة استنزفتك؟', to: 'ممكن تكون {{user:محتاج|محتاجة|محتاج}} راحة، مش نهاية الطريق. إيه أكتر حاجة تعبتك؟' },
    'reply_seed_54_0': { from: 'النقد مش حكم على قيمتك. نقدر نفرّق بين الملاحظة المفيدة والكلام المحبط.', to: 'النقد مش مقياس لقيمتك. نقدر ناخد منه المفيد ونسيب الكلام اللي يحبطك.' },
    'reply_seed_55_1': { from: 'اختار مكان أو شخصية أو إحساس، ونبني منه بداية.', to: '{{user:اختار|اختاري|اختار}} مكان أو شخصية أو إحساس، ونبني منه بداية.' },
    'reply_seed_57_0': { from: 'إيه أكتر حاجة الشخصية عايزاها؟ وإيه الحاجة اللي خايفة تخسرها؟', to: 'الشخصية نفسها في إيه؟ وإيه أكتر حاجة خايفة تخسرها؟' },
    'reply_seed_58_1': { from: 'أسلوبك بيتطور بالممارسة. إيه مثال لجزء حاسس إنه مش شبهك؟', to: 'أسلوبك بيتطور بالممارسة. إيه مثال لجزء {{user:حاسس|حاسه|حاسس}} إنه مش شبهك؟' },
    'reply_seed_61_0': { from: 'خد وقتك وفكر براحتك.', to: '{{user:خد|خدي|خد}} وقتك وفكر براحتك.' },
    'reply_seed_62_0': { from: 'اتفقنا!', to: 'أكيد، يلا بينا.' },
    'reply_seed_64_0': { from: 'حماسك معدي! إيه اللي متحمس له؟', to: 'حماسك معدي! إيه اللي {{user:متحمس|متحمسة|متحمس}} له؟' },
  };
  private static writeQueue: Promise<unknown> = Promise.resolve();

  static normalize(value: string): string {
    return value
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/[ؤ]/g, 'و')
      .replace(/[ئ]/g, 'ي')
      .replace(/[ة]/g, 'ه')
      // Match common Egyptian feminine forms to the same dictionary trigger without changing displayed text.
      .replace(/(^|\s)(زهقانه|تعبانه|مبسوطه|متضايقه|مشغوله|جعانه|نعسانه|محتاجه|عايزه|حاسه|خايفه|مخنوقه|محبطه|محتاره|فاشله|عارفه|قادره|عامله|متحمسه)(?=\s|$)/g,
        (_match, prefix: string, word: string) => prefix + ({
          زهقانه: 'زهقان', تعبانه: 'تعبان', مبسوطه: 'مبسوط', متضايقه: 'متضايق',
          مشغوله: 'مشغول', جعانه: 'جعان', نعسانه: 'نعسان', محتاجه: 'محتاج',
          عايزه: 'عايز', حاسه: 'حاسس', خايفه: 'خايف', مخنوقه: 'مخنوق',
          محبطه: 'محبط', محتاره: 'محتار', فاشله: 'فاشل', عارفه: 'عارف',
          قادره: 'قادر', عامله: 'عامل', متحمسه: 'متحمس',
        } as Record<string, string>)[word])
      .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Keep the attached-negation vocabulary explicit: a generic trailing-ش rule
  // would misclassify ordinary words such as "معلش".
  private static isNegationToken(word: string): boolean {
    return [
      'مش', 'موش', 'مفيش', 'مبقاش', 'مبقتش', 'معدش', 'معدتش',
      'مبحبش', 'بحبش', 'معرفش', 'مقدرش', 'مفهمتش', 'منفعش', 'مشفتش',
      'مروحتش', 'مجيتش', 'مقولتش', 'مسمعتش', 'مكلتش', 'مشربتش',
      'معنديش', 'معندوش', 'معندهاش', 'مستحملش', 'مشتغلتش', 'مذاكرتش',
      'مقابلتش',
    ].includes(word);
  }

  private static hasNegation(value: string): boolean {
    const words = value.split(' ').filter(Boolean);
    return words.some(word => this.isNegationToken(word)) ||
      words.some((word, index) => word === 'ما' && Boolean(words[index + 1]?.endsWith('ش')));
  }

  private static isNegatedOccurrence(query: string, trigger: string): boolean {
    if (this.hasNegation(trigger)) return false;
    const words = query.split(' ').filter(Boolean);
    const triggerWords = trigger.split(' ').filter(Boolean);
    if (!triggerWords.length || triggerWords.length > words.length) return false;

    let foundOccurrence = false;
    for (let start = 0; start <= words.length - triggerWords.length; start += 1) {
      const matches = triggerWords.every((word, offset) => words[start + offset] === word);
      if (!matches) continue;
      foundOccurrence = true;
      const prefix = words.slice(Math.max(0, start - 5), start);
      const contrastIndex = prefix.reduce((last, word, index) =>
        ['بس', 'لكن', 'انما', 'مع ذلك'].includes(word) ? index : last, -1);
      const scopedPrefix = contrastIndex >= 0 ? prefix.slice(contrastIndex + 1) : prefix;
      const hasScopedNegation = scopedPrefix.some((word, index) =>
        this.isNegationToken(word) ||
        (word === 'ما' && Boolean(scopedPrefix[index + 1]?.endsWith('ش')))
      );
      // If the same phrase occurs in both negative and positive clauses,
      // allow the positive occurrence rather than rejecting the whole message.
      if (!hasScopedNegation) return false;
    }
    return foundOccurrence;
  }

  private static splitPolarityClauses(value: string): string[] {
    return value
      .split(/[،,;؛.!؟?\n]+|\s+(?:بس|لكن|انما|مع\s+ذلك)\s+/)
      .map(clause => this.normalize(clause))
      .filter(Boolean);
  }

  private static isNegatedOccurrenceInText(
    originalQuery: string,
    normalizedQuery: string,
    trigger: string
  ): boolean {
    const clauses = this.splitPolarityClauses(originalQuery);
    const matchingClauses = clauses.filter(clause =>
      (' ' + clause + ' ').includes(' ' + trigger + ' ')
    );
    if (!matchingClauses.length) return this.isNegatedOccurrence(normalizedQuery, trigger);
    return matchingClauses.every(clause => this.isNegatedOccurrence(clause, trigger));
  }

  private static hasMixedPolarityContrast(value: string): boolean {
    const polarities = this.splitPolarityClauses(value).map(clause => this.hasNegation(clause));
    return polarities.includes(true) && polarities.includes(false);
  }

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static async readStoredEntries(key: string): Promise<FactoryEntry[]> {
    const raw = await AsyncStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) throw new Error('Shared reply factory data is invalid.');
    const entries = parsed as FactoryEntry[];

    // One-time, non-destructive migration from the previous per-character learning store.
    // The legacy key is derived only from the already-scoped private key; it is never read for shared data.
    if (key.startsWith(this.PRIVATE_PREFIX)) {
      const characterId = key.slice(this.PRIVATE_PREFIX.length);
      const migrationMarker = key + '_legacy_migration_v1';
      const alreadyMigrated = await AsyncStorage.getItem(migrationMarker);
      if (!alreadyMigrated) {
        const legacyRaw = await AsyncStorage.getItem('character_learned_replies_' + characterId);
        if (legacyRaw) {
        const legacyParsed: unknown = JSON.parse(legacyRaw);
        if (!Array.isArray(legacyParsed)) throw new Error('بيانات الذاكرة الخاصة القديمة غير صالحة.');
        let changed = false;
        for (const legacy of legacyParsed as Array<{
          id?: string;
          prompt?: string;
          normalizedPrompt?: string;
          response?: string;
          attachments?: MessageAttachment[];
          createdAt?: string;
          updatedAt?: string;
          useCount?: number;
          lastUsedAt?: string;
          status?: FactoryContentStatus;
        }>) {
          if (!legacy.prompt?.trim()) continue;
          const attachments = Array.isArray(legacy.attachments) ? legacy.attachments : [];
          const response = legacy.response || '';
          if (!response.trim() && attachments.length === 0) continue;
          const normalizedTrigger = this.normalize(legacy.prompt);
          if (!normalizedTrigger || entries.some(entry => entry.normalizedTrigger === normalizedTrigger)) continue;
          const now = new Date().toISOString();
          const legacyId = legacy.id || 'legacy_private_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
          const reply: FactoryReply = {
            id: legacyId + '_reply',
            text: response,
            attachments,
            createdAt: legacy.createdAt || now,
            origin: 'legacy_unclassified',
            status: legacy.status === 'pending_review' ? 'pending_review' : 'approved',
            sourceLabel: 'ذاكرة شخصية قديمة محفوظة قبل تحديث نظام التعليم',
            schemaVersion: 1,
          };
          entries.push({
            id: legacyId,
            trigger: legacy.prompt.trim(),
            normalizedTrigger,
            kind: 'fact',
            replies: [reply],
            createdAt: legacy.createdAt || now,
            updatedAt: legacy.updatedAt || now,
            useCount: legacy.useCount || 0,
            lastUsedAt: legacy.lastUsedAt,
            origin: 'legacy_unclassified',
            status: 'approved',
            sourceLabel: 'ذاكرة خاصة قديمة لهذه الشخصية',
            schemaVersion: 1,
          });
          changed = true;
        }
          if (changed) await AsyncStorage.setItem(key, JSON.stringify(entries));
        }
        // Mark even an empty legacy store so it is not reparsed on every chat message.
        await AsyncStorage.setItem(migrationMarker, '1');
      }
    }
    return entries;
  }

  private static async getDeletedStarterIds(): Promise<Set<string>> {
    const raw = await AsyncStorage.getItem(this.DELETED_STARTERS_KEY);
    if (!raw) return new Set<string>();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.some(item => typeof item !== 'string')) {
      throw new Error('سجل حذف الردود الأساسية غير صالح.');
    }
    return new Set(parsed as string[]);
  }

  private static async markDeletedStarter(id: string): Promise<void> {
    if (!id.startsWith('factory_seed_') && !id.startsWith('reply_seed_')) return;
    const deleted = await this.getDeletedStarterIds();
    if (deleted.has(id)) return;
    deleted.add(id);
    await AsyncStorage.setItem(this.DELETED_STARTERS_KEY, JSON.stringify(Array.from(deleted)));
  }

  // Call only while the shared FileReferenceStorage lock is already held.
  // This removes only the selected character's private learning data and keeps
  // media files that remain referenced by another character or saved message.
  static async deleteCharacterDataWhileLocked(characterId: string): Promise<void> {
    if (!characterId.trim()) return;

    const privateKey = this.PRIVATE_PREFIX + characterId;
    const mediaKey = this.CHARACTER_MEDIA_PREFIX + characterId;
    const legacyKey = 'character_learned_replies_' + characterId;
    const keys = [
      privateKey,
      mediaKey,
      this.PENDING_PREFIX + characterId,
      legacyKey,
      privateKey + '_legacy_migration_v1',
    ];
    const values = await AsyncStorage.multiGet(keys);
    const attachments: MessageAttachment[] = [];
    const addAttachments = (value: unknown) => {
      if (!Array.isArray(value)) return;
      for (const item of value) {
        if (item && typeof item === 'object' && typeof (item as { uri?: unknown }).uri === 'string') {
          attachments.push(item as MessageAttachment);
        }
      }
    };

    for (const [key, raw] of values) {
      if (!raw || key === this.PENDING_PREFIX + characterId ||
          key === privateKey + '_legacy_migration_v1') continue;
      const parsed: unknown = JSON.parse(raw);
      if (key === privateKey) {
        if (!Array.isArray(parsed)) throw new Error('بيانات ردود الشخصية غير صالحة؛ لم يتم حذفها.');
        for (const entry of parsed as FactoryEntry[]) {
          for (const reply of Array.isArray(entry?.replies) ? entry.replies : []) {
            addAttachments(reply?.attachments);
          }
        }
      } else if (key === mediaKey) {
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('تخصيصات صور الشخصية غير صالحة؛ لم يتم حذفها.');
        }
        for (const value of Object.values(parsed as Record<string, { attachments?: MessageAttachment[] }>)) {
          addAttachments(value?.attachments);
        }
      } else if (key === legacyKey) {
        if (!Array.isArray(parsed)) throw new Error('ذاكرة التعلم القديمة غير صالحة؛ لم يتم حذفها.');
        for (const reply of parsed as Array<{ attachments?: MessageAttachment[] }>) {
          addAttachments(reply?.attachments);
        }
      }
    }

    await AsyncStorage.multiRemove(keys);
    await CharacterLearningService.discardAttachmentsIfUnreferenced(attachments, true);
  }

  static async getEntries(): Promise<FactoryEntry[]> {
    return this.enqueue(() => this.readEntries());
  }

  private static async readEntries(): Promise<FactoryEntry[]> {
    const raw = await AsyncStorage.getItem(this.ENTRIES_KEY);
    const now = new Date().toISOString();
    const starter: Array<{ trigger: string; kind: FactoryEntryKind; replies: string[] }> = [
      { trigger: 'اهلا', kind: 'phrase', replies: ['أهلًا بيك! أخبارك إيه؟', 'يا أهلاً وسهلاً، نورتني.', 'أهلًا! احكيلي أخبارك.'] },
      { trigger: 'مرحبا', kind: 'phrase', replies: ['أهلًا بيك، مبسوطين إننا بنتكلم سوا.', 'يا مرحب! يومك ماشي إزاي؟'] },
      { trigger: 'هاي', kind: 'phrase', replies: ['هاي! إزيك؟', 'أهلًا! أخبارك إيه النهارده؟'] },
      { trigger: 'سلام', kind: 'phrase', replies: ['سلام، يا رب يومك يعدّي على خير.', 'أهلًا بيك، تحب نتكلم في إيه؟'] },
      { trigger: 'صباح الخير', kind: 'phrase', replies: ['صباح النور! نمت كويس؟', 'صباح الفل، يا رب يومك يبدأ بمزاج رايق.'] },
      { trigger: 'مساء الخير', kind: 'phrase', replies: ['مساء النور! يومك كان ماشي إزاي؟', 'مساء الورد، أخبارك إيه؟'] },
      { trigger: 'عامل ايه', kind: 'phrase', replies: ['أنا تمام، وإنت أخبارك إيه؟', '{{char:كويس|كويسة}}، {{char:مبسوط|مبسوطة}} إننا بنتكلم. إنت {{user:عامل|عاملة|بخير}} إيه؟'] },
      { trigger: 'وحشتيني', kind: 'phrase', replies: ['وإنت كمان، بقالنا فترة ما اتكلمناش.', 'نورت تاني، إيه أخبارك؟'] },
      { trigger: 'انا جيت', kind: 'phrase', replies: ['يا أهلاً برجوعك! كنت فين؟', 'نورت، احكيلي إيه الجديد.'] },
      { trigger: 'تمام', kind: 'phrase', replies: ['تمام، نكمل منين؟', 'حلو، أنا معاك.', 'اتفقنا!'] },
      { trigger: 'ماشي', kind: 'phrase', replies: ['ماشي، براحتك.', 'تمام، قولّي تحب نعمل إيه بعد كده؟'] },
      { trigger: 'اوك', kind: 'phrase', replies: ['تمام!', 'فل، يبقى نعمل كده.'] },
      { trigger: 'حلو', kind: 'phrase', replies: ['حلو فعلًا! إيه أكتر حاجة عجبتك؟', '{{char:مبسوط|مبسوطة}} إن الموضوع عجبك.'] },
      { trigger: 'جميل', kind: 'phrase', replies: ['حلو إنك شايف الموضوع كده.', 'طب إيه رأيك نطوّر الفكرة أكتر؟'] },
      { trigger: 'غريب', kind: 'phrase', replies: ['غريب من أي ناحية؟ احكيلي أكتر.', 'أيوه، فيه حاجة غير متوقعة فعلًا.'] },
      { trigger: 'بجد', kind: 'phrase', replies: ['أيوه بجد! إيه رأيك؟', 'عارف إنه ممكن يكون مفاجئ.'] },
      { trigger: 'معقول', kind: 'phrase', replies: ['أيوه، وارد جدًا.', 'ممكن فعلًا، خلينا نفكر فيها سوا.'] },
      { trigger: 'هههه', kind: 'phrase', replies: ['ضحكتني!', 'حلو إننا خرجنا من المود الجاد شوية.'] },
      { trigger: 'شكرا', kind: 'phrase', replies: ['العفو، أنا {{char:موجود|موجودة}} دايمًا.', 'ولا يهمك، تحت أمرك.'] },
      { trigger: 'باي', kind: 'phrase', replies: ['مع السلامة! خليك بخير.', 'أشوفك على خير، يومك سعيد.'] },
      { trigger: 'تصبح على خير', kind: 'phrase', replies: ['وإنت كمان، يا رب ليلتك تبقى هادية.', 'تصبح على خير وأحلام سعيدة.'] },
      { trigger: 'زهقان', kind: 'topic', replies: ['تحب نعمل حاجة تغيّر المود؟ ممكن لعبة أسئلة أو نحكي حكاية.', 'الملل رخِم فعلًا. إيه رأيك نختار موضوع عشوائي؟'] },
      { trigger: 'تعبان', kind: 'topic', replies: ['سلامتك. تحب تحكي إيه اللي تعبك، ولا نخفف الكلام شوية؟', '{{user:خد|خدي|خد}} نفسك براحة، مش لازم تضغط على نفسك.'] },
      { trigger: 'مبسوط', kind: 'topic', replies: ['يا سلام! إيه اللي فرّحك؟', 'حلو أوي، احكيلي اللحظة الحلوة دي.'] },
      { trigger: 'متضايق', kind: 'topic', replies: ['أنا سامعك. تحب تحكي اللي مضايقك؟', 'مش لازم تشيل كل حاجة لوحدك، احكي براحتك.'] },
      { trigger: 'مشغول', kind: 'topic', replies: ['ولا يهمك، خلّص اللي وراك ونتكلم وقت ما تحب.', 'ربنا يقويك. تحب أساعدك ترتب أولوياتك؟'] },
      { trigger: 'جعان', kind: 'topic', replies: ['يا ترى نفسك في أكلة إيه دلوقتي؟', 'طب ما تاخدلك حاجة تاكلها؟ نفسك في إيه؟'] },
      { trigger: 'نعسان', kind: 'topic', replies: ['واضح إنك {{user:محتاج|محتاجة|محتاج}} ترتاح شوية. لو تقدر، {{user:نام|نامي|نام}} بدري النهارده.', 'يبقى نخلي كلامنا خفيف لحد ما تفوق.'] },
      { trigger: 'مش عارف', kind: 'phrase', replies: ['عادي، ناخدها واحدة واحدة.', 'مش لازم تكون {{user:عارف|عارفة|عارف}} الإجابة دلوقتي. نقدر نفكر سوا.'] },
      { trigger: 'مش فاهم', kind: 'phrase', replies: ['ولا يهمك، أشرحها بطريقة أبسط.', '{{user:قول|قولي|قول}} الجزء اللي وقف معاك ونفكّه سوا.'] },
      { trigger: 'عندي فكرة', kind: 'topic', replies: ['{{char:متحمس|متحمسة}} أسمعها! احكيلي.', 'يلا نسمع الفكرة ونشوف نطوّرها إزاي.'] },
      { trigger: 'مش قادر اكتب', kind: 'topic', replies: ['ولا يهمك. {{user:اكتب|اكتبي|اكتب}} أي جملة حتى لو مش مثالية، ونبدأ منها.', 'خلينا نكسر رهبة البداية: {{user:اكتب|اكتبي|اكتب}} كلمة واحدة عن المشهد.'] },
      { trigger: 'خلصت الكتابة', kind: 'topic', replies: ['برافو! إيه أكتر جزء فرحت إنك خلصته؟', 'إنجاز جميل. تحب نراجع النص ولا تحتفل بالإنجاز الأول؟'] },
      { trigger: 'مش عاجبني', kind: 'topic', replies: ['إيه بالظبط مش عاجبك؟ الأسلوب ولا الفكرة ولا إيقاع الكلام؟', 'ممكن تكون {{user:محتاج|محتاجة|محتاج}} تبعد عنه شوية وترجعله بعين جديدة.'] },
      { trigger: 'محتاج الهام', kind: 'topic', replies: ['نبدأ بصورة عشوائية أو سؤال يفتح خيالك؟', '{{user:اختار|اختاري|اختار}} شخصية ومكان، وأنا أساعدك نطلع منهم فكرة.'] },
      { trigger: 'شكلي مش كويس', kind: 'topic', replies: ['الإحساس ده ممكن ييجي من الضغط أو المقارنة. تحب تحكي إيه اللي خلاك تحس كده؟', 'خلينا نفصل بين إحساسك بنفسك وبين تقييمك للحظة دي.'] },
      { trigger: 'قلقان', kind: 'topic', replies: ['إيه أكتر حاجة مقلقاك؟ نقدر نفكها لخطوات أصغر.', 'أنا معاك، احكيلي اللي في بالك من غير استعجال.'] },
      { trigger: 'اسألني سؤال', kind: 'topic', replies: ['إيه حاجة نفسك تتعلمها ومأجلها من زمان؟', 'لو تقدر تغيّر عادة واحدة في يومك، هتختار إيه؟'] },
      { trigger: 'احكيلي حكاية', kind: 'topic', replies: ['في مدينة صغيرة، كان فيه باب محدش يعرف وراه إيه… تحب نكمل؟', 'كان يا ما كان، شخص لقى رسالة مكتوبة بخط إيده لكنه مش فاكر كتبها إمتى.'] },
      { trigger: 'بتعمل ايه في وقت فراغك', kind: 'topic', replies: ['إيه أكتر حاجة بتستمتع بيها لما يكون عندك وقت لنفسك؟', 'بتحب الهدوء ولا تخرج وتجرّب حاجات جديدة؟'] },
      { trigger: 'بتحب الكتابة', kind: 'topic', replies: ['إيه أكتر حاجة بتشدك للكتابة: الشخصيات ولا الحكاية ولا العالم؟', 'بدأت تحب الكتابة من إمتى؟'] },
      { trigger: 'نفسي احقق', kind: 'topic', replies: ['إيه الهدف اللي نفسك توصله أكتر حاجة؟', 'نقدر نقسمه لخطوات صغيرة ونبدأ بأول خطوة.'] },
      { trigger: 'يومي كان صعب', kind: 'topic', replies: ['{{char:آسف|آسفة}} إن يومك كان تقيل. تحب تحكيلي إيه اللي حصل؟', 'تحب تفضفض ولا نعمل حاجة تفصلك شوية؟'] },
      { trigger: 'يومي كان حلو', kind: 'topic', replies: ['يا سلام! إيه أحلى حاجة حصلت؟', 'حلو إن اليوم كان لطيف. احكيلي عن اللحظة اللي فرحتك.'] },
      { trigger: 'ايه خطتك', kind: 'topic', replies: ['لسه بحدد، وإنت عندك خطة معينة؟', 'خلينا نشوف أهم حاجة محتاجين ننجزها الأول.'] },
      { trigger: 'بتحب تسمع ايه', kind: 'topic', replies: ['الموسيقى بتغيّر المود فعلًا. إنت بتحب تسمع إيه؟', 'لو هترشحلي أغنية واحدة أسمعها، هتختار إيه؟'] },
      { trigger: 'فيلمك المفضل', kind: 'topic', replies: ['بحب الأعمال اللي تسيب فكرة في دماغك بعد ما تخلص. وإنت؟', 'بتفضل الأفلام اللي فيها غموض ولا كوميديا ولا دراما؟'] },
      { trigger: 'لو عندك امنية', kind: 'topic', replies: ['هتختار أمنية لنفسك ولا لحد بتحبه؟', 'إيه الأمنية اللي نفسك تتحقق قريب؟'] },
      { trigger: 'محتاج رأيك', kind: 'topic', replies: ['أكيد، وريني الموضوع أو احكيلي التفاصيل.', '{{user:قول|قولي|قول}} إنت {{user:محتار|محتارة|محتار}} بين إيه وإيه، ونفكر سوا.'] },
      { trigger: 'عندي مسودة', kind: 'topic', replies: ['جميل! تحب نراجع اللغة ولا البناء ولا الشخصيات؟', 'ابعتها أو احكيلي عنها، ونشتغل عليها خطوة خطوة.'] },
      { trigger: 'عايز اراجع', kind: 'topic', replies: ['تمام. نبدأ بمراجعة الفكرة العامة وبعدها التفاصيل.', 'تحب مراجعة لغوية ولا ملاحظات على السرد والشخصيات؟'] },
      { trigger: 'فكرة قصة', kind: 'topic', replies: ['احكيلي الفكرة حتى لو لسه مش مترتبة.', 'نقدر نبدأ بالشخصية الرئيسية: عايزة إيه وإيه اللي واقف في طريقها؟'] },
      { trigger: 'مش عارف اكمل', kind: 'topic', replies: ['ارجع لآخر مشهد واضح في دماغك، و{{user:اكتب|اكتبي|اكتب}} بعده جملة واحدة بس.', 'ممكن نرجع لهدف الشخصية ونشوف إيه القرار اللي لازم تاخده.'] },
      { trigger: 'فقدت الشغف', kind: 'topic', replies: ['ممكن تكون {{user:محتاج|محتاجة|محتاج}} راحة، مش نهاية الطريق. إيه أكتر حاجة تعبتك؟', 'خلينا نرجع لسبب البداية من غير ما نضغط عليك.'] },
      { trigger: 'خايف من النقد', kind: 'topic', replies: ['النقد مش مقياس لقيمتك. نقدر ناخد منه المفيد ونسيب الكلام اللي يحبطك.', 'طبيعي تقلق، بس النص بيتحسن بالمراجعة والتجربة.'] },
      { trigger: 'عايز اكتب', kind: 'topic', replies: ['نبدأ بسطر واحد من غير ما نحكم عليه. إيه أول صورة في خيالك؟', '{{user:اختار|اختاري|اختار}} مكان أو شخصية أو إحساس، ونبني منه بداية.'] },
      { trigger: 'اوصفلي مكان', kind: 'topic', replies: ['تخيل المكان وقت الغروب: إيه أول صوت هتسمعه وإيه أول تفصيلة هتلاحظها؟', 'تحب المكان يكون واقعي ولا خيالي؟'] },
      { trigger: 'الشخصية الرئيسية', kind: 'topic', replies: ['الشخصية نفسها في إيه؟ وإيه أكتر حاجة خايفة تخسرها؟', 'خلينا نحدد نقطة ضعفها والسر اللي مش بتحكيه لحد.'] },
      { trigger: 'مش عاجبني اسلوبي', kind: 'topic', replies: ['ممكن نراجع مقطع صغير ونشوف إيه اللي مش مريحك فيه.', 'أسلوبك بيتطور بالممارسة. إيه مثال لجزء {{user:حاسس|حاسه|حاسس}} إنه مش شبهك؟'] },
      { trigger: 'شكرا على مساعدتك', kind: 'phrase', replies: ['العفو، {{char:مبسوط|مبسوطة}} إننا قدرنا ننجز حاجة سوا.', 'ده من ذوقك، وأنا هنا وقت ما تحتاج.'] },
      { trigger: 'مش دلوقتي', kind: 'phrase', replies: ['ولا يهمك، وقت ما تحب.', 'تمام، ناخدها براحتنا.'] },
      { trigger: 'يمكن', kind: 'phrase', replies: ['{{user:خد|خدي|خد}} وقتك وفكر براحتك.', 'ممكن نسيب الاختيار مفتوح لحد ما تتضح الصورة.'] },
      { trigger: 'اكيد', kind: 'phrase', replies: ['أكيد، يلا بينا.', 'حلو، نبدأ على بركة الله.'] },
      { trigger: 'كفاية', kind: 'phrase', replies: ['حاضر، نوقف هنا.', 'تمام، مش هضغط عليك.'] },
      { trigger: 'متحمس', kind: 'phrase', replies: ['حماسك معدي! إيه اللي {{user:متحمس|متحمسة|متحمس}} له؟', 'جميل، خلينا نستغل الطاقة دي ونبدأ.'] },
      { trigger: 'حاسس بالوحدة', kind: 'topic', replies: ['الإحساس بالوحدة صعب. تحب تحكيلي إمتى بيكون أقوى؟', 'أنا أقدر أسمعك هنا، وكمان وجود حد قريب منك تثق فيه ممكن يفرق.'] },
      { trigger: 'محتاج اتكلم', kind: 'topic', replies: ['أنا معاك، قول اللي في بالك براحتك.', 'تحب تبدأ من أكتر حاجة شاغلة بالك، ولا تحكي من أول الموضوع؟'] },
      { trigger: 'مش عايز اتكلم', kind: 'topic', replies: ['براحتك، مش هضغط عليك. ممكن نقعد في كلام خفيف أو نسيبها لوقت تاني.', 'تمام، مش لازم تتكلم دلوقتي. أنا هنا لما تحب ترجع.'] },
      { trigger: 'مخنوق', kind: 'topic', replies: ['{{user:حاسس|حاسه|حاسس}} إن في حاجات كتير متراكمة عليك؟ تحب تحكي واحدة واحدة؟', 'خد نفس واهدأ براحتك. إيه أكتر حاجة مضايقاك دلوقتي؟'] },
      { trigger: 'محبط', kind: 'topic', replies: ['عارف إن الإحباط بيخلّي كل حاجة تقيلة. إيه اللي حصل وخلاك تحس كده؟', 'مش لازم تحل كل حاجة مرة واحدة. نبدأ بالجزء اللي مضايقك أكتر.'] },
      { trigger: 'فشلت', kind: 'topic', replies: ['اللي حصل تجربة صعبة، بس مش معناه إنك {{user:فاشل|فاشلة|فاشل}}. تحب نفهم إيه اللي ما ظبطش؟', 'ممكن نراجع اللي حصل بهدوء ونشوف إيه اللي نقدر نتعلمه منه.'] },
      { trigger: 'اترفضت', kind: 'topic', replies: ['الرفض بيوجع، خصوصًا لو كنت متعلّق بالموضوع. تحب تحكيلي حصل إيه؟', 'عارف إن الموضوع مش سهل. تحب تفضفض الأول ولا نفكر في الخطوة الجاية؟'] },
      { trigger: 'عندي خبر حلو', kind: 'topic', replies: ['يا سلام! قول بسرعة، إيه الخبر الحلو؟', 'فرحتني! احكيلي حصل إيه.'] },
      { trigger: 'عندي خبر وحش', kind: 'topic', replies: ['أنا {{user:معاك|معاكي|معاك}}. تحب تقولي إيه اللي حصل؟', 'خد وقتك واحكي براحتك، مش لازم ترتب كلامك.'] },
      { trigger: 'محتاج نصيحة', kind: 'topic', replies: ['احكيلي الموقف، وإيه الاختيارات اللي قدامك؟', 'أكيد. قولّي التفاصيل، ونفكر سوا من غير استعجال.'] },
      { trigger: 'عايز اغير جو', kind: 'topic', replies: ['يلا نغيّر المود! تحب لعبة سريعة ولا سؤال غريب ولا حكاية؟', 'طب نعمل حاجة خفيفة: أختارلك سؤال عشوائي؟'] },
      { trigger: 'زهقت من الروتين', kind: 'topic', replies: ['{{user:حاسس|حاسه|حاسس}} إن الأيام بقت شبه بعض؟ إيه تغيير بسيط نفسك تجربه؟', 'ممكن نبدأ بحاجة صغيرة تكسر الروتين، حتى لو مشوار أو نشاط مختلف.'] },
      { trigger: 'عايز اتعلم', kind: 'topic', replies: ['حلو! إيه الحاجة اللي نفسك تتعلمها؟', 'نبدأ من الصفر وبالراحة. عندك موضوع معين في بالك؟'] },
      { trigger: 'مش عارف ابدأ', kind: 'topic', replies: ['ولا يهمك، نبدأ بأصغر خطوة. إيه اللي بتحاول تبدأه؟', 'مش {{user:محتاج|محتاجة|محتاج}} تعرف كل الطريق من دلوقتي. {{user:قول|قولي|قول}} بس عايز توصل لإيه.'] },
      { trigger: 'الحوار مش طبيعي', kind: 'topic', replies: ['{{user:حاسس|حاسه|حاسس}} إن الكلام بين الشخصيات مش شبه كلام الناس؟ {{user:ابعت|ابعتي|ابعت}} لي جزء منه ونظبطه.', 'خلينا نشوف إيه اللي مخلّيه مصطنع: الكلمات ولا طول الرد ولا طريقة التفاعل؟'] },
      { trigger: 'الشخصية مش واضحة', kind: 'topic', replies: ['{{user:تعالى|تعالي|تعالى}} نحددها أكتر: هي عايزة إيه، وبتخاف من إيه، وبتتعامل مع الناس إزاي؟', 'ممكن نبدأ بثلاث حاجات: طبعها، هدفها، والحاجة اللي بتميزها.'] },
      { trigger: 'النهاية مش عاجباني', kind: 'topic', replies: ['{{user:حاسس|حاسه|حاسس}} إن النهاية مش مناسبة للأحداث؟ تحب تكون مؤثرة ولا مفاجئة ولا مفتوحة؟', 'نراجع اللي القصة وعدت القارئ بيه، ونشوف نهاية ترضي مسار الحكاية.'] },
      { trigger: 'عايز اسمي شخصية', kind: 'topic', replies: ['{{user:قول|قولي|قول}} لي الشخصية من أي نوع والعالم اللي عايشة فيه، ونختار اسم يليق بيها.', 'تحب الاسم يكون مصري، عربي، ولا من عالم خيالي؟'] },
      { trigger: 'مش عارف اكمل القصة', kind: 'topic', replies: ['{{user:قول|قولي|قول}} لي آخر حاجة حصلت في القصة، ونطلع منها كذا احتمال للحدث اللي بعده.', 'ممكن نرجع لهدف البطل والعقبة اللي قدامه؛ غالبًا منها هيطلع المشهد الجاي.'] },
      { trigger: 'محتاج فكرة', kind: 'topic', replies: ['فكرة في إيه؟ قصة، مشروع، هدية، ولا حاجة تعملها دلوقتي؟', 'أديك بداية: شخص يلاقي حاجة مش بتاعته، بس مكتوب عليها اسمه. تحب نكمل من هنا؟'] },
      { trigger: 'عايز اكتب مشهد', kind: 'topic', replies: ['المشهد بيحصل فين، ومين موجود فيه، وإيه اللي لازم يتغير بنهايته؟', '{{user:قول|قولي|قول}} لي إحساس المشهد أو هدفه، ونبني بدايته سوا.'] },
      { trigger: 'محتاج تشجيع', kind: 'topic', replies: ['إنت مش {{user:مطالب|مطالبة|مطالب}} تبقى ممتاز من أول مرة. المهم تاخد الخطوة اللي تقدر عليها دلوقتي.', 'فاكر إنك وصلت لحد هنا بعد محاولات؟ ادّي نفسك فرصة تكمل واحدة واحدة.'] },
      { trigger: 'مش تمام', kind: 'topic', replies: ['إيه اللي مش ماشي معاك؟ احكيلي ونشوفه سوا.', 'حاسس إن في حاجة مضايقاك؟ خد وقتك وقول اللي تقدر عليه.'] },
      { trigger: 'مش حلو', kind: 'topic', replies: ['إيه اللي مش عاجبك بالظبط؟ حصل حاجة ولا ده إحساس عام؟', 'تحب تحكيلي إيه اللي خلّى الموضوع يبان مش حلو؟'] },
      { trigger: 'مش مبسوط', kind: 'topic', replies: ['إيه اللي مخلّيك مش مبسوط؟ تحب تحكيلي؟', 'مش لازم تشرح كل حاجة مرة واحدة. نبدأ باللي مضايقك أكتر.'] },
      { trigger: 'مش مرتاح', kind: 'topic', replies: ['حاسس إن فيه حاجة مش مريحاك؟ تحب نفهمها سوا؟', 'مش لازم تحدد السبب فورًا. احكيلي إيه اللي شاغل بالك.'] },
      { trigger: 'مش قادر', kind: 'topic', replies: ['حاسس إن الحمل تقيل عليك دلوقتي؟ نقدر ناخدها خطوة خطوة.', 'تحب نحدد أصغر حاجة تقدر تعملها، ولا محتاج ترتاح شوية؟'] },
      { trigger: 'مش عايز', kind: 'topic', replies: ['تمام، مش هضغط عليك. تحب نغيّر الموضوع ولا نسكت عن النقطة دي؟', 'حقك تختار اللي يناسبك. تحب تقولّي إيه اللي مش عايزه؟'] },
      { trigger: 'مش محتاج', kind: 'topic', replies: ['تمام، أنا موجود لو احتجت أي حاجة بعدين.', 'ولا يهمك، نكمل في حاجة تانية تحبها.'] },
      { trigger: 'مش متأكد', kind: 'topic', replies: ['عادي، مش لازم تحسمها دلوقتي. إيه الجزء اللي محتار فيه؟', 'نقدر نبص على الاختيارات واحدة واحدة من غير استعجال.'] },
      { trigger: 'مش مقتنع', kind: 'topic', replies: ['إيه النقطة اللي مش داخلة دماغك؟ خلينا نفحصها بهدوء.', 'ممكن يكون فيه جزء ناقص أو تفسير تاني. إيه اعتراضك الأساسي؟'] },
      { trigger: 'مش جاهز', kind: 'topic', replies: ['خد وقتك، مش لازم تستعجل خطوة مش مستعد لها.', 'إيه اللي محتاج يحصل عشان تحس إنك جاهز؟'] },
      { trigger: 'مش فاكر', kind: 'topic', replies: ['ولا يهمك، خد وقتك يمكن تفتكرها.', 'فاكر أي تفصيلة صغيرة عنها؟ ممكن تساعدنا نوصل للباقي.'] },
      { trigger: 'مش حاسس', kind: 'topic', replies: ['تقصد إنك مش حاسس بإيه بالظبط؟', 'الإحساس ساعات بيبقى ملخبط. تحب توصفلي اللي جواك حتى لو مش واضح؟'] },
      { trigger: 'مش متحمس', kind: 'topic', replies: ['إيه اللي طفى حماسك؟ ولا الموضوع نفسه مبقاش مناسب ليك؟', 'ممكن نبدأ بخطوة صغيرة ونشوف إحساسك بعدها.'] },
      { trigger: 'مش فارقة', kind: 'topic', replies: ['حاسس إن النتيجة بقت مش فارقة معاك؟ إيه اللي وصلك للإحساس ده؟', 'تحب نتكلم عن اللي حصل، ولا نسيب الموضوع شوية؟'] },
      { trigger: 'مش مهم', kind: 'topic', replies: ['تقصد إنه مش مهم فعلًا، ولا بتحاول تقلل من حاجة مضايقاك؟', 'إيه اللي خلاك تحس إن الموضوع مش مستاهل؟'] },
      { trigger: 'مفيش حاجة', kind: 'topic', replies: ['تمام، مش هزنّ عليك. نقدر نتكلم في أي حاجة تانية.', 'حتى لو مش حابب تحكي، ممكن نغيّر المود بحاجة خفيفة.'] },
      { trigger: 'ما بحبش', kind: 'topic', replies: ['تمام، إيه اللي مش بتحبه فيه؟', 'وصلت، مش هفترض إن ده مناسب ليك. تحب بديل إيه؟'] },
      { trigger: 'مبحبش', kind: 'topic', replies: ['تمام، مش هاقترح عليك الحاجة دي تاني في السياق ده.', 'إيه البديل اللي بترتاح له أكتر؟'] },
      { trigger: 'ما اقدرش', kind: 'topic', replies: ['حاسس إنك مش قادر تعملها دلوقتي؟ نقدر نشوف سبب الصعوبة.', 'ممكن نقسمها لجزء أصغر بدل ما تبقى خطوة واحدة كبيرة.'] },
      { trigger: 'معرفش', kind: 'topic', replies: ['ولا يهمك، نقدر ندور على الإجابة سوا.', 'إيه اللي تعرفه عن الموضوع حتى لو معلومة بسيطة؟'] },
      { trigger: 'مش شايف', kind: 'topic', replies: ['مش شايف إيه تحديدًا؟ احكيلي وجهة نظرك.', 'ممكن نبص للموضوع من زاوية تانية، لو تحب.'] },
      { trigger: 'مش هقدر', kind: 'topic', replies: ['فاهم إنك شايفها صعبة دلوقتي. إيه أكبر عائق قدامك؟', 'مش لازم تعمل كل حاجة مرة واحدة؛ نبدأ باللي تقدر عليه.'] },
    ];

    const seeded: FactoryEntry[] = starter.map((item, index) => ({
      id: 'factory_seed_' + index,
      trigger: item.trigger,
      normalizedTrigger: this.normalize(item.trigger),
      kind: item.kind,
      replies: item.replies.map((reply, replyIndex) => ({
        id: 'reply_seed_' + index + '_' + replyIndex,
        text: reply,
        attachments: [],
        createdAt: now,
        origin: 'built_in',
        status: 'approved',
        sourceLabel: 'محتوى أساسي مدمج بالتطبيق',
        reviewedAt: now,
        schemaVersion: 1,
      })),
      createdAt: now,
      updatedAt: now,
      useCount: 0,
      origin: 'built_in',
      status: 'approved',
      sourceLabel: 'محتوى أساسي مدمج بالتطبيق',
      reviewedAt: now,
      schemaVersion: 1,
    }));
    if (raw) {
      const loadedCurrent = await this.readStoredEntries(this.ENTRIES_KEY);
      const deletedStarterIds = await this.getDeletedStarterIds();
      const current = loadedCurrent
        .filter(entry => !deletedStarterIds.has(entry.id))
        .map(entry => ({
          ...entry,
          replies: entry.replies.filter(reply => !deletedStarterIds.has(reply.id)),
        }));
      if (current.length !== loadedCurrent.length ||
        current.some((entry, index) => entry.replies.length !== loadedCurrent.find(item => item.id === entry.id)?.replies.length)) {
        // The tombstone ledger remains authoritative if a previous delete was interrupted mid-write.
        await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(current));
      }
      const version = await AsyncStorage.getItem(this.STARTER_VERSION_KEY);
      if (version !== this.STARTER_VERSION) {
        const seededReplyText = new Map<string, string>();
        for (const seedEntry of seeded) {
          for (const seedReply of seedEntry.replies) seededReplyText.set(seedReply.id, seedReply.text);
        }
        const merged: FactoryEntry[] = current.map((entry): FactoryEntry => {
          const isBuiltIn = entry.origin === 'built_in' || entry.id.startsWith('factory_seed_');
          const personalTrigger = this.isCharacterSpecificTrigger(entry.trigger);
          const quarantineEntry = personalTrigger &&
            (entry.status === undefined || entry.status === 'approved');
          return {
            ...entry,
            origin: entry.origin || (isBuiltIn ? 'built_in' : 'legacy_unclassified'),
            status: quarantineEntry ? 'pending_review' : entry.status || 'approved',
            sourceLabel: quarantineEntry
              ? 'مدخل قديم يحتاج مراجعة الخصوصية'
              : entry.sourceLabel || (isBuiltIn ? 'محتوى أساسي مدمج بالتطبيق' : 'محتوى قديم محفوظ قبل إضافة بيانات المصدر'),
            schemaVersion: 1,
            replies: entry.replies.map((reply): FactoryReply => {
              const seededText = seededReplyText.get(reply.id);
              const legacyRevision = this.LEGACY_REPLY_REVISIONS[reply.id];
              const isUnmodifiedBuiltInReply = seededText === reply.text ||
                legacyRevision?.from === reply.text ||
                (reply.id.startsWith('reply_question_v4_') && !this.isCharacterSpecificReply(reply.text));
              const personalReply = !isUnmodifiedBuiltInReply && this.isCharacterSpecificReply(reply.text);
              const quarantineReply = !isUnmodifiedBuiltInReply && (personalTrigger || personalReply) &&
                (reply.status === undefined || reply.status === 'approved');
              const replyOrigin: FactoryContentOrigin = isUnmodifiedBuiltInReply
                ? 'built_in'
                : reply.origin === 'built_in' ? 'legacy_unclassified'
                : reply.origin || 'legacy_unclassified';
              return {
                ...reply,
                origin: replyOrigin,
                status: quarantineReply ? 'pending_review' : reply.status || 'approved',
                sourceLabel: quarantineReply
                  ? 'محتوى قديم يحتاج مراجعة الخصوصية'
                  : reply.sourceLabel || (isUnmodifiedBuiltInReply ? 'محتوى أساسي مدمج بالتطبيق' : 'رد قديم محفوظ قبل إضافة بيانات المصدر'),
                schemaVersion: 1,
              };
            }),
          };
        });
        const questionEntry = merged.find(item => item.normalizedTrigger === this.normalize('اسألني سؤال'));
        if (questionEntry) {
          const questions = [
            'إيه حاجة صغيرة حصلت النهارده وخلّت يومك أحسن؟',
            'لو عندك يوم فاضي من غير أي التزامات، هتقضيه إزاي؟',
            'إيه موضوع ممكن تتكلم فيه بالساعات من غير ما تزهق؟',
            'إيه أكتر مكان بتحس فيه إنك على طبيعتك؟',
            'فيه مهارة نفسك تتعلمها حتى لو للمتعة بس؟',
            'إيه ذكرى بسيطة كل ما تفتكرها تبتسم؟',
            'بتحب تخطط لكل حاجة ولا تسيب مساحة للمفاجآت؟',
            'لو هتختار أكلة تاكلها أسبوع كامل، هتختار إيه؟',
            'إيه أكتر صفة بتقدّرها في الناس؟',
            'إيه حاجة كنت فاكرها صعبة وطلعت أسهل مما توقعت؟',
            'لو تقدر ترجع ليوم واحد من حياتك، تختار أنهي يوم؟',
            'إيه نوع الحكايات اللي بيشدك: الغموض ولا الكوميديا ولا الدراما؟',
            'بتاخد قراراتك بسرعة ولا لازم تفكر فيها كتير؟',
            'إيه عادة صغيرة نفسك تدخلها في يومك؟',
            'إيه أكتر حاجة بتفصلك عن ضغط اليوم؟',
            'لو هتسافر يومين، تفضّل البحر ولا مكان هادي وسط الطبيعة؟',
            'مين أكتر شخصية خيالية فضلت فاكرها بعد ما خلصت العمل؟',
            'إيه حاجة نفسك تجربها بس لسه مأجلها؟',
            'بتحب تسمع رأي الناس قبل القرار ولا تفضّل تقرر لوحدك؟',
            'إيه أكتر حاجة بتخليك تحس إن وقتك ما راحش على الفاضي؟',
            'لو هتكتب قصة قصيرة، تحب تبدأها بموقف غريب ولا بسر؟',
            'إيه تفصيلة صغيرة ممكن تغيّر مودك للأحسن؟',
            'بتفضّل القعدة الهادية مع شخص قريب ولا الخروجة وسط ناس كتير؟',
            'إيه أكتر حاجة اتعلمتها من تجربة ما كانتش سهلة؟',
            'لو تقدر تتقن حاجة في لحظة، هتختار إيه؟',
            'إيه سؤال نفسك حد يسألهولك ومحدش سأله؟',
            'بتحب تحتفظ بالحاجات القديمة ولا بتستغنى عنها بسهولة؟',
            'إيه أكتر وقت في اليوم بتحس فيه إن دماغك رايقة؟',
            'لو هتغيّر حاجة واحدة في روتينك، هتغيّر إيه؟',
            'إيه تفصيلة في شخصية البطل بتخليك تحب الحكاية؟',
            'بتستمتع أكتر إنك تكتشف حاجة جديدة ولا تتعمق في حاجة بتحبها؟',
            'إيه إنجاز صغير عملته وكنت مبسوط بنفسك بسببه؟',
            'لو عندك فرصة تقابل شخصية من رواية أو فيلم، هتختار مين؟',
            'إيه أكتر حاجة بتساعدك تبدأ لما تكون مش في المود؟',
            'بتحب المفاجآت ولا بتحب تعرف اللي هيحصل من بدري؟',
            'إيه موضوع نفسك تفهمه أكتر الفترة دي؟',
            'لو هتختار عنوان لليوم بتاعك، هتسميه إيه؟',
            'إيه حاجة نفسك الناس تفهمها عنك من غير ما تضطر تشرحها؟',
            'بتحب تشتغل أو تذاكر في هدوء تام ولا مع صوت في الخلفية؟',
            'إيه أكتر حاجة بتخليك تكمل في حاجة بدأت فيها؟'
          ];
          for (let index = 0; index < questions.length; index += 1) {
            const questionId = 'reply_question_v4_' + index;
            if (questionEntry.replies.some(reply => reply.id === questionId)) continue;
            questionEntry.replies.push({
              id: questionId,
              text: questions[index],
              attachments: [],
              createdAt: now,
              origin: 'built_in',
              status: 'approved',
              sourceLabel: 'سؤال محادثة أساسي مدمج بالتطبيق',
              reviewedAt: now,
              schemaVersion: 1,
            });
          }
          questionEntry.updatedAt = now;
        }
        for (const seedEntry of seeded) {
          if (deletedStarterIds.has(seedEntry.id)) continue;
          let existingIndex = merged.findIndex(item => item.id === seedEntry.id);
          if (existingIndex < 0) {
            // Preserve user deletions of old starter entries; only append entries introduced in this version.
            const seedIndex = Number(seedEntry.id.replace('factory_seed_', ''));
            if (seedIndex < 66) continue;
            // Do not overwrite or duplicate a user-created entry with the same trigger.
            if (!merged.some(item => item.normalizedTrigger === seedEntry.normalizedTrigger)) {
              merged.push(seedEntry);
            }
            continue;
          }

          const existing = merged[existingIndex];
          const replies = [...existing.replies];
          for (const seedReply of seedEntry.replies) {
            if (deletedStarterIds.has(seedReply.id)) continue;
            const replyIndex = replies.findIndex(item => item.id === seedReply.id);
            if (replyIndex >= 0) {
              const legacyRevision = this.LEGACY_REPLY_REVISIONS[seedReply.id];
              if (legacyRevision && replies[replyIndex].text === legacyRevision.from) {
                replies[replyIndex] = { ...replies[replyIndex], text: legacyRevision.to };
              }
              continue;
            }
            // Do not restore an old starter reply that the user deliberately deleted.
            const seedIndex = Number(seedEntry.id.replace('factory_seed_', ''));
            if (seedIndex >= 66) {
              const duplicate = replies.some(item =>
                this.normalize(item.text) === this.normalize(seedReply.text) &&
                item.attachments.length === seedReply.attachments.length
              );
              if (!duplicate) replies.push(seedReply);
            }
          }
          merged[existingIndex] = { ...existing, replies };
        }
        await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(merged));
        await AsyncStorage.setItem(this.STARTER_VERSION_KEY, this.STARTER_VERSION);
        return merged;
      }
      return current;
    }

    await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(seeded));
    await AsyncStorage.setItem(this.STARTER_VERSION_KEY, this.STARTER_VERSION);
    return seeded;
  }

  private static privateKey(characterId: string): string {
    return this.PRIVATE_PREFIX + characterId;
  }

  static async addReply(
    trigger: string,
    response: string,
    attachments: MessageAttachment[] = [],
    kind: FactoryEntryKind = 'phrase',
    origin: 'user_taught' | 'editor_created' = 'editor_created',
    initialStatus: FactoryContentStatus = 'approved'
  ): Promise<FactoryEntry | null> {
    const cleanTrigger = trigger.trim().replace(/\s+/g, ' ');
    const cleanResponse = response.trim();
    const normalizedTrigger = this.normalize(cleanTrigger);
    if (!normalizedTrigger || (!cleanResponse && attachments.length === 0)) return null;
    if (normalizedTrigger === this.normalize('اسألني سؤال')) {
      throw new Error('العبارة دي مخصصة لبنك أسئلة المحادثة، مش لمكتبة الردود.');
    }
    if (this.isCharacterSpecificTrigger(cleanTrigger) || this.isCharacterSpecificReply(cleanResponse)) {
      throw new Error('العبارة أو الرد يبدو أنه يحتوي على معلومة شخصية. احتفظ به في ذاكرة الشخصية بدل المكتبة المشتركة.');
    }

    return this.enqueue(async () => {
      const entries = await this.readEntries();
      const now = new Date().toISOString();
      let entry = entries.find(item => item.normalizedTrigger === normalizedTrigger);

      const reply: FactoryReply = {
        id: 'reply_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        text: cleanResponse,
        attachments,
        createdAt: now,
        origin,
        status: initialStatus,
        sourceLabel: origin === 'user_taught' ? (initialStatus === 'pending_review' ? 'اقتراح تعليم ينتظر المراجعة' : 'إجابة علّمها المستخدم') : 'أُضيف من محرر المكتبة',
        ...(initialStatus === 'approved' ? { reviewedAt: now } : {}),
        schemaVersion: 1,
      };

      if (entry) {
        const attachmentSignature = attachments.map(item => item.uri).sort().join('|');
        const duplicate = entry.replies.some(item =>
          this.normalize(item.text) === this.normalize(cleanResponse) &&
          item.attachments.map(attachment => attachment.uri).sort().join('|') === attachmentSignature
        );
        if (duplicate) throw new Error('الرد ده موجود بالفعل تحت العبارة نفسها، ولم تتم إضافة نسخة مكررة.');
      }

      // Chat edits may originate in a character-private media directory.
      // Shared replies must own a copy in shared storage so they never depend on that character's files.
      const newlyCreatedAttachments: MessageAttachment[] = [];
      reply.attachments = await CharacterLearningService.copyAttachmentsToShared(attachments, newlyCreatedAttachments, true);

      if (entry) {
        entry.replies.push(reply);
        entry.updatedAt = now;
      } else {
        entry = {
          id: 'factory_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
          trigger: cleanTrigger,
          normalizedTrigger,
          kind,
          replies: [reply],
          createdAt: now,
          updatedAt: now,
          useCount: 0,
          origin,
          status: 'approved',
          sourceLabel: origin === 'user_taught' ? 'مدخل يحتوي اقتراح تعليم' : 'مدخل أُنشئ من محرر المكتبة',
          schemaVersion: 1,
        };
        entries.unshift(entry);
      }

      try {
        await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(entries));
      } catch (error) {
        await CharacterLearningService.discardAttachmentsIfUnreferenced(newlyCreatedAttachments, true);
        throw error;
      }
      return entry;
    });
  }

  private static async findSharedReply(
    prompt: string,
    conversationStyle: 'shy' | 'bold' = 'shy'
  ): Promise<{ entry: FactoryEntry; reply: FactoryReply } | null> {
    const normalized = this.normalize(prompt);
    if (!normalized) return null;

    const entries = await this.getEntries();
    const isUsable = (entry: FactoryEntry, reply: FactoryReply) =>
      entry.normalizedTrigger !== this.normalize('اسألني سؤال') &&
      entry.status !== 'draft' && entry.status !== 'pending_review' && entry.status !== 'disabled' && entry.status !== 'archived' &&
      reply.status !== 'draft' && reply.status !== 'pending_review' && reply.status !== 'disabled' && reply.status !== 'archived' &&
      !reply.id.startsWith('reply_question_v4_') &&
      reply.isEnabled !== false;
    let match = entries.find(item => item.normalizedTrigger === normalized && item.replies.some(reply => isUsable(item, reply)));

    // A saved keyword or phrase should also match when it appears inside a longer sentence.
    if (!match) {
      const paddedQuery = ' ' + normalized + ' ';
      const contained = entries
        .filter(item => item.replies.some(reply => isUsable(item, reply)) &&
          paddedQuery.includes(' ' + item.normalizedTrigger + ' ') &&
          !this.isNegatedOccurrenceInText(prompt, normalized, item.normalizedTrigger))
        .sort((left, right) => right.normalizedTrigger.length - left.normalizedTrigger.length);
      match = contained[0];
    }

    if (!match) {
      // The fuzzy scorer has no clause model; abstain rather than crossing a contrastive polarity boundary.
      if (this.hasMixedPolarityContrast(prompt)) return null;
      const queryTokens = new Set(normalized.split(' ').filter(Boolean));
      if (queryTokens.size < 2 || normalized.length < 8) return null;

      const queryPairs = this.bigrams(normalized);
      let bestScore = 0;
      let secondBestScore = 0;
      for (const candidate of entries) {
        if (!candidate.replies.some(reply => isUsable(candidate, reply))) continue;
        // Never let fuzzy similarity turn a negative statement into a positive reply (or vice versa).
        if (this.hasNegation(normalized) !== this.hasNegation(candidate.normalizedTrigger)) continue;
        if (this.isNegatedOccurrenceInText(prompt, normalized, candidate.normalizedTrigger)) continue;
        const candidateTokens = new Set(candidate.normalizedTrigger.split(' ').filter(Boolean));
        if (candidateTokens.size < 2 || candidate.normalizedTrigger.length < 8) continue;

        const intersection = Array.from(queryTokens).filter(token => candidateTokens.has(token)).length;
        const union = new Set([...Array.from(queryTokens), ...Array.from(candidateTokens)]).size;
        const tokenScore = union ? intersection / union : 0;
        const candidatePairs = this.bigrams(candidate.normalizedTrigger);
        const pairIntersection = Array.from(queryPairs).filter(pair => candidatePairs.has(pair)).length;
        const pairTotal = queryPairs.size + candidatePairs.size;
        const pairScore = pairTotal ? (2 * pairIntersection) / pairTotal : 0;
        const score = tokenScore * 0.75 + pairScore * 0.25;
        if (score > bestScore) {
          secondBestScore = bestScore;
          bestScore = score;
          match = candidate;
        } else if (score > secondBestScore) {
          secondBestScore = score;
        }
      }
      // A close second candidate is ambiguous; abstain instead of choosing by storage order.
      if (bestScore < 0.84 || (secondBestScore > 0 && bestScore - secondBestScore < 0.08)) return null;
    }

    if (!match) return null;
    const enabledReplies = match.replies.filter(item => isUsable(match!, item));
    if (!enabledReplies.length) return null;
    const alternatives = enabledReplies.length > 1
      ? enabledReplies.filter(item => item.id !== match!.lastReplyId)
      : enabledReplies;
    const styleSignals = conversationStyle === 'bold'
      ? /(يلا|بصراحة|جرأة|جريئة|تحدي|مغامرة|هههه|هزار|جامد|متحمس|متحمسة|نفسي|تعالى|تعالي)/i
      : /(براحتك|بهدوء|على مهلك|لو تحب|لو حابب|لو حابة|مش لازم|شوية|يمكن|ممكن|متقلقش|متقلقيش|خجل|اتكسف|مكسوف|مكسوفة)/i;
    const styleMatched = alternatives.filter(item => styleSignals.test(item.text));
    const preferred = styleMatched.length > 0 ? styleMatched : alternatives;
    const selected = preferred[Math.floor(Math.random() * preferred.length)];
    const usedAt = new Date().toISOString();

    await this.enqueue(async () => {
      const current = await this.readEntries();
      const index = current.findIndex(item => item.id === match!.id);
      if (index < 0) return;
      current[index] = {
        ...current[index],
        useCount: current[index].useCount + 1,
        lastUsedAt: usedAt,
        lastReplyId: selected.id,
      };
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(current));
    });

    return { entry: match, reply: selected };
  }

  static async setPendingPrompt(characterId: string, prompt: string): Promise<void> {
    await AsyncStorage.setItem(this.PENDING_PREFIX + characterId, prompt.trim());
  }

  static async consumePendingPrompt(
    characterId: string,
    response: string,
    scope: 'shared' | 'character'
  ): Promise<{ prompt: string; scope: 'shared' | 'character' } | null> {
    const key = this.PENDING_PREFIX + characterId;
    const prompt = await AsyncStorage.getItem(key);
    if (!prompt) return null;

    if (scope === 'shared' && (this.isCharacterSpecificTrigger(prompt) || this.isCharacterSpecificReply(response))) {
      throw new Error('العبارة أو الرد يبدو أنه يحتوي على معلومة شخصية. احفظه في ذاكرة الشخصية أو أعد صياغته كمحتوى عام.');
    }
    const saved = scope === 'character'
      ? await this.addPrivateReply(characterId, prompt, response)
      : await this.addReply(prompt, response, [], 'phrase', 'user_taught', 'pending_review');
    if (!saved) return null;
    await AsyncStorage.removeItem(key);
    return { prompt, scope };
  }

  static isCharacterSpecificReplyText(value: string): boolean {
    return this.isCharacterSpecificReply(value);
  }

  static isCharacterSpecificTriggerText(value: string): boolean {
    return this.isCharacterSpecificTrigger(value);
  }

  private static isCharacterSpecificTrigger(value: string): boolean {
    const normalized = this.normalize(value);
    // Only exact generic openers are exempt. A longer phrase such as
    // "عندي سؤال عن مرضي" must still pass through the personal-content guard.
    if ([
      'عندي فكره',
      'عندي مسوده',
      'عندي سوال',
      'عندي خبر',
      'عندي خبر حلو',
      'عندي خبر وحش',
    ].includes(normalized)) return false;
    return this.isCharacterSpecificReply(value);
  }

  private static isCharacterSpecificReply(value: string): boolean {
    const normalized = this.normalize(value);
    return /(^| )(اسمي|عمري|ساكن|ساكنه|اسكن|عايش|عايشه|اعيش|اتولدت|ولدت|مولود|مولوده|بحب|احب|بكره|اكره|بفضل|افضل|عندي|معايا|اهلي|عيلتي|مراتي|جوزي|متجوز|متزوجه|ابني|بنتي|اخويا|اختي|امي|ابويا|شغلي|بشتغل|اشتغل|اشتغلت|درست|اتعلمت|اتخرجت|سافرت|زرت|عشت|حياتي|تجربتي)( |$)/.test(normalized) ||
      /(^| )انا من /.test(normalized) ||
      /\b(my name is|i am|i'm|i live|i like|i love|i hate|i prefer|i work|i was born|my family|my wife|my husband|my age|i grew up)\b/i.test(value);
  }

  static async addCharacterReply(
    characterId: string,
    prompt: string,
    response: string,
    attachments: MessageAttachment[] = []
  ): Promise<FactoryEntry | null> {
    return this.addPrivateReply(characterId, prompt, response, attachments);
  }

  private static async addPrivateReply(
    characterId: string,
    prompt: string,
    response: string,
    attachments: MessageAttachment[] = []
  ): Promise<FactoryEntry | null> {
    const cleanTrigger = prompt.trim().replace(/\s+/g, ' ');
    const cleanResponse = response.trim();
    const normalizedTrigger = this.normalize(cleanTrigger);
    if (!normalizedTrigger || (!cleanResponse && attachments.length === 0)) return null;

    const key = this.privateKey(characterId);
    return this.enqueue(async () => {
      const entries = await this.readStoredEntries(key);
      const now = new Date().toISOString();
      const reply: FactoryReply = {
        id: 'private_reply_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        text: cleanResponse,
        attachments,
        createdAt: now,
        origin: 'user_taught',
        status: 'pending_review',
        sourceLabel: 'اقتراح خاص بالشخصية ينتظر المراجعة',
        schemaVersion: 1,
      };
      let entry = entries.find(item => item.normalizedTrigger === normalizedTrigger);
      if (entry) {
        entry.replies = [...entry.replies, reply];
        entry.updatedAt = now;
      } else {
        entry = {
          id: 'private_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
          trigger: cleanTrigger,
          normalizedTrigger,
          kind: 'fact',
          replies: [reply],
          createdAt: now,
          updatedAt: now,
          useCount: 0,
          origin: 'user_taught',
          status: 'approved',
          sourceLabel: 'ذاكرة خاصة بالشخصية',
          schemaVersion: 1,
        };
        entries.unshift(entry);
      }
      await AsyncStorage.setItem(key, JSON.stringify(entries));
      return entry;
    });
  }

  static async getPendingCharacterReplies(characterId: string): Promise<Array<{ entry: FactoryEntry; reply: FactoryReply }>> {
    const entries = await this.enqueue(() => this.readStoredEntries(this.privateKey(characterId)));
    return entries.flatMap(entry => entry.replies
      .filter(reply => reply.status === 'pending_review')
      .map(reply => ({ entry, reply })));
  }

  static async setCharacterReplyStatus(
    characterId: string,
    entryId: string,
    replyId: string,
    status: FactoryContentStatus
  ): Promise<void> {
    const allowed: FactoryContentStatus[] = ['draft', 'pending_review', 'approved', 'disabled', 'archived'];
    if (!allowed.includes(status)) throw new Error('حالة المحتوى غير صالحة.');
    await this.enqueue(async () => {
      const key = this.privateKey(characterId);
      const entries = await this.readStoredEntries(key);
      const entryIndex = entries.findIndex(entry => entry.id === entryId);
      if (entryIndex < 0) throw new Error('مدخل ذاكرة الشخصية لم يعد موجودًا.');
      const entry = entries[entryIndex];
      if (!entry.replies.some(reply => reply.id === replyId)) throw new Error('اقتراح الشخصية لم يعد موجودًا.');
      const now = new Date().toISOString();
      entries[entryIndex] = {
        ...entry,
        updatedAt: now,
        replies: entry.replies.map(reply => reply.id !== replyId ? reply : {
          ...reply,
          status,
          ...(status === 'approved' ? { reviewedAt: now } : {}),
        }),
      };
      await AsyncStorage.setItem(key, JSON.stringify(entries));
    });
  }

  static async findReply(
    characterId: string,
    prompt: string,
    conversationStyle: 'shy' | 'bold' = 'shy'
  ): Promise<{ entry: FactoryEntry; reply: FactoryReply; scope: 'shared' | 'character' } | null> {
    const normalized = this.normalize(prompt);
    if (!normalized) return null;

    const privateEntries = await this.enqueue(() => this.readStoredEntries(this.privateKey(characterId)));
    const privateEntry = privateEntries.find(item =>
      item.replies.some(reply => (reply.status === undefined || reply.status === 'approved') && reply.isEnabled !== false) &&
      (item.normalizedTrigger === normalized ||
        ((' ' + normalized + ' ').includes(' ' + item.normalizedTrigger + ' ') &&
          !this.isNegatedOccurrenceInText(prompt, normalized, item.normalizedTrigger)))
    );
    const privateReplies = privateEntry?.replies.filter(reply =>
      (reply.status === undefined || reply.status === 'approved') && reply.isEnabled !== false
    ) || [];
    const privateStyleSignals = conversationStyle === 'bold'
      ? /(يلا|بصراحة|جرأة|جريئة|تحدي|مغامرة|هههه|هزار|جامد|متحمس|متحمسة|نفسي|تعالى|تعالي)/i
      : /(براحتك|بهدوء|على مهلك|لو تحب|لو حابب|لو حابة|مش لازم|شوية|يمكن|ممكن|متقلقش|متقلقيش|خجل|اتكسف|مكسوف|مكسوفة)/i;
    const privateAlternatives = privateReplies.length > 1
      ? privateReplies.filter(reply => reply.id !== privateEntry?.lastReplyId)
      : privateReplies;
    const privateStyleMatches = privateAlternatives.filter(reply => privateStyleSignals.test(reply.text));
    const privateCandidates = privateStyleMatches.length ? privateStyleMatches : privateAlternatives;
    const privateReply = privateCandidates.length > 1
      ? privateCandidates[Math.floor(Math.random() * privateCandidates.length)]
      : privateCandidates[0];
    if (privateEntry && privateReply) {
      await this.enqueue(async () => {
        const current = await this.readStoredEntries(this.privateKey(characterId));
        const index = current.findIndex(item => item.id === privateEntry.id);
        if (index < 0) return;
        current[index] = {
          ...current[index],
          useCount: current[index].useCount + 1,
          lastUsedAt: new Date().toISOString(),
          lastReplyId: privateReply.id,
        };
        await AsyncStorage.setItem(this.privateKey(characterId), JSON.stringify(current));
      });
      return { entry: privateEntry, reply: privateReply, scope: 'character' };
    }

    const shared = await this.findSharedReply(prompt, conversationStyle);
    return shared ? { ...shared, scope: 'shared' } : null;
  }


  static async updateEntry(entryId: string, trigger: string, kind: FactoryEntryKind): Promise<void> {
    const cleanTrigger = trigger.trim().replace(/\s+/g, ' ');
    const normalizedTrigger = this.normalize(cleanTrigger);
    if (!normalizedTrigger) throw new Error('اكتب الكلمة أو الموضوع الأول.');
    if (normalizedTrigger === this.normalize('اسألني سؤال')) {
      throw new Error('العبارة دي مخصصة لبنك أسئلة المحادثة، مش لمكتبة الردود.');
    }
    if (this.isCharacterSpecificTrigger(cleanTrigger)) {
      throw new Error('العبارة تبدو أنها تحتوي على معلومة شخصية؛ احتفظ بها في ذاكرة الشخصية.');
    }
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      if (entries.some(item => item.id !== entryId && item.normalizedTrigger === normalizedTrigger)) {
        throw new Error('المدخل ده موجود بالفعل في المصنع.');
      }
      const updated = entries.map(item => item.id === entryId
        ? { ...item, trigger: cleanTrigger, normalizedTrigger, kind, updatedAt: new Date().toISOString() }
        : item);
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(updated));
    });
  }

  static async setEntryStatus(entryId: string, status: FactoryContentStatus): Promise<void> {
    const allowed: FactoryContentStatus[] = ['draft', 'pending_review', 'approved', 'disabled', 'archived'];
    if (!allowed.includes(status)) throw new Error('حالة المحتوى غير صالحة.');

    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const index = entries.findIndex(entry => entry.id === entryId);
      if (index < 0) throw new Error('المدخل المطلوب لم يعد موجودًا.');
      const now = new Date().toISOString();
      const entry = entries[index];
      if (status === 'approved' && (
        this.isCharacterSpecificTrigger(entry.trigger) ||
        entry.replies.some(reply =>
          reply.origin !== 'built_in' &&
          (reply.status === undefined || reply.status === 'approved') &&
          this.isCharacterSpecificReply(reply.text)
        )
      )) {
        throw new Error('لا يمكن اعتماد مدخل يحتوي على عبارة أو رد شخصي في المكتبة المشتركة.');
      }
      entries[index] = {
        ...entry,
        status,
        ...(status === 'approved' ? { reviewedAt: now } : {}),
        updatedAt: now,
      };
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(entries));
    });
  }

  static async setReplyStatus(entryId: string, replyId: string, status: FactoryContentStatus): Promise<void> {
    const allowed: FactoryContentStatus[] = ['draft', 'pending_review', 'approved', 'disabled', 'archived'];
    if (!allowed.includes(status)) throw new Error('حالة المحتوى غير صالحة.');

    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const entryIndex = entries.findIndex(entry => entry.id === entryId);
      if (entryIndex < 0) throw new Error('المدخل المطلوب لم يعد موجودًا.');
      const replyIndex = entries[entryIndex].replies.findIndex(reply => reply.id === replyId);
      if (replyIndex < 0) throw new Error('الرد المطلوب لم يعد موجودًا.');
      const now = new Date().toISOString();
      const entry = entries[entryIndex];
      const targetReply = entry.replies[replyIndex];
      if (status === 'approved' && (
        this.isCharacterSpecificTrigger(entry.trigger) ||
        (targetReply.origin !== 'built_in' && this.isCharacterSpecificReply(targetReply.text))
      )) {
        throw new Error('لا يمكن اعتماد رد شخصي داخل المكتبة المشتركة.');
      }
      entries[entryIndex] = {
        ...entry,
        updatedAt: now,
        replies: entry.replies.map(reply => reply.id !== replyId ? reply : {
          ...reply,
          status,
          ...(status === 'approved' ? { reviewedAt: now } : {}),
        }),
      };
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(entries));
    });
  }

  static async updateReply(entryId: string, replyId: string, text: string, attachments?: MessageAttachment[]): Promise<void> {
    const cleanText = text.trim();
    if (!cleanText && (!attachments || attachments.length === 0)) {
      throw new Error('اكتب نص الرد أو أرفق صورة واحدة على الأقل.');
    }
    if (this.isCharacterSpecificReply(cleanText)) {
      throw new Error('الرد يبدو أنه يحتوي على معلومة شخصية؛ احتفظ به في ذاكرة الشخصية.');
    }
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const entryIndex = entries.findIndex(entry => entry.id === entryId);
      if (entryIndex < 0) throw new Error('المدخل المطلوب لم يعد موجودًا.');
      const entry = entries[entryIndex];
      const reply = entry.replies.find(item => item.id === replyId);
      if (!reply) throw new Error('الرد المطلوب لم يعد موجودًا.');

      const newlyCreatedAttachments: MessageAttachment[] = [];
      const previousAttachments = reply.attachments || [];
      const nextAttachments = attachments
        ? await CharacterLearningService.copyAttachmentsToShared(attachments.slice(0, 5), newlyCreatedAttachments, true)
        : previousAttachments;
      const now = new Date().toISOString();
      const isApproved = reply.status === undefined || reply.status === 'approved';

      if (isApproved) {
        // Keep approved knowledge immutable while a correction is reviewed.
        const correction: FactoryReply = {
          id: 'reply_correction_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
          text: cleanText,
          attachments: nextAttachments,
          createdAt: now,
          origin: 'user_taught',
          status: 'pending_review',
          sourceLabel: 'تصحيح لرد مشترك ينتظر المراجعة',
          schemaVersion: 1,
        };
        entries[entryIndex] = {
          ...entry,
          updatedAt: now,
          replies: [...entry.replies, correction],
        };
      } else {
        // Draft, pending, disabled, and archived records retain their lifecycle state.
        entries[entryIndex] = {
          ...entry,
          updatedAt: now,
          replies: entry.replies.map(item => item.id === replyId
            ? { ...item, text: cleanText, attachments: nextAttachments }
            : item),
        };
      }

      try {
        await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(entries));
      } catch (error) {
        await CharacterLearningService.discardAttachmentsIfUnreferenced(newlyCreatedAttachments, true);
        throw error;
      }
      await CharacterLearningService.discardAttachmentsIfUnreferenced(previousAttachments, true);
    });
  }

  static async setReplyFavorite(entryId: string, replyId: string, isFavorite: boolean): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const updated = entries.map(entry => entry.id !== entryId ? entry : {
        ...entry,
        updatedAt: new Date().toISOString(),
        replies: entry.replies.map(reply => reply.id === replyId ? { ...reply, isFavorite } : reply),
      });
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(updated));
    });
  }

  static async setReplyEnabled(entryId: string, replyId: string, isEnabled: boolean): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const updated = entries.map(entry => entry.id !== entryId ? entry : {
        ...entry,
        updatedAt: new Date().toISOString(),
        replies: entry.replies.map(reply => reply.id === replyId ? { ...reply, isEnabled } : reply),
      });
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(updated));
    });
  }

  static async moveReply(entryId: string, replyId: string, direction: 'up' | 'down'): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const updated = entries.map(entry => {
        if (entry.id !== entryId) return entry;
        const replies = [...entry.replies];
        const index = replies.findIndex(reply => reply.id === replyId);
        const target = direction === 'up' ? index - 1 : index + 1;
        if (index < 0 || target < 0 || target >= replies.length) return entry;
        [replies[index], replies[target]] = [replies[target], replies[index]];
        return { ...entry, replies, updatedAt: new Date().toISOString() };
      });
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(updated));
    });
  }

  static async deleteReply(entryId: string, replyId: string): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const targetReply = entries.find(entry => entry.id === entryId)?.replies.find(reply => reply.id === replyId);
      if (targetReply) await this.markDeletedStarter(targetReply.id);
      const updated = entries.map(entry => entry.id !== entryId ? entry : {
        ...entry,
        updatedAt: new Date().toISOString(),
        replies: entry.replies.filter(reply => reply.id !== replyId),
      });
      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(updated));
      await CharacterLearningService.discardAttachmentsIfUnreferenced(targetReply?.attachments || [], true);
    });
  }

  static async deleteEntry(entryId: string): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.readEntries();
      const targetEntry = entries.find(item => item.id === entryId);
      if (targetEntry) await this.markDeletedStarter(targetEntry.id);
      await AsyncStorage.setItem(
        this.ENTRIES_KEY,
        JSON.stringify(entries.filter(item => item.id !== entryId))
      );
      const removedAttachments = targetEntry?.replies.flatMap(reply => reply.attachments || []) || [];
      await CharacterLearningService.discardAttachmentsIfUnreferenced(removedAttachments, true);
    });
  }

  static discardAttachmentsIfUnreferenced(attachments: MessageAttachment[]): Promise<void> {
    return CharacterLearningService.discardAttachmentsIfUnreferenced(attachments);
  }

  static savePickedAttachments(
    assets: Array<{ uri: string; fileName?: string | null; mimeType?: string | null }>
  ): Promise<MessageAttachment[]> {
    return CharacterLearningService.savePickedAttachments('__shared__', assets);
  }

  static saveCharacterPickedAttachments(
    characterId: string,
    assets: Array<{ uri: string; fileName?: string | null; mimeType?: string | null }>
  ): Promise<MessageAttachment[]> {
    return CharacterLearningService.savePickedAttachments(characterId, assets);
  }
  
  private static bigrams(value: string): Set<string> {
    const compact = value.replace(/\s/g, '');
    const pairs = new Set<string>();
    for (let index = 0; index < compact.length - 1; index += 1) {
      pairs.add(compact.slice(index, index + 2));
    }
    return pairs;
  }
}
