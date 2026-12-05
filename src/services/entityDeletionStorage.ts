import AsyncStorage from '@react-native-async-storage/async-storage';

export type DeletableEntityKind = 'character';

const DELETED_ENTITY_PREFIX = 'deleted_entity_v1_';
const DELETED_ENTITY_ARCHIVE_PREFIX = 'deleted_entity_archive_v1_';

export class EntityDeletionStorage {
  private static key(kind: DeletableEntityKind, id: string): string {
    return DELETED_ENTITY_PREFIX + kind + '_' + id;
  }

  private static archiveKey(kind: DeletableEntityKind, id: string): string {
    return DELETED_ENTITY_ARCHIVE_PREFIX + kind + '_' + id;
  }

  static async saveDeletedSnapshot(kind: DeletableEntityKind, id: string, snapshot: unknown): Promise<void> {
    if (!id.trim()) throw new Error('Cannot archive an entity with an empty ID.');
    await AsyncStorage.setItem(this.archiveKey(kind, id), JSON.stringify(snapshot));
  }

  static async getDeletedSnapshot<T>(kind: DeletableEntityKind, id: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(this.archiveKey(kind, id));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }

  static async clearDeletedSnapshot(kind: DeletableEntityKind, id: string): Promise<void> {
    if (!id.trim()) return;
    await AsyncStorage.removeItem(this.archiveKey(kind, id));
  }

  static async markDeleted(kind: DeletableEntityKind, id: string): Promise<void> {
    if (!id.trim()) throw new Error('Cannot mark an entity with an empty ID as deleted.');
    await AsyncStorage.setItem(this.key(kind, id), JSON.stringify({
      kind,
      id,
      deletedAt: new Date().toISOString(),
      schemaVersion: 1,
    }));
  }

  static async isDeleted(kind: DeletableEntityKind, id: string): Promise<boolean> {
    if (!id) return false;
    return (await AsyncStorage.getItem(this.key(kind, id))) !== null;
  }

  static async clearDeleted(kind: DeletableEntityKind, id: string): Promise<void> {
    if (!id.trim()) return;
    await AsyncStorage.removeItem(this.key(kind, id));
  }
}
