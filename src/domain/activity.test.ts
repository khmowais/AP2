import { describe, expect, it } from 'vitest';

import {
  activityLabel,
  findRepeaterActivity,
  formatRelativeTime,
} from '@/domain/activity';
import type { RepeaterActivity } from '@/domain/types';

const activity: RepeaterActivity = {
  generatedAt: '2026-12-12T12:00:00.000Z',
  source: 'Demo test adapter',
  repeaters: [
    { repeaterId: 'demo-repeater-islamabad-2m', status: 'active', lastHeardAt: '2026-12-12T11:59:30.000Z' },
    { repeaterId: 'demo-repeater-2m', status: 'idle' },
  ],
};

describe('findRepeaterActivity', () => {
  it('returns the matching entry', () => {
    expect(findRepeaterActivity(activity, 'demo-repeater-2m')?.status).toBe('idle');
  });

  it('returns undefined for missing or null activity', () => {
    expect(findRepeaterActivity(activity, 'missing')).toBeUndefined();
    expect(findRepeaterActivity(null, 'demo-repeater-islamabad-2m')).toBeUndefined();
  });
});

describe('activityLabel', () => {
  it('maps every supported status to a human label', () => {
    expect(activityLabel('active')).toBe('Active now');
    expect(activityLabel('idle')).toBe('Idle');
    expect(activityLabel('offline')).toBe('Offline');
    expect(activityLabel('unknown')).toBe('Unknown');
    expect(activityLabel(undefined)).toBe('No live data');
  });
});

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-12T12:00:00.000Z');

  it('handles just-now timestamps', () => {
    expect(formatRelativeTime('2026-12-12T11:59:40.000Z', now)).toBe('just now');
  });

  it('formats minutes, hours and days', () => {
    expect(formatRelativeTime('2026-12-12T11:55:00.000Z', now)).toBe('5 min ago');
    expect(formatRelativeTime('2026-12-12T10:00:00.000Z', now)).toBe('2 hr ago');
    expect(formatRelativeTime('2026-12-09T12:00:00.000Z', now)).toBe('3 days ago');
  });

  it('handles future timestamps without negative output', () => {
    expect(formatRelativeTime('2026-12-12T12:01:00.000Z', now)).toBe('just now');
  });

  it('handles invalid timestamps', () => {
    expect(formatRelativeTime('not-a-date', now)).toBe('Unknown time');
  });
});
