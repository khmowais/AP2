import type { RepeaterActivity, RepeaterActivityEntry } from '@/domain/types';

export function findRepeaterActivity(
  activity: RepeaterActivity | null,
  repeaterId: string,
): RepeaterActivityEntry | undefined {
  return activity?.repeaters.find((entry) => entry.repeaterId === repeaterId);
}

export function activityLabel(status: RepeaterActivityEntry['status'] | undefined): string {
  switch (status) {
    case 'active':
      return 'Active now';
    case 'idle':
      return 'Idle';
    case 'offline':
      return 'Offline';
    case 'unknown':
      return 'Unknown';
    default:
      return 'No live data';
  }
}

/** Compact relative timestamp for activity and sync information. */
export function formatRelativeTime(isoTimestamp: string, now: number = Date.now()): string {
  const timestamp = Date.parse(isoTimestamp);
  if (Number.isNaN(timestamp)) return 'Unknown time';

  const elapsedSeconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (elapsedSeconds < 45) return 'just now';
  if (elapsedSeconds < 3600) {
    const minutes = Math.round(elapsedSeconds / 60);
    return `${minutes} min ago`;
  }
  if (elapsedSeconds < 86400) {
    const hours = Math.round(elapsedSeconds / 3600);
    return `${hours} hr ago`;
  }
  const days = Math.round(elapsedSeconds / 86400);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
