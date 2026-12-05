import AsyncStorage from '@react-native-async-storage/async-storage';

export type DeletableEntityKind = 'character' | 'book';

const DELETED_ENTITY_PREFIX = 'deleted_entity_v1_';

export class EntityDeletionStorage {
  private static key(kind: DeletableEntityKind, id: string): string {
    return DELETED_ENTITY_PREFIX + kind + '_' + id;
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

  static async isAnyDeleted(id: string): Promise<boolean> {
    if (!id) return false;
    const [characterDeleted, bookDeleted] = await Promise.all([
      this.isDeleted('character', id),
      this.isDeleted('book', id),
    ]);
    return characterDeleted || bookDeleted;
  }
}
