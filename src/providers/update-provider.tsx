import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { supportedAbisSync } from 'react-native-device-info';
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
import {
  isReleaseNewer,
  type AppRelease,
  type InstalledVersion,
} from '@/domain/app-update';
import { ReleaseFeedError, fetchLatestRelease } from '@/services/release-feed';
import { readUpdateState, writeUpdateState } from '@/services/update-storage';

export type UpdateStatus = 'idle' | 'checking' | 'up-to-date' | 'available' | 'error';

export type UpdateContextValue = {
  status: UpdateStatus;
  release: AppRelease | null;
  lastCheckedAt: string | null;
  error: string | null;
  installed: InstalledVersion;
  supportedAbis: string[];
  dismissed: boolean;
  checkNow: () => Promise<void>;
  dismiss: () => void;
  restore: () => void;
};

const UpdateContext = createContext<UpdateContextValue | null>(null);

function installedVersion(): InstalledVersion {
  const configVersion = Constants.expoConfig?.version ?? '0.0.0';
  const configBuild = Constants.expoConfig?.android?.versionCode;
  const buildRaw = Application.nativeBuildVersion ?? (configBuild ? String(configBuild) : null);
  const buildNumber = buildRaw && /^\d+$/.test(buildRaw) ? Number(buildRaw) : null;

  return {
    version: Application.nativeApplicationVersion ?? configVersion,
    buildNumber,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof ReleaseFeedError) return error.message;
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The update check timed out. Try again later.';
  }
  return 'Could not check for updates. Try again later.';
}

export function UpdateProvider({ children }: PropsWithChildren) {
  const installed = useMemo(() => installedVersion(), []);
  const [supportedAbis] = useState<string[]>(() => {
    try {
      return supportedAbisSync() ?? [];
    } catch {
      return [];
    }
  });
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const checkingRef = useRef(false);
  const releaseRef = useRef<AppRelease | null>(null);

  const runCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    setStatus('checking');
    setError(null);

    try {
      const nextRelease = await fetchLatestRelease();
      const checkedAt = new Date().toISOString();
      const shouldUpdate = Boolean(nextRelease && isReleaseNewer(nextRelease, installed));

      releaseRef.current = shouldUpdate ? nextRelease : null;
      setLastCheckedAt(checkedAt);
      setRelease(nextRelease);
      setStatus(shouldUpdate ? 'available' : 'up-to-date');
      setDismissed(false);

      try {
        await writeUpdateState({ lastCheckedAt: checkedAt, release: releaseRef.current });
      } catch (storageError) {
        console.warn('Update check state could not be saved', storageError);
      }
    } catch (checkError) {
      setStatus('error');
      setError(errorMessage(checkError));

      const checkedAt = new Date().toISOString();
      setLastCheckedAt(checkedAt);
      try {
        await writeUpdateState({ lastCheckedAt: checkedAt, release: releaseRef.current });
      } catch (storageError) {
        console.warn('Update check state could not be saved', storageError);
      }
    } finally {
      checkingRef.current = false;
    }
  }, [installed]);

  useEffect(() => {
    let cancelled = false;

    readUpdateState()
      .then((state) => {
        if (cancelled) return;
        setLastCheckedAt(state.lastCheckedAt);

        if (state.release && isReleaseNewer(state.release, installed)) {
          releaseRef.current = state.release;
          setRelease(state.release);
          setStatus('available');
        }

        const lastCheck = state.lastCheckedAt ? Date.parse(state.lastCheckedAt) : 0;
        if (Date.now() - lastCheck >= appConfig.updateCheckIntervalMs) {
          void runCheck();
        }
      })
      .catch(() => {
        void runCheck();
      });

    return () => {
      cancelled = true;
    };
  }, [installed, runCheck]);

  const checkNow = useCallback(async () => {
    await runCheck();
  }, [runCheck]);

  const dismiss = useCallback(() => setDismissed(true), []);
  const restore = useCallback(() => setDismissed(false), []);

  const value = useMemo<UpdateContextValue>(
    () => ({
      status,
      release,
      lastCheckedAt,
      error,
      installed,
      supportedAbis,
      dismissed,
      checkNow,
      dismiss,
      restore,
    }),
    [
      status,
      release,
      lastCheckedAt,
      error,
      installed,
      supportedAbis,
      dismissed,
      checkNow,
      dismiss,
      restore,
    ],
  );

  return <UpdateContext value={value}>{children}</UpdateContext>;
}

export function useUpdates(): UpdateContextValue {
  const context = useContext(UpdateContext);
  if (!context) {
    throw new Error('useUpdates must be used inside UpdateProvider');
  }
  return context;
}
