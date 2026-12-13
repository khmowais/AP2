import type { Operator, Repeater } from '@/domain/types';

/** Uppercase, trim and strip diacritics so callsign and name searches are forgiving. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function bestTokenScore(operator: Operator, token: string): number | null {
  const callsign = normalizeSearchText(operator.callsign);
  const name = normalizeSearchText(operator.name);
  const city = normalizeSearchText(operator.city);
  const region = normalizeSearchText(operator.region ?? '');
  const country = normalizeSearchText(operator.country);
  const notes = normalizeSearchText(operator.notes ?? '');

  if (callsign === token) return 0;
  if (callsign.startsWith(token)) return 10;
  if (callsign.includes(token)) return 20;
  if (name.startsWith(token)) return 30;
  if (name.includes(token)) return 40;
  if (city.startsWith(token)) return 50;
  if (city.includes(token)) return 60;
  if (region.startsWith(token)) return 70;
  if (region.includes(token)) return 80;
  if (country.startsWith(token)) return 90;
  if (country.includes(token)) return 100;
  if (notes.includes(token)) return 110;
  return null;
}

export function scoreOperator(operator: Operator, query: string): number | null {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) return 0;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return 0;

  let total = 0;
  for (const token of tokens) {
    const score = bestTokenScore(operator, token);
    if (score === null) return null;
    total += score;
  }
  return total;
}

/** Callsign-first search across callsign, operator name, city, region and country. */
export function searchOperators(operators: readonly Operator[], query: string): Operator[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) return [...operators];

  return operators
    .map((operator) => ({ operator, score: scoreOperator(operator, normalizedQuery) }))
    .filter((candidate): candidate is { operator: Operator; score: number } => {
      return candidate.score !== null;
    })
    .sort(
      (left, right) =>
        left.score - right.score || left.operator.callsign.localeCompare(right.operator.callsign),
    )
    .map((candidate) => candidate.operator);
}

/** True when a query exactly identifies a callsign, including slash-separated portable calls. */
export function findExactCallsign(
  operators: readonly Operator[],
  query: string,
): Operator | undefined {
  const normalizedQuery = normalizeSearchText(query).replace(/\s+/g, '');
  if (normalizedQuery.length === 0) return undefined;
  return operators.find((operator) => {
    const callsign = normalizeSearchText(operator.callsign).replace(/\s+/g, '');
    return callsign === normalizedQuery || callsign.split('/').includes(normalizedQuery);
  });
}

function bestRepeaterTokenScore(repeater: Repeater, token: string): number | null {
  const callsign = normalizeSearchText(repeater.callsign);
  const city = normalizeSearchText(repeater.city);
  const region = normalizeSearchText(repeater.region ?? '');
  const country = normalizeSearchText(repeater.country);
  const mode = normalizeSearchText(repeater.mode);
  const band = normalizeSearchText(repeater.band);
  const frequency = repeater.outputFrequencyMHz.toFixed(3);
  const inputFrequency =
    repeater.inputFrequencyMHz === undefined ? '' : repeater.inputFrequencyMHz.toFixed(3);
  const tone = normalizeSearchText(repeater.tone?.value ?? '');
  const notes = normalizeSearchText(repeater.notes ?? '');

  if (callsign === token) return 0;
  if (callsign.startsWith(token)) return 10;
  if (callsign.includes(token)) return 20;
  if (frequency === token) return 25;
  if (frequency.startsWith(token)) return 26;
  if (frequency.includes(token)) return 27;
  if (inputFrequency.length > 0 && inputFrequency.includes(token)) return 28;
  if (mode === token) return 30;
  if (band === token) return 31;
  if (tone.includes(token)) return 32;
  if (city.startsWith(token)) return 50;
  if (city.includes(token)) return 60;
  if (region.startsWith(token)) return 70;
  if (region.includes(token)) return 80;
  if (country.startsWith(token)) return 90;
  if (country.includes(token)) return 100;
  if (notes.includes(token)) return 110;
  return null;
}

/** Callsign-first search across repeater callsign, frequency, mode, band, city and region. */
export function searchRepeaters(repeaters: readonly Repeater[], query: string): Repeater[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) return [...repeaters];

  const tokens = normalizedQuery.split(' ').filter(Boolean);

  return repeaters
    .map((repeater) => {
      let total = 0;
      for (const token of tokens) {
        const score = bestRepeaterTokenScore(repeater, token);
        if (score === null) return { repeater, score: null };
        total += score;
      }
      return { repeater, score: total };
    })
    .filter(
      (candidate): candidate is { repeater: Repeater; score: number } =>
        candidate.score !== null,
    )
    .sort(
      (left, right) =>
        left.score - right.score || left.repeater.callsign.localeCompare(right.repeater.callsign),
    )
    .map((candidate) => candidate.repeater);
}
