import { parseBandList } from '@/domain/capabilities';
import {
  directoryDatasetSchema,
  operatorSchema,
  repeaterSchema,
  type Band,
  type DirectoryDataset,
  type Operator,
  type Repeater,
} from '@/domain/types';
import { parseCsv, rowToRecord, CsvFormatError, type CsvTable } from '@/services/csv';

export const MAX_CSV_BYTES = 5 * 1024 * 1024;
export const MAX_CSV_ROWS = 20000;
const MAX_REPORTED_ISSUES = 50;

export type ImportIssue = {
  line: number;
  message: string;
};

export type ImportOrigin = {
  label: string;
  kind: 'local' | 'remote';
};

export type ImportSummary = {
  origin: string;
  kind: ImportOrigin['kind'];
  importedAt: string;
  totalRows: number;
  added: number;
  updated: number;
  duplicates: number;
  skipped: number;
  issues: ImportIssue[];
};

export class CsvImportError extends Error {
  readonly issues: ImportIssue[];

  constructor(message: string, issues: ImportIssue[] = []) {
    super(message);
    this.name = 'CsvImportError';
    this.issues = issues;
  }
}

export function emptyDataset(): DirectoryDataset {
  return {
    schemaVersion: 1,
    version: 'empty',
    generatedAt: '1970-01-01T00:00:00.000Z',
    title: 'No data imported',
    sources: [],
    operators: [],
    repeaters: [],
  };
}

const MODES: Record<string, Repeater['mode']> = {
  fm: 'FM',
  dmr: 'DMR',
  c4fm: 'C4FM',
  'd-star': 'D-STAR',
  dstar: 'D-STAR',
  nxdn: 'NXDN',
  p25: 'P25',
  m17: 'M17',
};

const REPEATER_BANDS = new Set<Band>(['6m', '2m', '70cm', '23cm', '13cm']);

const STATUSES: Record<string, Repeater['status']> = {
  'reported-operational': 'reported-operational',
  operational: 'reported-operational',
  unknown: 'unknown',
  'reported-offline': 'reported-offline',
  offline: 'reported-offline',
};

const VERIFICATION: Record<string, Repeater['verificationStatus']> = {
  unverified: 'unverified',
  'maintainer-verified': 'maintainer-verified',
  verified: 'maintainer-verified',
  'pars-verified': 'pars-verified',
};

const PRECISIONS = new Set(['city', 'approximate', 'exact', 'none']);

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function field(record: Record<string, string>, key: string): string {
  return record[key] ?? '';
}

function requiredField(record: Record<string, string>, key: string, label: string): string {
  const value = field(record, key);
  if (value.length === 0) throw new Error(`${label} is required`);
  return value;
}

function optionalNumber(
  record: Record<string, string>,
  key: string,
  label: string,
): number | undefined {
  const raw = field(record, key);
  if (raw.length === 0) return undefined;
  const value = Number(raw.replace(/\s+/g, ''));
  if (!Number.isFinite(value)) throw new Error(`${label} must be a number (got "${raw}")`);
  return value;
}

function requiredNumber(
  record: Record<string, string>,
  key: string,
  label: string,
): number {
  const value = optionalNumber(record, key, label);
  if (value === undefined) throw new Error(`${label} is required`);
  return value;
}

function parseIsoDate(value: string, label: string): string {
  if (Number.isNaN(Date.parse(value))) throw new Error(`${label} must be a valid date`);
  return new Date(value).toISOString();
}

function buildOperator(record: Record<string, string>, nowIso: string): Operator {
  const callsign = requiredField(record, 'callsign', 'callsign').toUpperCase();
  const latitude = optionalNumber(record, 'latitude', 'latitude');
  const longitude = optionalNumber(record, 'longitude', 'longitude');

  if ((latitude === undefined) !== (longitude === undefined)) {
    throw new Error('latitude and longitude must be provided together');
  }

  const hasLocation = latitude !== undefined && longitude !== undefined;
  const rawPrecision = field(record, 'location_precision').toLowerCase();
  if (rawPrecision.length > 0 && !PRECISIONS.has(rawPrecision)) {
    throw new Error(`location_precision "${rawPrecision}" is not supported`);
  }
  const locationPrecision = hasLocation
    ? ((rawPrecision || 'city') as Operator['locationPrecision'])
    : 'none';

  const { bands, unknown } = parseBandList(field(record, 'capabilities'));
  if (unknown.length > 0) {
    throw new Error(`unsupported band${unknown.length === 1 ? '' : 's'}: ${unknown.join(', ')}`);
  }

  const id = field(record, 'id') || `op-${slug(callsign)}`;
  const region = field(record, 'region');
  const phone = field(record, 'phone');
  const notes = field(record, 'notes');

  const candidate = {
    id,
    callsign,
    name: requiredField(record, 'name', 'name'),
    city: requiredField(record, 'city', 'city'),
    region: region.length > 0 ? region : null,
    country: requiredField(record, 'country', 'country'),
    countryCode: requiredField(record, 'country_code', 'country_code').toUpperCase(),
    location: hasLocation ? { latitude, longitude } : null,
    locationPrecision,
    ...(phone.length > 0 ? { phone } : {}),
    capabilities: bands,
    ...(notes.length > 0 ? { notes } : {}),
  };

  const parsed = directoryOperatorSchema(candidate);
  return parsed;
}

function directoryOperatorSchema(candidate: unknown): Operator {
  const result = operatorSchema.safeParse(candidate);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(issue ? `${issue.path.join('.') || 'record'}: ${issue.message}` : 'invalid record');
  }
  return result.data;
}

function buildRepeater(
  record: Record<string, string>,
  origin: ImportOrigin,
  nowIso: string,
): Repeater {
  const callsign = requiredField(record, 'callsign', 'callsign').toUpperCase();
  const city = requiredField(record, 'city', 'city');
  const bandToken = requiredField(record, 'band', 'band').toLowerCase();
  const { bands } = parseBandList(bandToken);
  const band = bands.find((candidate) => REPEATER_BANDS.has(candidate));
  if (!band) throw new Error(`band "${field(record, 'band')}" is not supported for repeaters`);

  const modeKey = requiredField(record, 'mode', 'mode').toLowerCase();
  const mode = MODES[modeKey];
  if (!mode) throw new Error(`mode "${field(record, 'mode')}" is not supported`);

  const toneType = field(record, 'tone_type').toLowerCase();
  const toneValue = field(record, 'tone_value');
  if (toneType.length > 0 && toneType !== 'ctcss' && toneType !== 'color-code') {
    throw new Error('tone_type must be "ctcss" or "color-code"');
  }
  if (toneType.length > 0 && toneValue.length === 0) {
    throw new Error('tone_value is required when tone_type is set');
  }

  const status = STATUSES[field(record, 'status').toLowerCase() || 'unknown'] ?? 'unknown';
  const verification =
    VERIFICATION[field(record, 'verification_status').toLowerCase() || 'unverified'] ??
    'unverified';

  const latitude = requiredNumber(record, 'latitude', 'latitude');
  const longitude = requiredNumber(record, 'longitude', 'longitude');
  const rawPrecision = field(record, 'location_precision').toLowerCase();
  if (rawPrecision.length > 0 && !PRECISIONS.has(rawPrecision)) {
    throw new Error(`location_precision "${rawPrecision}" is not supported`);
  }

  const sourceName = field(record, 'source_name') || origin.label;
  const sourceUrl = field(record, 'source_url');
  const lastCheckedAt = field(record, 'last_checked_at');
  const region = field(record, 'region');
  const notes = field(record, 'notes');
  const id = field(record, 'id') || `rpt-${slug(callsign)}-${slug(city)}`;

  const candidate = {
    id,
    callsign,
    outputFrequencyMHz: requiredNumber(record, 'output_frequency_mhz', 'output_frequency_mhz'),
    ...(field(record, 'input_frequency_mhz')
      ? { inputFrequencyMHz: optionalNumber(record, 'input_frequency_mhz', 'input_frequency_mhz') }
      : {}),
    ...(field(record, 'offset_mhz')
      ? { offsetMHz: optionalNumber(record, 'offset_mhz', 'offset_mhz') }
      : {}),
    tone: toneType.length > 0 ? { type: toneType, value: toneValue } : null,
    mode,
    band,
    city,
    region: region.length > 0 ? region : null,
    country: requiredField(record, 'country', 'country'),
    countryCode: requiredField(record, 'country_code', 'country_code').toUpperCase(),
    location: { latitude, longitude },
    locationPrecision: (rawPrecision || 'approximate') as Repeater['locationPrecision'],
    status,
    verificationStatus: verification,
    source: {
      name: sourceName,
      ...(sourceUrl.length > 0 ? { url: sourceUrl } : {}),
      retrievedAt: nowIso,
    },
    lastCheckedAt: lastCheckedAt.length > 0 ? parseIsoDate(lastCheckedAt, 'last_checked_at') : nowIso,
    ...(notes.length > 0 ? { notes } : {}),
  };

  const result = directoryRepeaterSchema(candidate);
  return result;
}

function directoryRepeaterSchema(candidate: unknown): Repeater {
  const result = repeaterSchema.safeParse(candidate);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(issue ? `${issue.path.join('.') || 'record'}: ${issue.message}` : 'invalid record');
  }
  return result.data;
}

function pushIssue(issues: ImportIssue[], line: number, message: string): void {
  if (issues.length < MAX_REPORTED_ISSUES) issues.push({ line, message });
}

function buildStats(operators: readonly Operator[], repeaters: readonly Repeater[]) {
  const pakistan = operators.filter((operator) => operator.countryCode === 'PK');
  return {
    sourceRows: 0,
    operators: operators.length,
    pakistanOperators: pakistan.length,
    mappedOperators: operators.filter((operator) => operator.location !== null).length,
    operatorsWithPhone: operators.filter((operator) => operator.phone).length,
    operatorsWithCapabilities: operators.filter((operator) => operator.capabilities.length > 0)
      .length,
    cities: new Set(operators.map((operator) => `${operator.city}|${operator.countryCode}`)).size,
    repeaters: repeaters.length,
  };
}

/**
 * Upserts every valid row of `text` into `existing`.
 *
 * Row-level problems are collected and reported; only an unreadable file or a
 * file with no valid records throws a fatal `CsvImportError`.
 */
export function importCsvIntoDataset(options: {
  text: string;
  existing: DirectoryDataset;
  origin: ImportOrigin;
  now?: Date;
  sizeBytes?: number;
}): { dataset: DirectoryDataset; summary: ImportSummary } {
  const { text, existing, origin } = options;
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();

  if (options.sizeBytes !== undefined && options.sizeBytes > MAX_CSV_BYTES) {
    throw new CsvImportError('The CSV file is larger than the 5 MB import limit.');
  }

  let table: CsvTable;
  try {
    table = parseCsv(text);
  } catch (error) {
    if (error instanceof CsvFormatError) {
      throw new CsvImportError(error.message);
    }
    throw error;
  }

  if (!table.headers.includes('record_type')) {
    throw new CsvImportError('The CSV is missing the required "record_type" column.');
  }
  if (!table.headers.includes('callsign')) {
    throw new CsvImportError('The CSV is missing the required "callsign" column.');
  }
  if (table.rows.length > MAX_CSV_ROWS) {
    throw new CsvImportError(`The CSV has more than ${MAX_CSV_ROWS.toLocaleString()} rows.`);
  }

  const operators = new Map(existing.operators.map((operator) => [operator.callsign, operator]));
  const repeaters = new Map(existing.repeaters.map((repeater) => [repeater.id, repeater]));
  const seenOperatorKeys = new Set<string>();
  const seenRepeaterIds = new Set<string>();
  const issues: ImportIssue[] = [];

  let added = 0;
  let updated = 0;
  let duplicates = 0;
  let skipped = 0;
  let processed = 0;

  for (const row of table.rows) {
    const record = rowToRecord(table.headers, row);
    const type = field(record, 'record_type').toLowerCase();

    if (type !== 'operator' && type !== 'repeater') {
      pushIssue(issues, row.line, `record_type must be "operator" or "repeater"`);
      skipped += 1;
      continue;
    }

    try {
      if (type === 'operator') {
        const operator = buildOperator(record, nowIso);
        if (seenOperatorKeys.has(operator.callsign)) duplicates += 1;
        const exists = operators.has(operator.callsign);
        operators.set(operator.callsign, operator);
        seenOperatorKeys.add(operator.callsign);
        if (exists) updated += 1;
        else added += 1;
      } else {
        const repeater = buildRepeater(record, origin, nowIso);
        if (seenRepeaterIds.has(repeater.id)) duplicates += 1;
        const exists = repeaters.has(repeater.id);
        repeaters.set(repeater.id, repeater);
        seenRepeaterIds.add(repeater.id);
        if (exists) updated += 1;
        else added += 1;
      }
      processed += 1;
    } catch (error) {
      pushIssue(issues, row.line, error instanceof Error ? error.message : 'invalid record');
      skipped += 1;
    }
  }

  if (processed === 0) {
    throw new CsvImportError('No valid records were found in the CSV.', issues);
  }

  const nextOperators = [...operators.values()].sort((left, right) =>
    left.callsign.localeCompare(right.callsign, 'en', { numeric: true }),
  );
  const nextRepeaters = [...repeaters.values()].sort(
    (left, right) =>
      left.city.localeCompare(right.city) || left.callsign.localeCompare(right.callsign),
  );

  const originSource = {
    name: origin.label,
    publisher: origin.kind === 'remote' ? 'Remote data source' : 'Imported from phone storage',
    retrievedAt: nowIso,
  };

  const sources = [
    originSource,
    ...existing.sources.filter((source) => source.name !== originSource.name),
  ].slice(0, 20);

  const dataset: DirectoryDataset = {
    schemaVersion: 1,
    version: `import-${nowIso.replace(/[:.]/g, '-')}`,
    generatedAt: nowIso,
    title: 'Imported amateur radio directory',
    stats: buildStats(nextOperators, nextRepeaters),
    sources,
    operators: nextOperators,
    repeaters: nextRepeaters,
  };

  const summary: ImportSummary = {
    origin: origin.label,
    kind: origin.kind,
    importedAt: nowIso,
    totalRows: table.rows.length,
    added,
    updated,
    duplicates,
    skipped,
    issues,
  };

  directoryDatasetSchema.parse(dataset);
  return { dataset, summary };
}
