import * as FileSystem from 'expo-file-system';

export class PNGDebugger {
  static async debugPNGFile(fileUri: string): Promise<void> {
    try {
      
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      
      if (!fileInfo.exists) {
        return;
      }
      
      // Read file as base64
      const base64Data = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      
      // Convert to binary
      const binaryData = atob(base64Data);
      
      // Check PNG signature
      const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
      const actualSignature: number[] = [];
      for (let i = 0; i < 8; i++) {
        actualSignature.push(binaryData.charCodeAt(i));
      }
      
      
      const isValidPNG = pngSignature.every((byte, index) => byte === actualSignature[index]);
      
      if (!isValidPNG) {
        return;
      }
      
      // Parse PNG chunks
      const chunks = this.parsePNGChunks(binaryData);
      
      // Look for text chunks
      const textChunks = chunks.filter(c => ['tEXt', 'zTXt', 'iTXt'].includes(c.type));
      
      for (const textChunk of textChunks) {
        
        // Try to extract key-value pairs
        const nullIndex = textChunk.data.indexOf('\0');
        if (nullIndex !== -1) {
          const key = textChunk.data.substring(0, nullIndex);
          const value = textChunk.data.substring(nullIndex + 1);
          
          if (key.toLowerCase().includes('char')) {
            
            // Try to parse as JSON
            try {
              const parsed = JSON.parse(value);
            } catch {
              // Try as base64
              try {
                const decoded = atob(value);
                const parsed = JSON.parse(decoded);
              } catch {
              }
            }
          }
        }
      }
      
      // Search for JSON patterns in the entire file
      const jsonPatterns = [
        /"spec":\s*"chara_card_v[23]"/g,
        /"data":\s*{[^}]*"name":/g,
        /\{"spec":"chara_card_v[23]"/g,
        /"name":\s*"[^"]+"/g
      ];
      
      for (const pattern of jsonPatterns) {
        const matches = binaryData.match(pattern);
        if (matches) {
        }
      }
      
      
    } catch (error) {
      console.error('💥 PNG Debug Error:', error);
    }
  }
  
  private static parsePNGChunks(binaryData: string): Array<{type: string, length: number, data: string}> {
    const chunks = [];
    let offset = 8; // Skip PNG signature
    
    try {
      while (offset < binaryData.length - 8) {
        // Read chunk length (4 bytes, big-endian)
        const length = (binaryData.charCodeAt(offset) << 24) | 
                      (binaryData.charCodeAt(offset + 1) << 16) |
                      (binaryData.charCodeAt(offset + 2) << 8) | 
                      binaryData.charCodeAt(offset + 3);
        offset += 4;

        // Read chunk type (4 bytes)
        const type = binaryData.substring(offset, offset + 4);
        offset += 4;

        // Read chunk data
        const data = binaryData.substring(offset, offset + length);
        offset += length;

        // Skip CRC (4 bytes)
        offset += 4;

        chunks.push({ type, length, data });

        // Safety check
        if (length > 10000000 || offset > binaryData.length) {
          break;
        }
      }
    } catch (error) {
      console.error('Error parsing chunks:', error);
    }
    
    return chunks;
  }
}