import AsyncStorage from '@react-native-async-storage/async-storage';

import { LOG_ENTRY_LIMIT, logEntrySchema, type LogEntry } from '@/domain/logbook';

const LOGBOOK_KEY = 'ap2.logbook.v1';

/**
 * Storage is defensive: one damaged row must not wipe the rest of the log.
 * Entries are capped so a misbehaving import cannot grow the store forever.
 */
export async function readLogEntries(): Promise<LogEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(LOGBOOK_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const entries: LogEntry[] = [];
    for (const candidate of parsed) {
      const result = logEntrySchema.safeParse(candidate);
      if (result.success) entries.push(result.data);
      if (entries.length >= LOG_ENTRY_LIMIT) break;
    }
    return entries;
  } catch (error) {
    console.warn('Ignoring unreadable logbook', error);
    return [];
  }
}

export async function writeLogEntries(entries: readonly LogEntry[]): Promise<void> {
  await AsyncStorage.setItem(LOGBOOK_KEY, JSON.stringify(entries.slice(0, LOG_ENTRY_LIMIT)));
}
