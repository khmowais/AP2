import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'ap2.remote.token.v1';
export type TokenStorageKind = 'keystore' | 'unavailable';

/**
 * The remote token is written to expo-secure-store, backed by the Android
 * Keystore. It is never written to AsyncStorage or the JS bundle.
 */
export async function tokenStorageKind(): Promise<TokenStorageKind> {
  try {
    return (await SecureStore.isAvailableAsync()) ? 'keystore' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function saveRemoteToken(token: string): Promise<TokenStorageKind> {
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
  return 'keystore';
}

export async function readRemoteToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.warn('Stored remote token could not be read', error);
    return null;
  }
}

export async function deleteRemoteToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.warn('Stored remote token could not be deleted', error);
  }
}
