import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { appConfig } from '@/constants/config';
import { useConnectivity } from '@/hooks/use-connectivity';
import type { DirectoryDataset, Operator, Repeater } from '@/domain/types';
import {
  fetchRemoteDataset,
  loadBundledDataset,
} from '@/services/directory-service';
import { readCachedDirectory, writeCachedDirectory } from '@/services/storage';

export type DirectorySource = 'bundled' | 'cache' | 'remote';

export type DirectoryContextValue = {
  dataset: DirectoryDataset;
  operators: Operator[];
  repeaters: Repeater[];
  source: DirectorySource;
  cachedAt: string | null;
  lastCheckedAt: string | null;
  isSyncing: boolean;
  syncError: string | null;
  canSync: boolean;
  refresh: () => Promise<void>;
};

const DirectoryContext = createContext<DirectoryContextValue | null>(null);

const bundledDataset = loadBundledDataset();

function toSyncErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The update timed out. Check your connection and try again.';
  }
  if (error instanceof Error && error.name === 'DatasetValidationError') {
    return 'The update server returned data this version of the app cannot use.';
  }
  return 'Could not reach the directory update server. The offline copy is still available.';
}

export function DirectoryProvider({ children }: PropsWithChildren) {
  const [dataset, setDataset] = useState<DirectoryDataset>(bundledDataset);
  const [source, setSource] = useState<DirectorySource>('bundled');
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isSyncingRef = useRef(false);
  const lastAttemptRef = useRef(0);
  const datasetRef = useRef(dataset);
  const connectivity = useConnectivity();

  useEffect(() => {
    datasetRef.current = dataset;
  }, [dataset]);

  useEffect(() => {
    let cancelled = false;

    readCachedDirectory()
      .then((cached) => {
        if (cancelled || !cached) return;

        setCachedAt(cached.savedAt);
        setLastCheckedAt(cached.savedAt);

        if (Date.parse(cached.dataset.generatedAt) > Date.parse(datasetRef.current.generatedAt)) {
          datasetRef.current = cached.dataset;
          setDataset(cached.dataset);
          setSource('cache');
        }
      })
      .catch((error: unknown) => {
        console.warn('Could not hydrate directory cache', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!appConfig.directoryDataUrl) {
      setSyncError('No directory update endpoint is configured for this build.');
      return;
    }
    if (isSyncingRef.current) return;

    isSyncingRef.current = true;
    lastAttemptRef.current = Date.now();
    setIsSyncing(true);
    setSyncError(null);

    try {
      const { dataset: remoteDataset, fetchedAt } = await fetchRemoteDataset(
        appConfig.directoryDataUrl,
      );

      setLastCheckedAt(fetchedAt);

      if (Date.parse(remoteDataset.generatedAt) > Date.parse(datasetRef.current.generatedAt)) {
        datasetRef.current = remoteDataset;
        setDataset(remoteDataset);
        setSource('remote');

        try {
          await writeCachedDirectory(remoteDataset);
        } catch (cacheError) {
          console.warn('Updated directory could not be cached', cacheError);
        }
      }
    } catch (error) {
      console.warn('Directory sync failed', error);
      setSyncError(toSyncErrorMessage(error));
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!connectivity.isOnline || !appConfig.directoryDataUrl) return;

    const lastSuccessfulCheck = lastCheckedAt ? Date.parse(lastCheckedAt) : 0;
    if (Date.now() - lastSuccessfulCheck < appConfig.automaticSyncIntervalMs) return;
    if (Date.now() - lastAttemptRef.current < 60_000) return;

    void refresh();
  }, [connectivity.isOnline, lastCheckedAt, refresh]);

  const value = useMemo<DirectoryContextValue>(
    () => ({
      dataset,
      operators: dataset.operators,
      repeaters: dataset.repeaters,
      source,
      cachedAt,
      lastCheckedAt,
      isSyncing,
      syncError,
      canSync: appConfig.directoryDataUrl !== null,
      refresh,
    }),
    [dataset, source, cachedAt, lastCheckedAt, isSyncing, syncError, refresh],
  );

  return <DirectoryContext value={value}>{children}</DirectoryContext>;
}

export function useDirectory(): DirectoryContextValue {
  const context = useContext(DirectoryContext);
  if (!context) {
    throw new Error('useDirectory must be used inside DirectoryProvider');
  }
  return context;
}
