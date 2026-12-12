#!/usr/bin/env node
/**
 * Builds the bundled, offline-first directory dataset.
 *
 * Inputs (data/source):
 *   - pakhams_data.csv : 2023 PARS callsign list published on Kaggle (CC0 metadata).
 *   - cities.json      : city-level gazetteer (approximate OSM coordinates).
 *   - repeaters.json   : curated public repeater listings, clearly marked unverified.
 *
 * Output:
 *   - src/data/dataset.json
 *
 * Run with: npm run data:build
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = resolve(ROOT, 'data/source');
const OUTPUT = resolve(ROOT, 'src/data/dataset.json');
const DATASET_VERSION = 'pars-2023.1';

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, embedded newlines). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((candidate) => candidate.some((value) => value.trim().length > 0));
}

function cleanWhitespace(value) {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function splitLines(value) {
  return cleanWhitespace(value)
    .split('\n')
    .map((line) => cleanWhitespace(line))
    .filter((line) => line.length > 0);
}

function capitalize(word) {
  if (word.length === 0) return word;
  return word[0].toUpperCase() + word.slice(1).toLowerCase();
}

const TITLES = new Map([
  ['DR', 'Dr.'],
  ['MR', 'Mr.'],
  ['MRS', 'Mrs.'],
  ['MS', 'Ms.'],
]);

function titleCaseName(rawName) {
  const tokens = cleanWhitespace(rawName).split(' ').filter(Boolean);

  return tokens
    .map((token) => {
      const upper = token.toUpperCase();
      if (TITLES.has(upper)) return TITLES.get(upper);

      const hadTrailingDot = upper.endsWith('.');
      const parts = upper.replace(/\.$/, '').split('.').filter(Boolean);
      const formatted = parts.map(capitalize).join('. ');
      return hadTrailingDot ? `${formatted}.` : formatted;
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCallsign(rawCallsign) {
  return cleanWhitespace(rawCallsign).replace(/\s+/g, '').toUpperCase();
}

const ALLOWED_BANDS = new Set([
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
  '6m',
  '2m',
  '70cm',
  '23cm',
  '13cm',
]);

/**
 * Optional per-callsign details (phone numbers, operating bands).
 *
 * Kept in a separate private file so contact details never live next to the
 * public CSV. Unknown callsigns and bands fail the build instead of being
 * silently dropped.
 */
function buildDetailsIndex(detailsFile) {
  const index = new Map();
  const entries = detailsFile.operators ?? {};

  for (const [rawCallsign, details] of Object.entries(entries)) {
    const callsign = normalizeCallsign(rawCallsign);
    if (index.has(callsign)) {
      throw new Error(`Duplicate operator details for "${callsign}"`);
    }

    const phone = details.phone?.trim();
    if (phone && !/^[+()\-\s0-9]{7,24}$/.test(phone)) {
      throw new Error(`Invalid phone number for "${callsign}"`);
    }

    const capabilities = details.capabilities ?? [];
    for (const band of capabilities) {
      if (!ALLOWED_BANDS.has(band)) {
        throw new Error(`Unsupported band "${band}" for "${callsign}"`);
      }
    }

    index.set(callsign, {
      phone: phone || undefined,
      capabilities: [...new Set(capabilities)],
    });
  }

  return index;
}

function buildCityIndex(citiesFile) {
  const index = new Map();
  for (const city of citiesFile.cities) {
    for (const alias of city.aliases) {
      const key = cleanWhitespace(alias).toUpperCase();
      if (index.has(key)) {
        throw new Error(`Duplicate city alias "${alias}" in cities.json`);
      }
      index.set(key, city);
    }
  }
  return index;
}

function main() {
  const requiredFiles = ['pakhams_data.csv', 'cities.json', 'repeaters.json'];
  const missing = requiredFiles.filter((file) => !existsSync(resolve(SOURCE, file)));

  if (missing.length > 0) {
    console.error('Private source data is missing:');
    for (const file of missing) console.error(` - data/source/${file}`);
    console.error(
      '\nThe real operator and repeater files are intentionally not committed. ' +
        'Add them locally before running this build. See data/README.md.',
    );
    process.exit(1);
  }

  const csvText = readFileSync(resolve(SOURCE, 'pakhams_data.csv'), 'utf8');
  const citiesFile = JSON.parse(readFileSync(resolve(SOURCE, 'cities.json'), 'utf8'));
  const repeatersFile = JSON.parse(readFileSync(resolve(SOURCE, 'repeaters.json'), 'utf8'));
  const detailsPath = resolve(SOURCE, 'operator-details.json');
  const detailsFile = existsSync(detailsPath)
    ? JSON.parse(readFileSync(detailsPath, 'utf8'))
    : { operators: {} };

  const cityIndex = buildCityIndex(citiesFile);
  const detailsIndex = buildDetailsIndex(detailsFile);
  const rows = parseCsv(csvText);
  const header = rows[0].map((value) => cleanWhitespace(value));
  const expectedHeader = ['Call Sign', 'Name', 'City'];
  if (header.join('|') !== expectedHeader.join('|')) {
    throw new Error(`Unexpected CSV header: ${header.join(', ')}`);
  }

  const dataRows = rows.slice(1);
  const operators = [];
  const seenCallsigns = new Set();

  dataRows.forEach((row, rowIndex) => {
    if (row.length !== 3) {
      throw new Error(`Source row ${rowIndex + 2} has ${row.length} columns, expected 3`);
    }

    const callsigns = splitLines(row[0]);
    const names = splitLines(row[1]);
    const cities = splitLines(row[2]);
    const sourceRow = rowIndex + 2;

    const entryCount = Math.max(callsigns.length, names.length, cities.length);
    if (callsigns.length !== names.length || names.length !== cities.length) {
      throw new Error(
        `Source row ${sourceRow} has mismatched entry counts: ` +
          `${callsigns.length} callsigns, ${names.length} names, ${cities.length} cities`,
      );
    }

    for (let entryIndex = 0; entryIndex < entryCount; entryIndex += 1) {
      const callsign = normalizeCallsign(callsigns[entryIndex]);
      const name = titleCaseName(names[entryIndex]);
      const sourceCity = cleanWhitespace(cities[entryIndex]);
      const city = cityIndex.get(sourceCity.toUpperCase());

      if (!/^[A-Z0-9/]+$/.test(callsign)) {
        throw new Error(`Invalid callsign "${callsign}" in source row ${sourceRow}`);
      }
      if (seenCallsigns.has(callsign)) {
        throw new Error(`Duplicate callsign "${callsign}" in source row ${sourceRow}`);
      }
      if (!city) {
        throw new Error(
          `No city gazetteer entry for "${sourceCity}" in source row ${sourceRow}. ` +
            'Add an alias to data/source/cities.json.',
        );
      }

      seenCallsigns.add(callsign);

      const notes = [];
      const aliasNote = city.notesByAlias?.[sourceCity.toUpperCase()];
      if (aliasNote) notes.push(aliasNote);
      if (entryCount > 1) {
        notes.push(
          `Split from a combined source row containing ${entryCount} operators (row ${sourceRow}).`,
        );
      }

      const details = detailsIndex.get(callsign) ?? {};

      operators.push({
        id: `op-${String(operators.length + 1).padStart(3, '0')}`,
        callsign,
        name,
        city: city.city,
        region: city.region,
        country: city.country,
        countryCode: city.countryCode,
        location:
          city.latitude === null || city.longitude === null
            ? null
            : { latitude: city.latitude, longitude: city.longitude },
        locationPrecision: city.latitude === null ? 'none' : 'city',
        phone: details.phone,
        capabilities: details.capabilities ?? [],
        sourceRow,
        sourceCity,
        notes: notes.length > 0 ? notes.join(' ') : undefined,
      });
    }
  });

  operators.sort((left, right) =>
    left.callsign.localeCompare(right.callsign, 'en', { numeric: true }),
  );

  const repeaters = repeatersFile.repeaters.map((repeater) => ({
    ...repeater,
    country: 'Pakistan',
    countryCode: 'PK',
    location: { latitude: repeater.latitude, longitude: repeater.longitude },
  }));

  const repeaterIds = new Set();
  for (const repeater of repeaters) {
    if (repeaterIds.has(repeater.id)) {
      throw new Error(`Duplicate repeater id "${repeater.id}"`);
    }
    repeaterIds.add(repeater.id);
  }

  const unknownDetailCallsigns = [...detailsIndex.keys()].filter(
    (callsign) => !seenCallsigns.has(callsign),
  );
  if (unknownDetailCallsigns.length > 0) {
    throw new Error(
      `operator-details.json references callsigns missing from the operator list: ${unknownDetailCallsigns.join(', ')}`,
    );
  }

  const pakistanOperators = operators.filter((operator) => operator.countryCode === 'PK').length;
  const mappedOperators = operators.filter((operator) => operator.location !== null).length;
  const operatorsWithPhone = operators.filter((operator) => operator.phone).length;
  const operatorsWithCapabilities = operators.filter(
    (operator) => operator.capabilities.length > 0,
  ).length;
  const cityCount = new Set(operators.map((operator) => `${operator.city}|${operator.countryCode}`)).size;

  const dataset = {
    schemaVersion: 1,
    version: DATASET_VERSION,
    generatedAt: new Date().toISOString(),
    title: 'Pakistan amateur radio operator directory (2023 PARS seed)',
    stats: {
      sourceRows: dataRows.length,
      operators: operators.length,
      pakistanOperators,
      mappedOperators,
      operatorsWithPhone,
      operatorsWithCapabilities,
      cities: cityCount,
      repeaters: repeaters.length,
    },
    sources: [
      {
        name: 'PARS operator list (2023)',
        publisher: 'Pakistan Amateur Radio Society / Kaggle mirror',
        url: 'https://www.kaggle.com/datasets/khawajamohammadowais/pakistan-amateurham-radio-operators-dataset',
        license: 'CC0 1.0 per Kaggle dataset metadata',
        retrievedAt: '2026-12-12',
        note: 'Source CSV contains 101 rows. Two rows each describe two operators, producing 103 callsign entries.',
      },
      {
        name: 'City-level coordinates',
        publisher: 'OpenStreetMap contributors via Nominatim',
        url: 'https://www.openstreetmap.org/copyright',
        license: 'ODbL 1.0',
        retrievedAt: '2026-12-12',
        note: 'Approximate city centres only. Coordinates are not precise QTH locations.',
      },
      {
        name: 'Public repeater listings',
        publisher: 'OpenAPRS',
        url: 'https://openaprs.ai/repeaters/punjab',
        license: 'Consult OpenAPRS terms before redistribution',
        retrievedAt: '2026-12-12',
        note: 'Unverified public listings. Confirm with PARS before operational use.',
      },
    ],
    operators,
    repeaters,
  };

  writeFileSync(OUTPUT, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');

  console.log('Dataset written:', OUTPUT);
  console.log(
    `  ${dataset.stats.sourceRows} source rows -> ${dataset.stats.operators} callsigns ` +
      `(${dataset.stats.pakistanOperators} in Pakistan, ${dataset.stats.mappedOperators} mapped), ` +
      `${dataset.stats.cities} cities, ${dataset.stats.repeaters} repeaters`,
  );
}

main();
