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
  LOG_ENTRY_LIMIT,
  sortLogEntries,
  type LogEntry,
  type LogEntryInput,
} from '@/domain/logbook';
import { readLogEntries, writeLogEntries } from '@/services/logbook-storage';

export type LogbookContextValue = {
  entries: LogEntry[];
  isHydrating: boolean;
  addEntry: (input: LogEntryInput) => LogEntry | null;
  updateEntry: (id: string, input: LogEntryInput) => boolean;
  removeEntry: (id: string) => void;
};

const LogbookContext = createContext<LogbookContextValue | null>(null);

function createEntryId(): string {
  return `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function LogbookProvider({ children }: PropsWithChildren) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [isHydrating, setIsHydrating] = useState(true);
  const entriesRef = useRef<LogEntry[]>([]);
  const hydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    readLogEntries()
      .then((stored) => {
        if (cancelled) return;
        const sorted = sortLogEntries(stored);
        entriesRef.current = sorted;
        setEntries(sorted);
      })
      .catch((error: unknown) => {
        console.warn('Could not restore the logbook', error);
      })
      .finally(() => {
        if (cancelled) return;
        hydratedRef.current = true;
        setIsHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: readonly LogEntry[]) => {
    const sorted = sortLogEntries(next).slice(0, LOG_ENTRY_LIMIT);
    entriesRef.current = sorted;
    setEntries(sorted);
    writeLogEntries(sorted).catch((error: unknown) => {
      console.warn('Logbook changes could not be saved', error);
    });
  }, []);

  const addEntry = useCallback(
    (input: LogEntryInput): LogEntry | null => {
      if (!hydratedRef.current) return null;

      const entry: LogEntry = {
        ...input,
        id: createEntryId(),
        createdAt: new Date().toISOString(),
      };
      persist([entry, ...entriesRef.current]);
      return entry;
    },
    [persist],
  );

  const updateEntry = useCallback(
    (id: string, input: LogEntryInput): boolean => {
      if (!hydratedRef.current) return false;

      const existing = entriesRef.current.find((entry) => entry.id === id);
      if (!existing) return false;

      persist(
        entriesRef.current.map((entry) =>
          entry.id === id ? { ...existing, ...input } : entry,
        ),
      );
      return true;
    },
    [persist],
  );

  const removeEntry = useCallback(
    (id: string) => {
      if (!hydratedRef.current) return;
      persist(entriesRef.current.filter((entry) => entry.id !== id));
    },
    [persist],
  );

  const value = useMemo<LogbookContextValue>(
    () => ({ entries, isHydrating, addEntry, updateEntry, removeEntry }),
    [addEntry, entries, isHydrating, removeEntry, updateEntry],
  );

  return <LogbookContext value={value}>{children}</LogbookContext>;
}

export function useLogbook(): LogbookContextValue {
  const context = useContext(LogbookContext);
  if (!context) {
    throw new Error('useLogbook must be used inside LogbookProvider');
  }
  return context;
}
