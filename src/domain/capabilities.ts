import { BAND_VALUES, type Band, type Operator } from '@/domain/types';

const BAND_LABELS: Record<Band, string> = {
  HF: 'HF',
  '160m': '160 m',
  '80m': '80 m',
  '60m': '60 m',
  '40m': '40 m',
  '30m': '30 m',
  '20m': '20 m',
  '17m': '17 m',
  '15m': '15 m',
  '12m': '12 m',
  '10m': '10 m',
  '6m': '6 m',
  '2m': '2 m',
  '70cm': '70 cm',
  '23cm': '23 cm',
  '13cm': '13 cm',
};

const HF_BANDS: readonly Band[] = [
  'HF',
  '160m',
  '80m',
  '60m',
  '40m',
  '30m',
  '20m',
  '17m',
  '15m',
  '12m',
  '10m',
];

const VHF_BANDS: readonly Band[] = ['6m', '2m'];
const UHF_BANDS: readonly Band[] = ['70cm', '23cm', '13cm'];

const BAND_ORDER = new Map<Band, number>(BAND_VALUES.map((band, index) => [band, index]));

export function formatBandLabel(band: Band): string {
  return BAND_LABELS[band];
}

export function sortBands(bands: readonly Band[]): Band[] {
  return [...new Set(bands)].sort(
    (left, right) => (BAND_ORDER.get(left) ?? 99) - (BAND_ORDER.get(right) ?? 99),
  );
}

export function groupBands(bands: readonly Band[]) {
  const sorted = sortBands(bands);
  return {
    hf: sorted.filter((band) => HF_BANDS.includes(band)),
    vhf: sorted.filter((band) => VHF_BANDS.includes(band)),
    uhf: sorted.filter((band) => UHF_BANDS.includes(band)),
  };
}

export function capabilitySummary(bands: readonly Band[], limit = 3): string {
  const sorted = sortBands(bands);
  if (sorted.length === 0) return '';
  const visible = sorted.slice(0, limit).map(formatBandLabel).join(' · ');
  const remaining = sorted.length - limit;
  return remaining > 0 ? `${visible} · +${remaining}` : visible;
}

const BAND_LOOKUP = new Map<string, Band>();
for (const band of BAND_VALUES) {
  BAND_LOOKUP.set(band.toLowerCase().replace(/\s+/g, ''), band);
  BAND_LOOKUP.set(BAND_LABELS[band].toLowerCase().replace(/\s+/g, ''), band);
}

/** Accepts `2m`, `2 m`, `70CM`, `hf` and similar spellings. */
export function normalizeBandToken(token: string): Band | null {
  const key = token.trim().toLowerCase().replace(/\s+/g, '');
  if (key.length === 0) return null;
  return BAND_LOOKUP.get(key) ?? null;
}

/**
 * Splits a `|`, `;` or whitespace separated band list.
 *
 * Chunks are tried whole first so multi-word spellings like `80 m` survive, then
 * split on whitespace for inputs like `2m 70cm`.
 */
export function parseBandList(value: string): { bands: Band[]; unknown: string[] } {
  const chunks = value
    .split(/[|;,]+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const bands: Band[] = [];
  const unknown: string[] = [];

  for (const chunk of chunks) {
    const whole = normalizeBandToken(chunk);
    if (whole) {
      bands.push(whole);
      continue;
    }

    const parts = chunk.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      unknown.push(chunk);
      continue;
    }

    for (const part of parts) {
      const band = normalizeBandToken(part);
      if (band) bands.push(band);
      else unknown.push(part);
    }
  }

  return { bands: sortBands(bands), unknown };
}

export function operatorHasBand(operator: Operator, band: Band): boolean {
  return operator.capabilities.includes(band);
}

/** Bands present in the current directory, in the canonical display order. */
export function availableBands(operators: readonly Operator[]): Band[] {
  const present = new Set<Band>();
  for (const operator of operators) {
    for (const band of operator.capabilities) present.add(band);
  }
  return sortBands([...present]);
}
