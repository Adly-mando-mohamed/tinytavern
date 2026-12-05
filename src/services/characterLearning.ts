import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { MessageAttachment } from '../types';
import { FileReferenceStorage } from './fileReferenceStorage';

export interface CharacterLearnedReply {
  id: string;
  prompt: string;
  normalizedPrompt: string;
  response: string;
  attachments: MessageAttachment[];
  createdAt: string;
  updatedAt: string;
  useCount: number;
  lastUsedAt?: string;
  status?: 'pending_review' | 'approved' | 'archived' | 'disabled' | 'draft';
}

export class CharacterLearningService {
  private static readonly KEY_PREFIX = 'character_learned_replies';
  private static writeQueue: Promise<void> = Promise.resolve();

  private static enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private static key(characterId: string): string {
    return this.KEY_PREFIX + '_' + characterId;
  }

  private static normalize(value: string): string {
    return value
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/[ؤ]/g, 'و')
      .replace(/[ئ]/g, 'ي')
      .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private static async getReplies(characterId: string): Promise<CharacterLearnedReply[]> {
    try {
      const raw = await AsyncStorage.getItem(this.key(characterId));
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('Character learning data is not a list.');
      return parsed as CharacterLearnedReply[];
    } catch (error) {
      console.error('Error reading character learning data:', error);
      throw new Error('Character learning data could not be read safely.');
    }
  }

  static async savePickedAttachments(
    characterId: string,
    assets: Array<{
      uri: string;
      fileName?: string | null;
      mimeType?: string | null;
    }>,
    lockHeld = false
  ): Promise<MessageAttachment[]> {
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory) throw new Error('App document storage is unavailable.');

    const directory = documentDirectory + 'character_learning/' + characterId + '/';
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });

    const saved: MessageAttachment[] = [];
    const createdPaths: string[] = [];
    try {
      for (let index = 0; index < assets.length; index += 1) {
        const asset = assets[index];
        const sourceName = asset.fileName || asset.uri.split('/').pop() || '';
        const sourceExtension = sourceName.includes('.') ? sourceName.split('.').pop() : '';
        const mimeType = asset.mimeType || undefined;
        const mimeExtension = mimeType === 'image/gif' ? 'gif'
          : mimeType === 'image/png' ? 'png'
          : mimeType === 'image/webp' ? 'webp'
          : mimeType === 'image/jpeg' ? 'jpg'
          : '';
        const extension = (sourceExtension && /^[a-z0-9]{1,5}$/i.test(sourceExtension)
          ? sourceExtension.toLowerCase()
          : mimeExtension) || 'jpg';
        const id = Date.now() + '_' + index + '_' + Math.random().toString(36).slice(2, 8);
        const fileName = id + '.' + extension;
        const destination = directory + fileName;
        createdPaths.push(destination);

        await FileSystem.copyAsync({ from: asset.uri, to: destination });
        saved.push({
          id,
          uri: destination,
          fileName,
          mimeType: mimeType || (extension === 'gif' ? 'image/gif' : undefined),
          type: extension === 'gif' || mimeType === 'image/gif' ? 'gif' : 'image',
        });
      }
      return saved;
    } catch (error) {
      await Promise.all(createdPaths.map(async uri => {
        try {
          if (lockHeld) {
            await FileReferenceStorage.deleteIfUnreferencedLocked(uri, directory);
          } else {
            await FileReferenceStorage.deleteIfUnreferenced(uri, directory);
          }
        } catch {
          // Preserve the original copy error and retain uncertain files.
        }
      }));
      throw error;
    }
  }

  static async copyAttachmentsToShared(
    attachments: MessageAttachment[],
    newlyCreatedOutput: MessageAttachment[] = [],
    lockHeld = false
  ): Promise<MessageAttachment[]> {
    if (attachments.length === 0) return [];
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory) throw new Error('App document storage is unavailable.');
    const sharedDirectory = documentDirectory + 'character_learning/__shared__/';
    const copied: MessageAttachment[] = [];
    const newlyCreated: MessageAttachment[] = [];

    try {
      for (const attachment of attachments) {
        if (attachment.uri.startsWith(sharedDirectory)) {
          copied.push(attachment);
          continue;
        }
        const [saved] = await this.savePickedAttachments('__shared__', [{
          uri: attachment.uri,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
        }], lockHeld);
        copied.push(saved);
        newlyCreated.push(saved);
      }
      newlyCreatedOutput.push(...newlyCreated);
      return copied;
    } catch (error) {
      await Promise.all(newlyCreated.map(async attachment => {
        try {
          if (lockHeld) {
            await FileReferenceStorage.deleteIfUnreferencedLocked(attachment.uri, sharedDirectory);
          } else {
            await FileReferenceStorage.deleteIfUnreferenced(attachment.uri, sharedDirectory);
          }
        } catch {
          // Preserve the original copy error and retain uncertain files.
        }
      }));
      throw error;
    }
  }

  static async discardAttachmentsIfUnreferenced(attachments: MessageAttachment[], lockHeld = false): Promise<void> {
    if (!lockHeld) {
      return FileReferenceStorage.withReferenceLock(() => this.discardAttachmentsIfUnreferenced(attachments, true));
    }
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory || attachments.length === 0) return;
    const root = documentDirectory + 'character_learning/';

    for (const attachment of attachments) {
      if (!attachment.uri.startsWith(root)) continue;
      const relative = attachment.uri.slice(root.length);
      const parts = relative.split('/');
      if (parts.length !== 2 || !parts[0] || !parts[1]) continue;
      const directory = root + parts[0] + '/';
      try {
        await FileReferenceStorage.deleteIfUnreferencedLocked(attachment.uri, directory);
      } catch (error) {
        // Uncertain references always mean preserve the file.
        console.warn('Learning attachment cleanup was skipped:', error);
      }
    }
  }

  static async cleanupUnreferencedAttachments(): Promise<void> {
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory) return;
    const root = documentDirectory + 'character_learning/';
    try {
      const rootInfo = await FileSystem.getInfoAsync(root);
      if (!rootInfo.exists || !rootInfo.isDirectory) return;
      const folders = await FileSystem.readDirectoryAsync(root);
      for (const folder of folders) {
        try {
          await FileReferenceStorage.deleteUnreferencedDirectChildren(root + folder + '/');
        } catch (error) {
          // A failed scan or filesystem operation must not trigger forced deletion.
          console.warn('Learning media sweep was skipped:', error);
        }
      }
    } catch (error) {
      console.warn('Learning media sweep could not inspect its root:', error);
    }
  }

  static async saveCorrection(
    characterId: string,
    prompt: string,
    response: string,
    attachments: MessageAttachment[] = []
  ): Promise<void> {
    return this.enqueue(async () => {
      const normalizedPrompt = this.normalize(prompt);
      if (!normalizedPrompt || (!response.trim() && attachments.length === 0)) return;

      const replies = await this.getReplies(characterId);
      const existingIndex = replies.findIndex(item => item.normalizedPrompt === normalizedPrompt);
      const now = new Date().toISOString();
      const existing = existingIndex >= 0 ? replies[existingIndex] : undefined;
      const previousAttachments = existing?.attachments || [];
      const corrected: CharacterLearnedReply = {
        id: existing?.id || ('learned_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)),
        prompt: prompt.trim(),
        normalizedPrompt,
        response: response.trim(),
        attachments,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        useCount: existing?.useCount || 0,
        lastUsedAt: existing?.lastUsedAt,
        status: 'pending_review',
      };

      if (existingIndex >= 0) replies[existingIndex] = corrected;
      else replies.unshift(corrected);

      await AsyncStorage.setItem(this.key(characterId), JSON.stringify(replies));
      await this.discardAttachmentsIfUnreferenced(previousAttachments, true);
    });
  }

  static async findReply(
    characterId: string,
    prompt: string
  ): Promise<CharacterLearnedReply | null> {
    return this.enqueue(async () => {
      const normalized = this.normalize(prompt);
      if (!normalized) return null;

      const replies = (await this.getReplies(characterId)).filter(item =>
        item.status === undefined || item.status === 'approved'
      );
      let match = replies.find(item => item.normalizedPrompt === normalized);

      if (!match) {
        const queryTokens = new Set(normalized.split(' ').filter(Boolean));
        if (queryTokens.size < 2 || normalized.length < 8) return null;

        const queryPairs = this.bigrams(normalized);
        let bestScore = 0;
        let secondBestScore = 0;
        for (const candidate of replies) {
          const candidateTokens = new Set(candidate.normalizedPrompt.split(' ').filter(Boolean));
          if (candidateTokens.size < 2 || candidate.normalizedPrompt.length < 8) continue;

          const tokenIntersection = Array.from(queryTokens).filter(token => candidateTokens.has(token)).length;
          const tokenUnion = new Set([...Array.from(queryTokens), ...Array.from(candidateTokens)]).size;
          const tokenScore = tokenUnion ? tokenIntersection / tokenUnion : 0;
          const candidatePairs = this.bigrams(candidate.normalizedPrompt);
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
        // Abstain when the top two private memories are too close to distinguish safely.
        if (bestScore < 0.84 || (secondBestScore > 0 && bestScore - secondBestScore < 0.08)) return null;
      }

      const usedAt = new Date().toISOString();
      const updated = replies.map(item => item.id === match!.id
        ? { ...item, useCount: item.useCount + 1, lastUsedAt: usedAt }
        : item);
      await AsyncStorage.setItem(this.key(characterId), JSON.stringify(updated));
      return match || null;
    });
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
