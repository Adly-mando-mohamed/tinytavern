import AsyncStorage from '@react-native-async-storage/async-storage';
import { MessageAttachment } from '../types';
import { CharacterLearningService } from './characterLearning';

export type FactoryEntryKind = 'phrase' | 'topic' | 'fact';

export interface FactoryReply {
  id: string;
  text: string;
  attachments: MessageAttachment[];
  createdAt: string;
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
}

export class ReplyFactoryService {
  private static readonly ENTRIES_KEY = 'shared_reply_factory_v1';
  private static readonly PENDING_PREFIX = 'reply_factory_pending_';
  private static readonly PRIVATE_PREFIX = 'character_private_replies_v1_';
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
      .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation, operation);
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static async readEntries(key: string): Promise<FactoryEntry[]> {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Shared reply factory data is invalid.');
    return parsed as FactoryEntry[];
  }

  static async getEntries(): Promise<FactoryEntry[]> {
    return this.readEntries(this.ENTRIES_KEY);
  }

  private static privateKey(characterId: string): string {
    return this.PRIVATE_PREFIX + characterId;
  }

  static async addReply(
    trigger: string,
    response: string,
    attachments: MessageAttachment[] = [],
    kind: FactoryEntryKind = 'phrase'
  ): Promise<FactoryEntry | null> {
    const cleanTrigger = trigger.trim().replace(/\s+/g, ' ');
    const cleanResponse = response.trim();
    const normalizedTrigger = this.normalize(cleanTrigger);
    if (!normalizedTrigger || (!cleanResponse && attachments.length === 0)) return null;
    if (this.isCharacterSpecificReply(cleanResponse)) {
      throw new Error('الرد يبدو معلومة شخصية. علّم الشخصية بها من المحادثة حتى تظل في ذاكرتها الخاصة.');
    }

    return this.enqueue(async () => {
      const entries = await this.getEntries();
      const now = new Date().toISOString();
      let entry = entries.find(item => item.normalizedTrigger === normalizedTrigger);

      const reply: FactoryReply = {
        id: 'reply_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        text: cleanResponse,
        attachments,
        createdAt: now,
      };

      if (entry) {
        const attachmentSignature = attachments.map(item => item.uri).sort().join('|');
        const duplicate = entry.replies.some(item =>
          this.normalize(item.text) === this.normalize(cleanResponse) &&
          item.attachments.map(attachment => attachment.uri).sort().join('|') === attachmentSignature
        );
        if (!duplicate) entry.replies.push(reply);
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
        };
        entries.unshift(entry);
      }

      await AsyncStorage.setItem(this.ENTRIES_KEY, JSON.stringify(entries));
      return entry;
    });
  }

  private static async findSharedReply(prompt: string): Promise<{ entry: FactoryEntry; reply: FactoryReply } | null> {
    const normalized = this.normalize(prompt);
    if (!normalized) return null;

    const entries = await this.getEntries();
    let match = entries.find(item => item.normalizedTrigger === normalized && item.replies.length > 0);

    // A saved keyword or phrase should also match when it appears inside a longer sentence.
    if (!match) {
      const paddedQuery = ' ' + normalized + ' ';
      const contained = entries
        .filter(item => item.replies.length > 0 &&
          paddedQuery.includes(' ' + item.normalizedTrigger + ' '))
        .sort((left, right) => right.normalizedTrigger.length - left.normalizedTrigger.length);
      match = contained[0];
    }

    if (!match) {
      const queryTokens = new Set(normalized.split(' ').filter(Boolean));
      if (queryTokens.size < 2 || normalized.length < 8) return null;

      const queryPairs = this.bigrams(normalized);
      let bestScore = 0;
      for (const candidate of entries) {
        if (!candidate.replies.length) continue;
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
          bestScore = score;
          match = candidate;
        }
      }
      if (bestScore < 0.84) return null;
    }

    if (!match || !match.replies.length) return null;
    const alternatives = match.replies.length > 1
      ? match.replies.filter(item => item.id !== match!.lastReplyId)
      : match.replies;
    const selected = alternatives[Math.floor(Math.random() * alternatives.length)];
    const usedAt = new Date().toISOString();

    await this.enqueue(async () => {
      const current = await this.getEntries();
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
    response: string
  ): Promise<{ prompt: string; scope: 'shared' | 'character' } | null> {
    const key = this.PENDING_PREFIX + characterId;
    const prompt = await AsyncStorage.getItem(key);
    if (!prompt) return null;

    const scope = this.isCharacterSpecificReply(response) ? 'character' : 'shared';
    const saved = scope === 'character'
      ? await this.addPrivateReply(characterId, prompt, response)
      : await this.addReply(prompt, response);
    if (!saved) return null;
    await AsyncStorage.removeItem(key);
    return { prompt, scope };
  }

  static isCharacterSpecificReplyText(value: string): boolean {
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
      const entries = await this.readEntries(key);
      const now = new Date().toISOString();
      const reply: FactoryReply = {
        id: 'private_reply_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        text: cleanResponse,
        attachments,
        createdAt: now,
      };
      let entry = entries.find(item => item.normalizedTrigger === normalizedTrigger);
      if (entry) {
        entry.replies = [reply];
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
        };
        entries.unshift(entry);
      }
      await AsyncStorage.setItem(key, JSON.stringify(entries));
      return entry;
    });
  }

  static async findReply(
    characterId: string,
    prompt: string
  ): Promise<{ entry: FactoryEntry; reply: FactoryReply; scope: 'shared' | 'character' } | null> {
    const normalized = this.normalize(prompt);
    if (!normalized) return null;

    const privateEntries = await this.readEntries(this.privateKey(characterId));
    const privateEntry = privateEntries.find(item =>
      item.replies.length > 0 &&
      (item.normalizedTrigger === normalized ||
        (' ' + normalized + ' ').includes(' ' + item.normalizedTrigger + ' '))
    );
    if (privateEntry?.replies.length) {
      return { entry: privateEntry, reply: privateEntry.replies[0], scope: 'character' };
    }

    const shared = await this.findSharedReply(prompt);
    return shared ? { ...shared, scope: 'shared' } : null;
  }


  static async deleteEntry(entryId: string): Promise<void> {
    await this.enqueue(async () => {
      const entries = await this.getEntries();
      await AsyncStorage.setItem(
        this.ENTRIES_KEY,
        JSON.stringify(entries.filter(item => item.id !== entryId))
      );
    });
  }

  static savePickedAttachments(
    assets: Array<{ uri: string; fileName?: string | null; mimeType?: string | null }>
  ): Promise<MessageAttachment[]> {
    return CharacterLearningService.savePickedAttachments('__shared__', assets);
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
