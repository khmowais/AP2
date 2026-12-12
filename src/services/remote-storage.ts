import AsyncStorage from '@react-native-async-storage/async-storage';

import { validateRemoteEndpoint } from '@/domain/remote-config';

const REMOTE_CONFIG_KEY = 'ap2.remote.config.v1';
const SYNC_STATE_KEY = 'ap2.sync.state.v1';

export type StoredRemoteConfig = {
  version: 1;
  endpoint: string;
  label: string;
  configuredAt: string;
};

export type StoredSyncState = {
  lastSyncedAt: string | null;
  lastOrigin: string | null;
  lastKind: 'local' | 'remote' | null;
};

export const EMPTY_SYNC_STATE: StoredSyncState = {
  lastSyncedAt: null,
  lastOrigin: null,
  lastKind: null,
};

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

export async function readRemoteConfig(): Promise<StoredRemoteConfig | null> {
  try {
    const raw = await AsyncStorage.getItem(REMOTE_CONFIG_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;

    const record = parsed as Record<string, unknown>;
    if (record.version !== 1) return null;
    if (typeof record.endpoint !== 'string' || typeof record.label !== 'string') return null;
    if (!isIsoDate(record.configuredAt)) return null;

    return {
      version: 1,
      endpoint: validateRemoteEndpoint(record.endpoint),
      label: record.label.slice(0, 80),
      configuredAt: record.configuredAt,
    };
  } catch (error) {
    console.warn('Ignoring unreadable remote configuration', error);
    return null;
  }
}

export async function writeRemoteConfig(config: StoredRemoteConfig): Promise<void> {
  await AsyncStorage.setItem(REMOTE_CONFIG_KEY, JSON.stringify(config));
}

export async function clearRemoteConfigRecord(): Promise<void> {
  await AsyncStorage.removeItem(REMOTE_CONFIG_KEY);
}

export async function readSyncState(): Promise<StoredSyncState> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_STATE_KEY);
    if (!raw) return EMPTY_SYNC_STATE;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return EMPTY_SYNC_STATE;

    const record = parsed as Record<string, unknown>;
    return {
      lastSyncedAt: isIsoDate(record.lastSyncedAt) ? record.lastSyncedAt : null,
      lastOrigin: typeof record.lastOrigin === 'string' ? record.lastOrigin : null,
      lastKind:
        record.lastKind === 'local' || record.lastKind === 'remote' ? record.lastKind : null,
    };
  } catch (error) {
    console.warn('Ignoring unreadable sync state', error);
    return EMPTY_SYNC_STATE;
  }
}

export async function writeSyncState(state: StoredSyncState): Promise<void> {
  await AsyncStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state));
}

export async function clearSyncState(): Promise<void> {
  await AsyncStorage.removeItem(SYNC_STATE_KEY);
}
