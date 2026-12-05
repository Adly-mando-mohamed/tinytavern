import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';

/**
 * Conservative file cleanup for app-owned media.
 *
 * All AsyncStorage values are scanned because media URIs can be referenced by
 * chats, books, shared/private learning data, legacy records, or media indexes.
 * If the scan fails, callers must leave the file untouched.
 */
export class FileReferenceStorage {
  private static referenceQueue: Promise<void> = Promise.resolve();

  /**
   * Serialize metadata mutations that can add/remove media references with
   * reference scans and file deletion. Callers must hold this lock for the
   * complete read-modify-write transaction, not just the final setItem.
   */
  static withReferenceLock<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.referenceQueue.then(operation, operation);
    this.referenceQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  static ownsDirectChild(uri: string, directory: string): boolean {
    if (!uri.startsWith(directory)) return false;
    const filename = uri.slice(directory.length);
    return filename.length > 0 &&
      filename !== '.' &&
      filename !== '..' &&
      !/[\\/\\\\?#]/.test(filename);
  }

  static async isReferenced(uri: string): Promise<boolean> {
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length === 0) return false;

    const entries = await AsyncStorage.multiGet(keys);
    return entries.some(([, value]) => typeof value === 'string' && value.includes(uri));
  }

  /**
   * Sweep direct files in one app-owned directory using a single persisted-data
   * snapshot. Directories and files referenced by any storage key are retained.
   */
  static async deleteUnreferencedDirectChildren(directory: string): Promise<number> {
    return this.withReferenceLock(() => this.deleteUnreferencedDirectChildrenLocked(directory));
  }

  static async deleteUnreferencedDirectChildrenLocked(directory: string): Promise<number> {
    const dirInfo = await FileSystem.getInfoAsync(directory);
    if (!dirInfo.exists || !dirInfo.isDirectory) return 0;

    const filenames = await FileSystem.readDirectoryAsync(directory);
    if (filenames.length === 0) return 0;

    const keys = await AsyncStorage.getAllKeys();
    const entries = keys.length > 0 ? await AsyncStorage.multiGet(keys) : [];
    const storedValues = entries.map(([, value]) => value || '');
    let deletedCount = 0;

    for (const filename of filenames) {
      const uri = directory + filename;
      if (!this.ownsDirectChild(uri, directory)) continue;
      if (storedValues.some(value => value.includes(uri))) continue;

      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists || info.isDirectory) continue;
      await FileSystem.deleteAsync(uri, { idempotent: true });
      deletedCount += 1;
    }

    return deletedCount;
  }

  /**
   * Delete only a direct child of the supplied app-owned directory, and only
   * after confirming that no persisted app data still references its URI.
   */
  static async deleteIfUnreferenced(uri: string, directory: string): Promise<boolean> {
    return this.withReferenceLock(() => this.deleteIfUnreferencedLocked(uri, directory));
  }

  /**
   * Use only when the caller already holds withReferenceLock for its complete
   * metadata transaction. This avoids recursively acquiring the shared queue.
   */
  static async deleteIfUnreferencedLocked(uri: string, directory: string): Promise<boolean> {
    if (!this.ownsDirectChild(uri, directory)) return false;
    if (await this.isReferenced(uri)) return false;

    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists || info.isDirectory) return false;

    await FileSystem.deleteAsync(uri, { idempotent: true });
    return true;
  }
}
