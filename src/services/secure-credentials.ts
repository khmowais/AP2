import { Platform } from 'react-native';

import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'ap2.remote.token.v1';
const WEB_TOKEN_KEY = 'ap2.remote.token.web.v1';

export type TokenStorageKind = 'keystore' | 'web-preview' | 'unavailable';

/**
 * The remote token is written to expo-secure-store, which is backed by the
 * Android Keystore / iOS Keychain. The browser preview has no keystore, so it
 * falls back to localStorage and is reported as insecure in the UI.
 */
export async function tokenStorageKind(): Promise<TokenStorageKind> {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? 'web-preview' : 'unavailable';
  }
  try {
    return (await SecureStore.isAvailableAsync()) ? 'keystore' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

function webStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function saveRemoteToken(token: string): Promise<TokenStorageKind> {
  if (Platform.OS === 'web') {
    const storage = webStorage();
    if (!storage) throw new Error('Browser storage is unavailable, so the token cannot be saved.');
    storage.setItem(WEB_TOKEN_KEY, token);
    return 'web-preview';
  }

  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
  return 'keystore';
}

export async function readRemoteToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webStorage()?.getItem(WEB_TOKEN_KEY) ?? null;
  }
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.warn('Stored remote token could not be read', error);
    return null;
  }
}

export async function deleteRemoteToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webStorage()?.removeItem(WEB_TOKEN_KEY);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.warn('Stored remote token could not be deleted', error);
  }
}
