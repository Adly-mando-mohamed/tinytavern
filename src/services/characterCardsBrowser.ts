import { ServerCharacterCardsResponse, ServerCharacterCard, CharacterCard, StoredCharacter, StoredBook, BookCard } from '../types';
import { CharacterCardService } from './characterCard';
import { StorageService } from '../utils/storage';

export class CharacterCardsBrowserService {
  private static configuredBaseUrl = '';

  static async fetchCharacterCards(page: number = 1): Promise<ServerCharacterCardsResponse> {
    try {
      const settings = await StorageService.getSettings();
      const configuredUrl = settings?.providerSettings?.characterCardsBrowser?.baseUrl?.trim();
      if (!configuredUrl) {
        throw new Error('Character Cards Library is not configured. Add its server URL in Settings → Character Cards Library.');
      }
      const parsedUrl = new URL(configuredUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('Character Cards Library URL must use HTTP or HTTPS.');
      }
      this.configuredBaseUrl = configuredUrl.replace(/\/$/, '');
      const response = await fetch(`${this.configuredBaseUrl}/api/v1/cards?page=${page}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: ServerCharacterCardsResponse = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching character cards:', error);
      throw error;
    }
  }

  static getImageUrl(imageName: string): string {
    if (!this.configuredBaseUrl) throw new Error('Character Cards Library server URL has not been loaded.');
    return `${this.configuredBaseUrl}/images/${encodeURIComponent(imageName)}`;
  }

  static parseCharacterMetadata(metadata: string): CharacterCard | null {
    try {
      const parsed: unknown = JSON.parse(metadata);
      if (!CharacterCardService.validateCharacterCard(parsed)) return null;
      const data = parsed.data;
      const requiredTextFields = ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example'] as const;
      if (!requiredTextFields.every(field => typeof data[field] === 'string')) return null;
      return parsed;
    } catch (error) {
      console.error('Error parsing character metadata:', error);
      return null;
    }
  }

  static convertServerCharacterToStored(serverCharacter: ServerCharacterCard): StoredCharacter | null {
    const characterCard = this.parseCharacterMetadata(serverCharacter.metadata);
    if (!characterCard) {
      return null;
    }

    return {
      id: `server_${serverCharacter.id}`,
      name: serverCharacter.name,
      card: characterCard,
      avatar: serverCharacter.image ? this.getImageUrl(serverCharacter.image) : undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  static convertServerCharacterToBook(serverCharacter: ServerCharacterCard): StoredBook | null {
    const characterCard = this.parseCharacterMetadata(serverCharacter.metadata);
    if (!characterCard) {
      return null;
    }

    // Convert character card to book format
    const bookCard: BookCard = {
      spec: 'interactive_book_v1',
      spec_version: '1.0',
      data: {
        title: characterCard.data.name,
        description: characterCard.data.description,
        author: characterCard.data.creator || 'Unknown Author',
        genre: characterCard.data.tags ? characterCard.data.tags.join(', ') : undefined,
        scenario: characterCard.data.scenario,
        first_page: characterCard.data.first_mes,
        tags: characterCard.data.tags,
        creator_notes: characterCard.data.creator_notes,
        summary: characterCard.data.description,
      },
    };

    return {
      id: `book_server_${serverCharacter.id}`,
      title: characterCard.data.name,
      card: bookCard,
      cover: serverCharacter.image ? this.getImageUrl(serverCharacter.image) : undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}