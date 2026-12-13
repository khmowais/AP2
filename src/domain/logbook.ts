import { z } from 'zod';

import { normalizeSearchText } from '@/domain/search';
import { bandSchema, type Band } from '@/domain/types';

/**
 * Local contact log.
 *
 * Entries live only in AsyncStorage on this device. Nothing here is uploaded
 * or merged into the shared operator directory.
 */

export const LOG_MODES = [
  'FM',
  'SSB',
  'CW',
  'AM',
  'DMR',
  'C4FM',
  'D-STAR',
  'FT8',
  'FT4',
  'RTTY',
  'PSK31',
  'Packet',
  'Other',
] as const;

export type LogMode = (typeof LOG_MODES)[number];

export const LOG_ENTRY_LIMIT = 1000;

const logDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date in YYYY-MM-DD format')
  .refine(isValidLogDate, 'Enter a real calendar date');

const callsignSchema = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[A-Z0-9/]+$/, 'Callsigns use uppercase letters, digits and "/"');

export const logEntryInputSchema = z.object({
  callsign: callsignSchema,
  date: logDateSchema,
  band: bandSchema.nullable(),
  mode: z.enum(LOG_MODES).nullable(),
  frequencyMHz: z.number().positive().max(30000).nullable(),
  rstSent: z.string().trim().max(8).optional(),
  rstReceived: z.string().trim().max(8).optional(),
  notes: z.string().trim().max(500).optional(),
});

export type LogEntryInput = z.infer<typeof logEntryInputSchema>;

export const logEntrySchema = logEntryInputSchema.extend({
  id: z.string().min(1).max(64),
  createdAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Expected an ISO date'),
});

export type LogEntry = z.infer<typeof logEntrySchema>;

/** Strict calendar validation; rejects 2026-02-30 and similar values. */
export function isValidLogDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Local calendar date, not UTC, so a late-evening contact stays on today. */
export function todayLogDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatLogDate(value: string): string {
  if (!isValidLogDate(value)) return value;
  const [year, month, day] = value.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Accepts `145.5`, `145,5` and `145.500 MHz`. */
export function parseLogFrequency(value: string): number | null | 'invalid' {
  const trimmed = value.trim().toLowerCase().replace(/\s*mhz$/, '').replace(',', '.');
  if (trimmed.length === 0) return null;

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 30000) return 'invalid';
  return parsed;
}

/**
 * Pakistan is ITU Region 3. Ranges are intentionally conservative so an
 * out-of-band frequency does not silently claim the wrong band.
 */
const FREQUENCY_BANDS: readonly { band: Band; min: number; max: number }[] = [
  { band: '160m', min: 1.8, max: 2.0 },
  { band: '80m', min: 3.5, max: 4.0 },
  { band: '60m', min: 5.3, max: 5.4 },
  { band: '40m', min: 7.0, max: 7.3 },
  { band: '30m', min: 10.1, max: 10.15 },
  { band: '20m', min: 14.0, max: 14.35 },
  { band: '17m', min: 18.068, max: 18.168 },
  { band: '15m', min: 21.0, max: 21.45 },
  { band: '12m', min: 24.89, max: 24.99 },
  { band: '10m', min: 28.0, max: 29.7 },
  { band: '6m', min: 50.0, max: 54.0 },
  { band: '2m', min: 144.0, max: 148.0 },
  { band: '70cm', min: 430.0, max: 440.0 },
  { band: '23cm', min: 1240.0, max: 1300.0 },
  { band: '13cm', min: 2300.0, max: 2450.0 },
];

/** Maps a working frequency to its amateur band, or null when it is not recognised. */
export function bandForFrequency(frequencyMHz: number): Band | null {
  if (!Number.isFinite(frequencyMHz) || frequencyMHz <= 0) return null;
  const match = FREQUENCY_BANDS.find(
    (range) => frequencyMHz >= range.min && frequencyMHz <= range.max,
  );
  return match?.band ?? null;
}

export function sortLogEntries(entries: readonly LogEntry[]): LogEntry[] {
  return [...entries].sort(
    (left, right) =>
      right.date.localeCompare(left.date) ||
      right.createdAt.localeCompare(left.createdAt) ||
      right.id.localeCompare(left.id),
  );
}

/** Callsign-first search over the local log; notes and band are searchable too. */
export function searchLogEntries(entries: readonly LogEntry[], query: string): LogEntry[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) return [...entries];

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return entries.filter((entry) => {
    const haystack = normalizeSearchText(
      [
        entry.callsign,
        entry.date,
        entry.band ?? '',
        entry.mode ?? '',
        entry.frequencyMHz === null ? '' : entry.frequencyMHz.toFixed(3),
        entry.rstSent ?? '',
        entry.rstReceived ?? '',
        entry.notes ?? '',
      ].join(' '),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function logEntryDetail(entry: LogEntry): string {
  const parts: string[] = [];
  if (entry.band) parts.push(entry.band);
  if (entry.mode) parts.push(entry.mode);
  if (entry.frequencyMHz !== null) parts.push(`${entry.frequencyMHz.toFixed(3)} MHz`);
  return parts.join(' · ');
}
