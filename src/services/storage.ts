import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  directoryDatasetSchema,
  repeaterActivitySchema,
  type DirectoryDataset,
  type RepeaterActivity,
} from '@/domain/types';

const DIRECTORY_CACHE_KEY = 'ap2.directory.cache.v1';
const ACTIVITY_CACHE_KEY = 'ap2.activity.cache.v1';

export type CachedDirectory = {
  savedAt: string;
  dataset: DirectoryDataset;
};

export type CachedActivity = {
  savedAt: string;
  activity: RepeaterActivity;
};

/**
 * Cache reads are defensive: a schema change, interrupted write or a corrupted
 * value must never prevent the bundled offline directory from loading.
 */
export async function readCachedDirectory(): Promise<CachedDirectory | null> {
  try {
    const raw = await AsyncStorage.getItem(DIRECTORY_CACHE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('savedAt' in parsed) ||
      !('dataset' in parsed)
    ) {
      return null;
    }

    const savedAt = (parsed as { savedAt: unknown }).savedAt;
    if (typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt))) return null;

    const datasetResult = directoryDatasetSchema.safeParse(
      (parsed as { dataset: unknown }).dataset,
    );
    if (!datasetResult.success) return null;

    return { savedAt, dataset: datasetResult.data };
  } catch (error) {
    console.warn('Ignoring unreadable directory cache', error);
    return null;
  }
}

export async function writeCachedDirectory(dataset: DirectoryDataset): Promise<void> {
  const payload: CachedDirectory = { savedAt: new Date().toISOString(), dataset };
  await AsyncStorage.setItem(DIRECTORY_CACHE_KEY, JSON.stringify(payload));
}

export async function readCachedActivity(): Promise<CachedActivity | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVITY_CACHE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('savedAt' in parsed) ||
      !('activity' in parsed)
    ) {
      return null;
    }

    const savedAt = (parsed as { savedAt: unknown }).savedAt;
    if (typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt))) return null;

    const activityResult = repeaterActivitySchema.safeParse(
      (parsed as { activity: unknown }).activity,
    );
    if (!activityResult.success) return null;

    return { savedAt, activity: activityResult.data };
  } catch (error) {
    console.warn('Ignoring unreadable activity cache', error);
    return null;
  }
}

export async function writeCachedActivity(activity: RepeaterActivity): Promise<void> {
  const payload: CachedActivity = { savedAt: new Date().toISOString(), activity };
  await AsyncStorage.setItem(ACTIVITY_CACHE_KEY, JSON.stringify(payload));
}
