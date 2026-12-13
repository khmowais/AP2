import { describe, expect, it } from 'vitest';

import {
  bandForFrequency,
  formatLogDate,
  isValidLogDate,
  logEntryDetail,
  logEntryInputSchema,
  logEntrySchema,
  parseLogFrequency,
  searchLogEntries,
  sortLogEntries,
  todayLogDate,
  type LogEntry,
} from '@/domain/logbook';

function entry(overrides: Partial<LogEntry> = {}): LogEntry {
  return {
    id: 'log-1',
    callsign: 'AP2TEST',
    date: '2026-12-12',
    band: '2m',
    mode: 'FM',
    frequencyMHz: 145.5,
    rstSent: '59',
    rstReceived: '59',
    notes: 'First contact',
    createdAt: '2026-12-12T10:00:00.000Z',
    ...overrides,
  };
}

describe('logbook domain', () => {
  it('accepts a valid contact', () => {
    const result = logEntrySchema.safeParse(entry());
    expect(result.success).toBe(true);
  });

  it('rejects lowercase callsigns', () => {
    const result = logEntryInputSchema.safeParse({
      callsign: 'ap2test',
      date: '2026-12-12',
      band: null,
      mode: null,
      frequencyMHz: null,
    });
    expect(result.success).toBe(false);
  });

  it('rejects impossible calendar dates', () => {
    expect(isValidLogDate('2026-02-30')).toBe(false);
    expect(isValidLogDate('2025-02-29')).toBe(false);
    expect(isValidLogDate('2024-02-29')).toBe(true);
  });

  it('formats dates for display', () => {
    expect(formatLogDate('2026-12-13')).toBe('13 Dec 2026');
  });

  it('builds a local date string', () => {
    expect(todayLogDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });

  it('parses frequency input', () => {
    expect(parseLogFrequency('145.500')).toBe(145.5);
    expect(parseLogFrequency('145,5')).toBe(145.5);
    expect(parseLogFrequency('145.5 MHz')).toBe(145.5);
    expect(parseLogFrequency('')).toBeNull();
    expect(parseLogFrequency('abc')).toBe('invalid');
    expect(parseLogFrequency('0')).toBe('invalid');
    expect(parseLogFrequency('30001')).toBe('invalid');
    expect(parseLogFrequency('-1')).toBe('invalid');
  });

  it('rejects unsupported bands and modes', () => {
    const base = {
      callsign: 'AP2TEST',
      date: '2026-12-12',
      band: null,
      mode: null,
      frequencyMHz: null,
    };
    expect(logEntryInputSchema.safeParse({ ...base, band: '4m' }).success).toBe(false);
    expect(logEntryInputSchema.safeParse({ ...base, mode: 'USB' }).success).toBe(false);
  });

  it('derives the band from a frequency', () => {
    expect(bandForFrequency(144.0)).toBe('2m');
    expect(bandForFrequency(145.725)).toBe('2m');
    expect(bandForFrequency(438.2)).toBe('70cm');
    expect(bandForFrequency(7.074)).toBe('40m');
    expect(bandForFrequency(14.074)).toBe('20m');
    expect(bandForFrequency(50.1)).toBe('6m');
    expect(bandForFrequency(1240)).toBe('23cm');
    expect(bandForFrequency(2400)).toBe('13cm');
    expect(bandForFrequency(100)).toBeNull();
    expect(bandForFrequency(0)).toBeNull();
    expect(bandForFrequency(Number.NaN)).toBeNull();
  });

  it('rejects invalid stored timestamps', () => {
    expect(
      logEntrySchema.safeParse(entry({ createdAt: 'not-a-date' })).success,
    ).toBe(false);
  });

  it('rejects over-long notes', () => {
    expect(
      logEntryInputSchema.safeParse({
        callsign: 'AP2TEST',
        date: '2026-12-12',
        band: null,
        mode: null,
        frequencyMHz: null,
        notes: 'x'.repeat(501),
      }).success,
    ).toBe(false);
  });

  it('sorts newest contacts first', () => {
    const older = entry({ id: 'log-2', date: '2026-12-10' });
    const newer = entry({ id: 'log-3', date: '2026-12-13' });
    expect(sortLogEntries([older, newer]).map((item) => item.id)).toEqual(['log-3', 'log-2']);
  });

  it('breaks same-day ties by creation time and id', () => {
    const first = entry({ id: 'log-a', createdAt: '2026-12-13T08:00:00.000Z' });
    const second = entry({ id: 'log-b', createdAt: '2026-12-13T09:00:00.000Z' });
    const third = entry({ id: 'log-c', createdAt: '2026-12-13T09:00:00.000Z' });
    expect(sortLogEntries([first, second, third]).map((item) => item.id)).toEqual([
      'log-c',
      'log-b',
      'log-a',
    ]);
  });

  it('formats the compact detail line', () => {
    expect(logEntryDetail(entry())).toBe('2m · FM · 145.500 MHz');
    expect(
      logEntryDetail(entry({ band: null, mode: null, frequencyMHz: null })),
    ).toBe('');
    expect(logEntryDetail(entry({ mode: null, frequencyMHz: null }))).toBe('2m');
  });

  it('leaves invalid dates untouched', () => {
    expect(formatLogDate('not-a-date')).toBe('not-a-date');
  });

  it('searches callsign, notes and band', () => {
    const entries = [
      entry(),
      entry({ id: 'log-2', callsign: 'AP5XYZ', notes: 'Mountain top', band: '70cm' }),
    ];

    expect(searchLogEntries(entries, 'ap5').map((item) => item.id)).toEqual(['log-2']);
    expect(searchLogEntries(entries, 'mountain').map((item) => item.id)).toEqual(['log-2']);
    expect(searchLogEntries(entries, '2m').map((item) => item.id)).toEqual(['log-1']);
    expect(searchLogEntries(entries, '')).toHaveLength(2);
  });

  it('handles contacts with empty optional fields', () => {
    const sparse = entry({
      band: null,
      mode: null,
      frequencyMHz: null,
      rstSent: undefined,
      rstReceived: undefined,
      notes: undefined,
    });
    expect(searchLogEntries([sparse], '2m')).toHaveLength(0);
    expect(searchLogEntries([sparse], '2026-12-12')).toHaveLength(1);
    expect(searchLogEntries([sparse], '59')).toHaveLength(0);
  });

  it('matches RST reports and frequency digits', () => {
    expect(searchLogEntries([entry()], '59')).toHaveLength(1);
    expect(searchLogEntries([entry()], '145.5')).toHaveLength(1);
  });
});
