#!/usr/bin/env node
/**
 * Converts the archived dataset JSON (the pre-import format) into the CSV
 * format consumed by the app and stored in R2.
 *
 * The input contains private operator data, so both paths are supplied by the
 * maintainer and must stay outside the repository.
 *
 * Usage:
 *   node scripts/dataset-json-to-csv.mjs <dataset.json> <directory.csv>
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [inputPath, outputPath] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  console.error('Usage: node scripts/dataset-json-to-csv.mjs <dataset.json> <directory.csv>');
  process.exit(1);
}

const COLUMNS = [
  'record_type',
  'callsign',
  'name',
  'city',
  'region',
  'country',
  'country_code',
  'latitude',
  'longitude',
  'location_precision',
  'phone',
  'capabilities',
  'notes',
  'output_frequency_mhz',
  'input_frequency_mhz',
  'offset_mhz',
  'tone_type',
  'tone_value',
  'mode',
  'band',
  'status',
  'verification_status',
  'source_name',
  'source_url',
  'last_checked_at',
  'id',
];

function escapeField(value) {
  const text = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(text) || text !== text.trim()) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toRow(record) {
  return COLUMNS.map((column) => escapeField(record[column])).join(',');
}

function main() {
  const dataset = JSON.parse(readFileSync(inputPath, 'utf8'));

  if (!Array.isArray(dataset.operators) || !Array.isArray(dataset.repeaters)) {
    console.error('Input does not look like a dataset JSON file.');
    process.exit(1);
  }

  const rows = [];

  for (const operator of dataset.operators) {
    rows.push(
      toRow({
        record_type: 'operator',
        callsign: operator.callsign,
        name: operator.name,
        city: operator.city,
        region: operator.region ?? '',
        country: operator.country,
        country_code: operator.countryCode,
        latitude: operator.location?.latitude,
        longitude: operator.location?.longitude,
        location_precision: operator.locationPrecision ?? 'none',
        phone: operator.phone ?? '',
        capabilities: (operator.capabilities ?? []).join('|'),
        notes: operator.notes ?? '',
        id: operator.id,
      }),
    );
  }

  for (const repeater of dataset.repeaters) {
    rows.push(
      toRow({
        record_type: 'repeater',
        callsign: repeater.callsign,
        city: repeater.city,
        region: repeater.region ?? '',
        country: repeater.country,
        country_code: repeater.countryCode,
        latitude: repeater.location?.latitude,
        longitude: repeater.location?.longitude,
        location_precision: repeater.locationPrecision,
        notes: repeater.notes ?? '',
        output_frequency_mhz: repeater.outputFrequencyMHz,
        input_frequency_mhz: repeater.inputFrequencyMHz,
        offset_mhz: repeater.offsetMHz,
        tone_type: repeater.tone?.type,
        tone_value: repeater.tone?.value,
        mode: repeater.mode,
        band: repeater.band,
        status: repeater.status,
        verification_status: repeater.verificationStatus,
        source_name: repeater.source?.name,
        source_url: repeater.source?.url,
        last_checked_at: repeater.lastCheckedAt,
        id: repeater.id,
      }),
    );
  }

  const csv = `${COLUMNS.join(',')}\r\n${rows.join('\r\n')}\r\n`;
  writeFileSync(outputPath, csv, 'utf8');

  console.log(
    `Wrote ${dataset.operators.length} operators and ${dataset.repeaters.length} repeaters to ${outputPath}`,
  );
}

main();
