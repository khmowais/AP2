import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseStoredRelease, type AppRelease } from '@/domain/app-update';

const UPDATE_STATE_KEY = 'ap2.update.state.v1';

export type StoredUpdateState = {
  lastCheckedAt: string | null;
  release: AppRelease | null;
};

export const EMPTY_UPDATE_STATE: StoredUpdateState = {
  lastCheckedAt: null,
  release: null,
};

export async function readUpdateState(): Promise<StoredUpdateState> {
  try {
    const raw = await AsyncStorage.getItem(UPDATE_STATE_KEY);
    if (!raw) return EMPTY_UPDATE_STATE;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return EMPTY_UPDATE_STATE;

    const record = parsed as Record<string, unknown>;
    const lastCheckedAt =
      typeof record.lastCheckedAt === 'string' && !Number.isNaN(Date.parse(record.lastCheckedAt))
        ? record.lastCheckedAt
        : null;

    return {
      lastCheckedAt,
      release: parseStoredRelease(record.release),
    };
  } catch (error) {
    console.warn('Ignoring unreadable update state', error);
    return EMPTY_UPDATE_STATE;
  }
}

export async function writeUpdateState(state: StoredUpdateState): Promise<void> {
  await AsyncStorage.setItem(UPDATE_STATE_KEY, JSON.stringify(state));
}
