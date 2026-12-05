import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GeneratedImage, ImageOrientation } from '../types';
import { FileReferenceStorage } from './fileReferenceStorage';

export class ImageStorageService {
  private static readonly STORAGE_KEY = 'generated_images';
  private static metadataQueue: Promise<void> = Promise.resolve();

  private static enqueueMetadata<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.metadataQueue.then(() => FileReferenceStorage.withReferenceLock(operation), () => FileReferenceStorage.withReferenceLock(operation));
    this.metadataQueue = result.then(() => undefined, () => undefined);
    return result;
  }
  private static readonly IMAGES_DIR = `${FileSystem.documentDirectory}generated_images/`;

  static async initializeImageDirectory(): Promise<void> {
    try {
      const dirInfo = await FileSystem.getInfoAsync(this.IMAGES_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(this.IMAGES_DIR, { intermediates: true });
      }
    } catch (error) {
      console.error('Error initializing image directory:', error);
      throw new Error('Failed to initialize image directory');
    }
  }

  static async saveImage(
    base64Image: string,
    prompt: string,
    orientation: ImageOrientation
  ): Promise<GeneratedImage> {
    return this.enqueueMetadata(async () => {
      let createdFilePath: string | null = null;
      try {
        await this.initializeImageDirectory();

        // Include a random suffix so simultaneous saves cannot overwrite each other.
        const timestamp = Date.now();
        const id = `${timestamp}_${Math.random().toString(36).slice(2, 8)}`;
        const filename = `img_${id}.png`;
        const filePath = `${this.IMAGES_DIR}${filename}`;
        createdFilePath = filePath;

        await FileSystem.writeAsStringAsync(filePath, base64Image, {
          encoding: FileSystem.EncodingType.Base64,
        });

        const imageData: GeneratedImage = {
          id,
          filename,
          prompt,
          orientation,
          uri: filePath,
          createdAt: new Date(),
        };

        const existingImages = await this.getAllImages();
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify([imageData, ...existingImages]));
        return imageData;
      } catch (error) {
        if (createdFilePath) {
          try { await FileReferenceStorage.deleteIfUnreferencedLocked(createdFilePath, this.IMAGES_DIR); } catch { /* preserve uncertain files */ }
        }
        console.error('Error saving image:', error);
        throw new Error('Failed to save image');
      }
    });
  }

  static async saveImageMetadata(imageData: GeneratedImage): Promise<void> {
    return this.enqueueMetadata(async () => {
      try {
        const existingImages = await this.getAllImages();
        const updatedImages = [imageData, ...existingImages];

        await AsyncStorage.setItem(
          this.STORAGE_KEY,
          JSON.stringify(updatedImages)
        );
      } catch (error) {
        console.error('Error saving image metadata:', error);
        throw new Error('Failed to save image metadata');
      }
    });
  }

  static async getAllImages(): Promise<GeneratedImage[]> {
    try {
      const imagesJson = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (!imagesJson) {
        return [];
      }

      const parsed: unknown = JSON.parse(imagesJson);
      if (!Array.isArray(parsed)) {
        throw new Error('Generated image metadata is not a list.');
      }
      const images = parsed as GeneratedImage[];

      // Convert date strings back to Date objects
      return images.map(image => ({
        ...image,
        createdAt: new Date(image.createdAt),
      }));
    } catch (error) {
      console.error('Error getting images:', error);
      throw new Error('Generated image metadata could not be read safely.');
    }
  }

  static async deleteImage(imageId: string): Promise<void> {
    return this.enqueueMetadata(async () => {
      try {
        const images = await this.getAllImages();
        const imageToDelete = images.find(img => img.id === imageId);

        if (imageToDelete) {
          const updatedImages = images.filter(img => img.id !== imageId);
          // Commit the metadata change first so a storage failure never leaves a
          // deleted file referenced by the gallery index.
          await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(updatedImages));
          try {
            await FileReferenceStorage.deleteIfUnreferencedLocked(imageToDelete.uri, this.IMAGES_DIR);
          } catch (fileError) {
            // Keep the file if reference scanning or filesystem cleanup fails.
            console.warn('Image metadata was removed, but safe file cleanup was skipped:', fileError);
          }
        }
      } catch (error) {
        console.error('Error deleting image:', error);
        throw new Error('Failed to delete image');
      }
    });
  }

  static async deleteImageByUri(uri: string): Promise<void> {
    return this.enqueueMetadata(async () => {
      try {
        const images = await this.getAllImages();
        if (!FileReferenceStorage.ownsDirectChild(uri, this.IMAGES_DIR)) return;

        // Keep the gallery metadata when another persisted record still uses
        // this image. Exclude only the gallery index being considered for removal.
        const keys = await AsyncStorage.getAllKeys();
        const otherKeys = keys.filter(key => key !== this.STORAGE_KEY);
        const otherEntries = otherKeys.length > 0 ? await AsyncStorage.multiGet(otherKeys) : [];
        const referencedElsewhere = otherEntries.some(([, value]) =>
          typeof value === 'string' && value.includes(uri)
        );
        if (referencedElsewhere) return;

        const updatedImages = images.filter(item => item.uri !== uri);
        if (updatedImages.length !== images.length) {
          await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(updatedImages));
        }

        try {
          await FileReferenceStorage.deleteIfUnreferencedLocked(uri, this.IMAGES_DIR);
        } catch (fileError) {
          // A failed scan is treated as "possibly referenced": never force deletion.
          console.warn('Image metadata was updated, but safe file cleanup was skipped:', fileError);
        }
      } catch (error) {
        console.error('Error deleting image by URI:', error);
        throw new Error('Failed to delete image');
      }
    });
  }

  static async getImageById(imageId: string): Promise<GeneratedImage | null> {
    try {
      const images = await this.getAllImages();
      return images.find(img => img.id === imageId) || null;
    } catch (error) {
      console.error('Error getting image by ID:', error);
      return null;
    }
  }

  static async clearAllImages(): Promise<void> {
    return this.enqueueMetadata(async () => {
      try {
        // Capture only gallery-owned paths before removing the index. Clean each
        // known path after the metadata write; leave staged files and unrelated files
        // in the directory untouched.
        const images = await this.getAllImages();
        await AsyncStorage.removeItem(this.STORAGE_KEY);
        for (const image of images) {
          try {
            await FileReferenceStorage.deleteIfUnreferencedLocked(image.uri, this.IMAGES_DIR);
          } catch (fileError) {
            // A failed reference scan means the file must be preserved.
            console.warn('Gallery image cleanup was skipped:', fileError);
          }
        }
      } catch (error) {
        console.error('Error clearing all images:', error);
        throw new Error('Failed to clear all images');
      }
    });
  }

  static async getImageCount(): Promise<number> {
    try {
      const images = await this.getAllImages();
      return images.length;
    } catch (error) {
      console.error('Error getting image count:', error);
      return 0;
    }
  }
}