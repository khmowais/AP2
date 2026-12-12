import { appConfig } from '@/constants/config';
import { repeaterActivitySchema, type RepeaterActivity } from '@/domain/types';

export class ActivityValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ActivityValidationError';
  }
}

/**
 * Fetches live repeater activity from the configured control-system adapter.
 *
 * Integration contract: docs/LIVE-ACTIVITY.md. This function intentionally does
 * not invent data: when no endpoint is configured, callers must show an
 * "unavailable" state instead of fabricated activity.
 */
export async function fetchRepeaterActivity(): Promise<RepeaterActivity> {
  const url = appConfig.repeaterActivityUrl;
  if (!url) {
    throw new ActivityValidationError('No repeater activity endpoint is configured');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), appConfig.requestTimeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Activity server returned HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    const result = repeaterActivitySchema.safeParse(payload);
    if (!result.success) {
      const issue = result.error.issues[0];
      throw new ActivityValidationError(
        `Activity payload failed validation${issue ? ` (${issue.path.join('.')}: ${issue.message})` : ''}`,
      );
    }

    return result.data;
  } finally {
    clearTimeout(timeout);
  }
}
