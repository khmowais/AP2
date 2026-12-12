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
import { AppState } from 'react-native';

import { appConfig } from '@/constants/config';
import type { RepeaterActivity } from '@/domain/types';
import { useConnectivity } from '@/hooks/use-connectivity';
import { fetchRepeaterActivity } from '@/services/activity-service';
import { readCachedActivity, writeCachedActivity } from '@/services/storage';
import { useNow } from '@/hooks/use-now';

export type ActivityStatus =
  | 'not-configured'
  | 'offline'
  | 'loading'
  | 'live'
  | 'stale'
  | 'error';

export type ActivityContextValue = {
  activity: RepeaterActivity | null;
  lastFetchedAt: string | null;
  status: ActivityStatus;
  error: string | null;
  isConfigured: boolean;
  isFetching: boolean;
  refresh: () => Promise<void>;
};

const ActivityContext = createContext<ActivityContextValue | null>(null);

function toActivityErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The repeater control system did not respond in time.';
  }
  if (error instanceof Error && error.name === 'ActivityValidationError') {
    return 'The repeater control system returned an unsupported response.';
  }
  return 'The repeater control system is temporarily unavailable.';
}

export function ActivityProvider({ children }: PropsWithChildren) {
  const connectivity = useConnectivity();
  const isConfigured = appConfig.repeaterActivityUrl !== null;
  const now = useNow(30_000, isConfigured);
  const [activity, setActivity] = useState<RepeaterActivity | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    readCachedActivity()
      .then((cached) => {
        if (cancelled || !cached) return;
        setActivity(cached.activity);
        setLastFetchedAt(cached.savedAt);
      })
      .catch((cacheError: unknown) => {
        console.warn('Could not hydrate activity cache', cacheError);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!isConfigured || inFlightRef.current) return;

    inFlightRef.current = true;
    setIsFetching(true);
    setError(null);

    try {
      const nextActivity = await fetchRepeaterActivity();
      const fetchedAt = new Date().toISOString();
      setActivity(nextActivity);
      setLastFetchedAt(fetchedAt);

      try {
        await writeCachedActivity(nextActivity);
      } catch (cacheError) {
        console.warn('Live activity could not be cached', cacheError);
      }
    } catch (activityError) {
      console.warn('Live activity fetch failed', activityError);
      setError(toActivityErrorMessage(activityError));
    } finally {
      inFlightRef.current = false;
      setIsFetching(false);
    }
  }, [isConfigured]);

  useEffect(() => {
    if (!isConfigured || !connectivity.isOnline) return;

    let interval: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (interval) return;
      void refresh();
      interval = setInterval(() => {
        void refresh();
      }, appConfig.activityPollIntervalMs);
    };

    const stop = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    if (AppState.currentState === 'active') {
      start();
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        start();
      } else {
        stop();
      }
    });

    return () => {
      stop();
      subscription.remove();
    };
  }, [connectivity.isOnline, isConfigured, refresh]);

  const status = useMemo<ActivityStatus>(() => {
    if (!isConfigured) return 'not-configured';
    if (connectivity.isOffline) return 'offline';
    if (!activity && isFetching) return 'loading';
    if (error && !activity) return 'error';
    if (!activity) return 'error';

    const generatedAt = Date.parse(activity.generatedAt);
    const isFresh =
      !error && now - generatedAt <= appConfig.activityStaleAfterMs;
    return isFresh ? 'live' : 'stale';
  }, [activity, connectivity.isOffline, error, isConfigured, isFetching, now]);

  const value = useMemo<ActivityContextValue>(
    () => ({
      activity,
      lastFetchedAt,
      status,
      error,
      isConfigured,
      isFetching,
      refresh,
    }),
    [activity, lastFetchedAt, status, error, isConfigured, isFetching, refresh],
  );

  return <ActivityContext value={value}>{children}</ActivityContext>;
}

export function useActivity(): ActivityContextValue {
  const context = useContext(ActivityContext);
  if (!context) {
    throw new Error('useActivity must be used inside ActivityProvider');
  }
  return context;
}
