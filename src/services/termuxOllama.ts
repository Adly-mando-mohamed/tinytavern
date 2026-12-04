import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

export interface TermuxOllamaStatus {
  installed: boolean;
  permissionGranted: boolean;
}

interface TermuxOllamaNativeModule {
  getStatus(): Promise<TermuxOllamaStatus>;
  openTermux(): Promise<void>;
  openPermissionSettings(): Promise<void>;
  startOllama(): Promise<void>;
  stopOllama(): Promise<void>;
}

const nativeModule = Platform.OS === 'android'
  ? requireNativeModule<TermuxOllamaNativeModule>('TermuxOllama')
  : null;

export const TermuxOllamaService = {
  isSupported: Platform.OS === 'android',

  async getStatus(): Promise<TermuxOllamaStatus> {
    if (!nativeModule) return { installed: false, permissionGranted: false };
    return nativeModule.getStatus();
  },

  async openTermux(): Promise<void> {
    if (!nativeModule) throw new Error('Termux integration is available on Android only.');
    await nativeModule.openTermux();
  },

  async openPermissionSettings(): Promise<void> {
    if (!nativeModule) throw new Error('Termux integration is available on Android only.');
    await nativeModule.openPermissionSettings();
  },

  async startOllama(): Promise<void> {
    if (!nativeModule) throw new Error('Termux integration is available on Android only.');
    await nativeModule.startOllama();
  },

  async stopOllama(): Promise<void> {
    if (!nativeModule) throw new Error('Termux integration is available on Android only.');
    await nativeModule.stopOllama();
  },
};
