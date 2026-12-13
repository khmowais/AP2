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

import {
  endpointHost,
  maskToken,
  parseRemoteConfigLink,
  RemoteConfigError,
  type RemoteConfig,
} from '@/domain/remote-config';
import type { DirectoryDataset, Operator, Repeater } from '@/domain/types';
import {
  CsvImportError,
  emptyDataset,
  importCsvIntoDataset,
  type ImportSummary,
} from '@/services/csv-import';
import { pickCsvFile } from '@/services/local-import';
import { fetchRemoteCsv, RemoteSourceError } from '@/services/remote-source';
import {
  exportDownloadedCsvToDevice,
  getDownloadedCsvInfo,
  saveDownloadedCsv,
  type CsvExportStatus,
  type DownloadedCsvInfo,
} from '@/services/csv-export';
import { readCachedDirectory, writeCachedDirectory } from '@/services/storage';
import {
  clearRemoteConfigRecord,
  clearSyncState,
  readRemoteConfig,
  readSyncState,
  writeRemoteConfig,
  writeSyncState,
  type StoredRemoteConfig,
  type StoredSyncState,
} from '@/services/remote-storage';
import {
  deleteRemoteToken,
  readRemoteToken,
  saveRemoteToken,
  tokenStorageKind,
  type TokenStorageKind,
} from '@/services/secure-credentials';

export type RemoteStatus = {
  endpoint: string;
  host: string;
  label: string;
  configuredAt: string;
  tokenMasked: string | null;
  tokenStorage: TokenStorageKind;
};

export type DirectoryContextValue = {
  dataset: DirectoryDataset;
  operators: Operator[];
  repeaters: Repeater[];
  hasData: boolean;
  isHydrating: boolean;
  isImporting: boolean;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  lastSummary: ImportSummary | null;
  lastSyncedAt: string | null;
  lastSyncOrigin: string | null;
  remote: RemoteStatus | null;
  canDownloadRemote: boolean;
  downloadedCsv: DownloadedCsvInfo | null;
  isSavingCsv: boolean;
  saveCsvToPhone: () => Promise<CsvExportStatus>;
  importFromFile: () => Promise<ImportSummary | null>;
  refreshRemote: () => Promise<ImportSummary>;
  applyConfigLink: (link: string) => Promise<void>;
  saveManualConfig: (config: RemoteConfig) => Promise<void>;
  clearRemoteConfig: () => Promise<void>;
};

const DirectoryContext = createContext<DirectoryContextValue | null>(null);

function syncErrorMessage(error: unknown): string {
  if (error instanceof CsvImportError) return error.message;
  if (error instanceof RemoteSourceError) return error.message;
  if (error instanceof RemoteConfigError) return error.message;
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The download timed out. Check your connection and try again.';
  }
  return 'Could not download the data source. Check your connection and try again.';
}

export function DirectoryProvider({ children }: PropsWithChildren) {
  const [dataset, setDataset] = useState<DirectoryDataset>(() => emptyDataset());
  const [isHydrating, setIsHydrating] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<ImportSummary | null>(null);
  const [syncState, setSyncState] = useState<StoredSyncState>({
    lastSyncedAt: null,
    lastOrigin: null,
    lastKind: null,
  });
  const [remoteConfig, setRemoteConfig] = useState<StoredRemoteConfig | null>(null);
  const [tokenMasked, setTokenMasked] = useState<string | null>(null);
  const [tokenStorage, setTokenStorage] = useState<TokenStorageKind>('unavailable');
  const [downloadedCsv, setDownloadedCsv] = useState<DownloadedCsvInfo | null>(null);
  const [isSavingCsv, setIsSavingCsv] = useState(false);

  const datasetRef = useRef(dataset);
  const tokenRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    datasetRef.current = dataset;
  }, [dataset]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      readCachedDirectory(),
      readRemoteConfig(),
      readRemoteToken(),
      readSyncState(),
      tokenStorageKind(),
      getDownloadedCsvInfo().catch(() => null),
    ])
      .then(([cached, storedConfig, token, storedSync, storage, csvInfo]) => {
        if (cancelled) return;

        if (cached) {
          datasetRef.current = cached.dataset;
          setDataset(cached.dataset);
        }
        if (storedConfig) setRemoteConfig(storedConfig);
        if (token) {
          tokenRef.current = token;
          setTokenMasked(maskToken(token));
        }
        setSyncState(storedSync);
        setTokenStorage(storage);
        setDownloadedCsv(csvInfo);
      })
      .catch((error: unknown) => {
        console.warn('Could not restore saved directory state', error);
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistDataset = useCallback(async (next: DirectoryDataset) => {
    datasetRef.current = next;
    setDataset(next);
    try {
      await writeCachedDirectory(next);
    } catch (error) {
      console.warn('Imported directory could not be cached', error);
    }
  }, []);

  const persistSyncState = useCallback(async (next: StoredSyncState) => {
    setSyncState(next);
    try {
      await writeSyncState(next);
    } catch (error) {
      console.warn('Sync state could not be saved', error);
    }
  }, []);

  const applyImport = useCallback(
    async (text: string, originLabel: string, kind: 'local' | 'remote', sizeBytes?: number) => {
      const { dataset: next, summary } = importCsvIntoDataset({
        text,
        existing: datasetRef.current,
        origin: { label: originLabel, kind },
        sizeBytes,
      });

      await persistDataset(next);
      await persistSyncState({
        lastSyncedAt: summary.importedAt,
        lastOrigin: summary.origin,
        lastKind: kind,
      });

      if (kind === 'remote') {
        try {
          const csvInfo = await saveDownloadedCsv(text);
          setDownloadedCsv(csvInfo);
        } catch (error) {
          console.warn('The downloaded CSV could not be copied to app storage', error);
        }
      }

      setLastSummary(summary);
      setSyncError(null);
      return summary;
    },
    [persistDataset, persistSyncState],
  );

  const importFromFile = useCallback(async (): Promise<ImportSummary | null> => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setIsImporting(true);
    setSyncError(null);

    try {
      const picked = await pickCsvFile();
      if (!picked) return null;
      return await applyImport(picked.text, picked.name, 'local', picked.sizeBytes);
    } catch (error) {
      const message = syncErrorMessage(error);
      setSyncError(message);
      throw error instanceof CsvImportError ? error : new CsvImportError(message);
    } finally {
      busyRef.current = false;
      setIsImporting(false);
    }
  }, [applyImport]);

  const refreshRemote = useCallback(async (): Promise<ImportSummary> => {
    const config = remoteConfig;
    const token = tokenRef.current;

    if (!config) {
      const error = new RemoteConfigError('No remote data source is configured.');
      setSyncError(error.message);
      throw error;
    }
    if (!token) {
      const error = new RemoteConfigError(
        'The access token is missing. Apply the configuration link again.',
      );
      setSyncError(error.message);
      throw error;
    }
    if (busyRef.current) {
      throw new RemoteConfigError('Another import is already running.');
    }

    busyRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const { text, sizeBytes } = await fetchRemoteCsv({
        endpoint: config.endpoint,
        token,
        label: config.label,
      });
      return await applyImport(text, config.label, 'remote', sizeBytes);
    } catch (error) {
      setSyncError(syncErrorMessage(error));
      throw error;
    } finally {
      busyRef.current = false;
      setIsSyncing(false);
    }
  }, [applyImport, remoteConfig]);

  const storeConfig = useCallback(async (config: RemoteConfig) => {
    const storage = await saveRemoteToken(config.token);
    const record: StoredRemoteConfig = {
      version: 1,
      endpoint: config.endpoint,
      label: config.label,
      configuredAt: new Date().toISOString(),
    };
    await writeRemoteConfig(record);

    tokenRef.current = config.token;
    setTokenMasked(maskToken(config.token));
    setTokenStorage(storage);
    setRemoteConfig(record);
    setSyncError(null);
  }, []);

  const applyConfigLink = useCallback(
    async (link: string) => {
      const config = parseRemoteConfigLink(link);
      await storeConfig(config);
    },
    [storeConfig],
  );

  const saveManualConfig = useCallback(
    async (config: RemoteConfig) => {
      await storeConfig(config);
    },
    [storeConfig],
  );

  const clearRemoteConfig = useCallback(async () => {
    await deleteRemoteToken();
    await clearRemoteConfigRecord();
    await clearSyncState();
    tokenRef.current = null;
    setTokenMasked(null);
    setRemoteConfig(null);
    setSyncState({ lastSyncedAt: null, lastOrigin: null, lastKind: null });
    setSyncError(null);
  }, []);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const saveCsvToPhone = useCallback(async (): Promise<CsvExportStatus> => {
    setIsSavingCsv(true);
    try {
      return await exportDownloadedCsvToDevice();
    } finally {
      setIsSavingCsv(false);
    }
  }, []);

  const remote = useMemo<RemoteStatus | null>(() => {
    if (!remoteConfig) return null;
    return {
      endpoint: remoteConfig.endpoint,
      host: endpointHost(remoteConfig.endpoint),
      label: remoteConfig.label,
      configuredAt: remoteConfig.configuredAt,
      tokenMasked,
      tokenStorage,
    };
  }, [remoteConfig, tokenMasked, tokenStorage]);

  const value = useMemo<DirectoryContextValue>(
    () => ({
      dataset,
      operators: dataset.operators,
      repeaters: dataset.repeaters,
      hasData: dataset.operators.length > 0 || dataset.repeaters.length > 0,
      isHydrating,
      isImporting,
      isSyncing,
      syncError,
      clearSyncError,
      lastSummary,
      lastSyncedAt: syncState.lastSyncedAt,
      lastSyncOrigin: syncState.lastOrigin,
      remote,
      canDownloadRemote: remote !== null && tokenMasked !== null,
      downloadedCsv,
      isSavingCsv,
      saveCsvToPhone,
      importFromFile,
      refreshRemote,
      applyConfigLink,
      saveManualConfig,
      clearRemoteConfig,
    }),
    [
      dataset,
      isHydrating,
      isImporting,
      isSyncing,
      syncError,
      clearSyncError,
      lastSummary,
      syncState.lastSyncedAt,
      syncState.lastOrigin,
      remote,
      tokenMasked,
      downloadedCsv,
      isSavingCsv,
      saveCsvToPhone,
      importFromFile,
      refreshRemote,
      applyConfigLink,
      saveManualConfig,
      clearRemoteConfig,
    ],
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
