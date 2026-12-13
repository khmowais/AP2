import type { Operator, Repeater } from '@/domain/types';

export function formatFrequency(frequencyMHz: number): string {
  return `${frequencyMHz.toFixed(3)} MHz`;
}

export function formatOffset(offsetMHz: number | undefined): string | null {
  if (offsetMHz === undefined) return null;
  const sign = offsetMHz >= 0 ? '+' : '';
  return `${sign}${offsetMHz.toFixed(3)} MHz`;
}

export function formatTone(repeater: Pick<Repeater, 'tone'>): string | null {
  if (!repeater.tone) return null;
  return repeater.tone.type === 'color-code'
    ? `Color code ${repeater.tone.value}`
    : `CTCSS ${repeater.tone.value}`;
}

export function formatLocation(
  entity: Pick<Operator, 'city' | 'region' | 'country' | 'countryCode'>,
): string {
  if (entity.countryCode === 'PK') {
    return entity.region ? `${entity.city}, ${entity.region}` : entity.city;
  }
  return entity.region ? `${entity.city}, ${entity.region}, ${entity.country}` : `${entity.city}, ${entity.country}`;
}

export function formatOperatorLocation(operator: Operator): string {
  if (!operator.location) return `${operator.city} · location not mapped`;
  return formatLocation(operator);
}

export function formatRepeaterFrequencySummary(
  repeater: Pick<Repeater, 'outputFrequencyMHz' | 'inputFrequencyMHz' | 'offsetMHz'>,
): string {
  const parts = [formatFrequency(repeater.outputFrequencyMHz)];
  if (repeater.inputFrequencyMHz !== undefined) {
    parts.push(`in ${formatFrequency(repeater.inputFrequencyMHz)}`);
  } else {
    const offset = formatOffset(repeater.offsetMHz);
    if (offset) parts.push(offset);
  }
  return parts.join(' · ');
}

export function formatVerificationStatus(status: Repeater['verificationStatus']): string {
  switch (status) {
    case 'pars-verified':
      return 'PARS verified';
    case 'maintainer-verified':
      return 'Maintainer verified';
    default:
      return 'Unverified listing';
  }
}

/** Human-readable byte size for downloaded files. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;

  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) return `${Math.round(kilobytes)} KB`;
  return `${(kilobytes / 1024).toFixed(1)} MB`;
}
