import { describe, expect, it } from 'vitest';

import type { DirectoryDataset } from '@/domain/types';
import { emptyDataset, importCsvIntoDataset } from '@/services/csv-import';

const HEADER =
  'record_type,callsign,name,city,region,country,country_code,latitude,longitude,location_precision,phone,capabilities,notes,output_frequency_mhz,input_frequency_mhz,offset_mhz,tone_type,tone_value,mode,band,status,verification_status,source_name,source_url,last_checked_at,id';

function operatorRow(overrides: Record<string, string> = {}): string {
  const row: Record<string, string> = {
    record_type: 'operator',
    callsign: 'AP2TEST',
    name: 'Demo Operator One',
    city: 'Islamabad',
    region: 'Islamabad Capital Territory',
    country: 'Pakistan',
    country_code: 'PK',
    latitude: '33.6938',
    longitude: '73.0652',
    location_precision: 'city',
    phone: '+92 300 0000001',
    capabilities: 'HF|40m|2m',
    ...overrides,
  };
  return HEADER.split(',')
    .map((column) => row[column] ?? '')
    .join(',');
}

function repeaterRow(overrides: Record<string, string> = {}): string {
  const row: Record<string, string> = {
    record_type: 'repeater',
    callsign: 'AP2TEST',
    city: 'Islamabad',
    region: 'Islamabad Capital Territory',
    country: 'Pakistan',
    country_code: 'PK',
    latitude: '33.6938',
    longitude: '73.0652',
    output_frequency_mhz: '145.725',
    input_frequency_mhz: '145.125',
    offset_mhz: '-0.6',
    tone_type: 'ctcss',
    tone_value: '88.5 Hz',
    mode: 'FM',
    band: '2m',
    status: 'reported-operational',
    verification_status: 'unverified',
    source_name: 'Test register',
    last_checked_at: '2026-12-12',
    id: 'demo-repeater-islamabad-2m',
    ...overrides,
  };
  return HEADER.split(',')
    .map((column) => row[column] ?? '')
    .join(',');
}

function csv(...rows: string[]): string {
  return `${HEADER}\n${rows.join('\n')}\n`;
}

const NOW = new Date('2026-12-12T10:00:00.000Z');
const ORIGIN = { label: 'test.csv', kind: 'local' as const };

function run(text: string, existing: DirectoryDataset = emptyDataset()) {
  return importCsvIntoDataset({ text, existing, origin: ORIGIN, now: NOW });
}

describe('importCsvIntoDataset', () => {
  it('imports operators and repeaters from one file', () => {
    const { dataset, summary } = run(csv(operatorRow(), repeaterRow()));

    expect(dataset.operators).toHaveLength(1);
    expect(dataset.repeaters).toHaveLength(1);
    expect(summary.added).toBe(2);
    expect(summary.skipped).toBe(0);

    const operator = dataset.operators[0];
    expect(operator.callsign).toBe('AP2TEST');
    expect(operator.capabilities).toEqual(['HF', '40m', '2m']);
    expect(operator.phone).toBe('+92 300 0000001');
    expect(operator.location).toEqual({ latitude: 33.6938, longitude: 73.0652 });

    const repeater = dataset.repeaters[0];
    expect(repeater.id).toBe('demo-repeater-islamabad-2m');
    expect(repeater.offsetMHz).toBe(-0.6);
    expect(repeater.tone).toEqual({ type: 'ctcss', value: '88.5 Hz' });
    expect(repeater.band).toBe('2m');
    expect(repeater.lastCheckedAt).toBe('2026-12-12T00:00:00.000Z');
  });

  it('generates stable ids when the CSV omits them', () => {
    const { dataset } = run(csv(operatorRow(), repeaterRow({ id: '' })));
    expect(dataset.operators[0].id).toBe('op-ap2test');
    expect(dataset.repeaters[0].id).toBe('rpt-ap2test-islamabad');
  });

  it('uppercases callsigns and normalises band spellings', () => {
    const { dataset } = run(csv(operatorRow({ callsign: 'ap2low', capabilities: '80 m; 70 cm' })));
    expect(dataset.operators[0].callsign).toBe('AP2LOW');
    expect(dataset.operators[0].capabilities).toEqual(['80m', '70cm']);
  });

  it('merges into the existing dataset without dropping other records', () => {
    const first = run(csv(operatorRow()));
    const second = run(
      csv(
        operatorRow({ callsign: 'AP2NEW', name: 'Second Operator' }),
        operatorRow({ name: 'Renamed Operator' }),
      ),
      first.dataset,
    );

    expect(second.dataset.operators.map((operator) => operator.callsign)).toEqual([
      'AP2NEW',
      'AP2TEST',
    ]);
    expect(second.dataset.operators.find((operator) => operator.callsign === 'AP2TEST')?.name).toBe(
      'Renamed Operator',
    );
    expect(second.summary.added).toBe(1);
    expect(second.summary.updated).toBe(1);
  });

  it('keeps the last duplicate row and counts it', () => {
    const { dataset, summary } = run(
      csv(operatorRow({ name: 'First' }), operatorRow({ name: 'Second' })),
    );
    expect(dataset.operators).toHaveLength(1);
    expect(dataset.operators[0].name).toBe('Second');
    expect(summary.duplicates).toBe(1);
  });

  it('skips invalid rows and reports their line numbers', () => {
    const { dataset, summary } = run(
      csv(
        operatorRow(),
        operatorRow({ callsign: 'AP2BAD', capabilities: '11m' }),
        operatorRow({ callsign: 'AP2NOPHONE', phone: '12' }),
        repeaterRow({ city: '' }),
      ),
    );

    expect(dataset.operators).toHaveLength(1);
    expect(dataset.repeaters).toHaveLength(0);
    expect(summary.skipped).toBe(3);
    expect(summary.issues.map((issue) => issue.line)).toEqual([3, 4, 5]);
    expect(summary.issues[0].message).toContain('unsupported band');
  });

  it('rejects unknown record types but imports the rest', () => {
    const { dataset, summary } = run(csv('club,AP2CLUB,,,,,,,,,,,,,,,,,,,,,,,', operatorRow()));
    expect(dataset.operators).toHaveLength(1);
    expect(summary.skipped).toBe(1);
    expect(summary.issues[0].message).toContain('record_type');
  });

  it('requires a record_type column', () => {
    expect(() => run('callsign,name\nAP2TEST,Demo\n')).toThrow(/record_type/);
  });

  it('fails when no row is valid', () => {
    expect(() => run(csv(operatorRow({ latitude: '999' })))).toThrow(/No valid records/);
  });

  it('rejects files above the size limit', () => {
    expect(() =>
      importCsvIntoDataset({
        text: csv(operatorRow()),
        existing: emptyDataset(),
        origin: ORIGIN,
        now: NOW,
        sizeBytes: 6 * 1024 * 1024,
      }),
    ).toThrow(/5 MB/);
  });

  it('requires coordinates for repeaters but not operators', () => {
    const noCoords = { latitude: '', longitude: '' };
    const result = run(csv(operatorRow(noCoords), repeaterRow(noCoords)));

    expect(result.dataset.operators[0].location).toBeNull();
    expect(result.dataset.operators[0].locationPrecision).toBe('none');
    expect(result.dataset.repeaters).toHaveLength(0);
    expect(result.summary.skipped).toBe(1);
  });

  it('records the import origin as the source when none is given', () => {
    const { dataset } = run(csv(repeaterRow({ source_name: '' })));
    expect(dataset.repeaters[0].source.name).toBe('test.csv');
    expect(dataset.repeaters[0].source.url).toBeUndefined();
    expect(dataset.sources[0].name).toBe('test.csv');
  });

  it('rejects a repeater with an unsupported mode or band', () => {
    const badMode = run(csv(operatorRow(), repeaterRow({ mode: 'AM' })));
    expect(badMode.summary.skipped).toBe(1);
    expect(badMode.dataset.repeaters).toHaveLength(0);

    const badBand = run(csv(operatorRow(), repeaterRow({ band: '40m' })));
    expect(badBand.summary.skipped).toBe(1);
    expect(badBand.dataset.repeaters).toHaveLength(0);
  });

  it('sorts repeaters by city then callsign', () => {
    const { dataset } = run(
      csv(
        repeaterRow({ id: 'rpt-b', callsign: 'AP2B' }),
        repeaterRow({ id: 'rpt-a', callsign: 'AP2A' }),
        repeaterRow({ id: 'rpt-c', callsign: 'AP2C', city: 'Lahore' }),
      ),
    );
    expect(dataset.repeaters.map((repeater) => repeater.id)).toEqual([
      'rpt-a',
      'rpt-b',
      'rpt-c',
    ]);
  });

  it('accepts ISO timestamps for last_checked_at', () => {
    const { dataset } = run(csv(repeaterRow({ last_checked_at: '2026-01-02T03:04:05.000Z' })));
    expect(dataset.repeaters[0].lastCheckedAt).toBe('2026-01-02T03:04:05.000Z');
  });

  it('rejects an invalid phone number', () => {
    const { summary } = run(
      csv(operatorRow({ callsign: 'AP2OK' }), operatorRow({ phone: 'call me' })),
    );
    expect(summary.skipped).toBe(1);
    expect(summary.added).toBe(1);
  });
});

describe('importCsvIntoDataset field validation', () => {
  it('requires latitude and longitude together', () => {
    const { summary } = run(
      csv(operatorRow({ callsign: 'AP2OK' }), operatorRow({ latitude: '33.6', longitude: '' })),
    );
    expect(summary.skipped).toBe(1);
    expect(summary.issues[0].message).toMatch(/together/);
  });

  it('rejects an unsupported operator location precision', () => {
    const { summary } = run(
      csv(operatorRow({ callsign: 'AP2OK' }), operatorRow({ location_precision: 'rooftop' })),
    );
    expect(summary.skipped).toBe(1);
    expect(summary.issues[0].message).toMatch(/location_precision/);
  });

  it('rejects an unsupported repeater location precision', () => {
    const { summary } = run(
      csv(operatorRow(), repeaterRow({ location_precision: 'rooftop' })),
    );
    expect(summary.skipped).toBe(1);
  });

  it('validates repeater tone fields', () => {
    const badType = run(csv(operatorRow(), repeaterRow({ tone_type: 'dtmf' })));
    expect(badType.summary.skipped).toBe(1);

    const missingValue = run(csv(operatorRow(), repeaterRow({ tone_value: '' })));
    expect(missingValue.summary.skipped).toBe(1);
    expect(missingValue.summary.issues[0].message).toMatch(/tone_value/);
  });

  it('reports schema failures instead of importing partial records', () => {
    const { summary } = run(
      csv(operatorRow({ callsign: 'AP2OK' }), operatorRow({ country_code: 'PAK' })),
    );
    expect(summary.skipped).toBe(1);
    expect(summary.issues[0].message).toMatch(/countryCode/);
  });

  it('surfaces CSV syntax errors as import errors', () => {
    expect(() => run(`${HEADER}\n"unterminated`) ).toThrow(/Unterminated/);
  });

  it('requires a callsign column', () => {
    expect(() => run('record_type,name\noperator,Demo\n')).toThrow(/callsign/);
  });

  it('rejects more than 20,000 rows', () => {
    const rows = ['operator,AP2A0,,,,,,,,,,,,,,,,,,,,,,,', 'operator,AP2A1,,,,,,,,,,,,,,,,,,,,,,,'];
    // Build a file that trips the row cap without allocating 20k parsed records twice.
    const manyRows = Array.from({ length: 20001 }, (_, index) => `operator,AP2X${index},,,,,,,,,,,,,,,,,,,,,,,`);
    expect(() => run(`${HEADER}\n${manyRows.join('\n')}\n`)).toThrow(/20,000/);
    expect(rows).toHaveLength(2);
  });
});

describe('optional field handling', () => {
  it('imports a minimal operator without phone, notes or coordinates', () => {
    const minimal = HEADER.split(',')
      .map((column) => {
        const values: Record<string, string> = {
          record_type: 'operator',
          callsign: 'AP2MIN',
          name: 'Minimal Operator',
          city: 'Quetta',
          country: 'Pakistan',
          country_code: 'PK',
        };
        return values[column] ?? '';
      })
      .join(',');

    const { dataset } = run(csv(minimal));
    const operator = dataset.operators[0];
    expect(operator.phone).toBeUndefined();
    expect(operator.notes).toBeUndefined();
    expect(operator.location).toBeNull();
    expect(operator.capabilities).toEqual([]);
  });

  it('imports a minimal repeater with defaults', () => {
    const minimal = HEADER.split(',')
      .map((column) => {
        const values: Record<string, string> = {
          record_type: 'repeater',
          callsign: 'AP2RPT',
          city: 'Multan',
          country: 'Pakistan',
          country_code: 'PK',
          latitude: '30.1978',
          longitude: '71.472',
          output_frequency_mhz: '433.5',
          mode: 'fm',
          band: '70cm',
        };
        return values[column] ?? '';
      })
      .join(',');

    const { dataset } = run(csv(minimal));
    const repeater = dataset.repeaters[0];
    expect(repeater.region).toBeNull();
    expect(repeater.inputFrequencyMHz).toBeUndefined();
    expect(repeater.offsetMHz).toBeUndefined();
    expect(repeater.tone).toBeNull();
    expect(repeater.status).toBe('unknown');
    expect(repeater.verificationStatus).toBe('unverified');
    expect(repeater.locationPrecision).toBe('approximate');
    expect(repeater.source.url).toBeUndefined();
    expect(repeater.source.name).toBe('test.csv');
    expect(repeater.notes).toBeUndefined();
  });

  it('keeps a provided source URL and notes', () => {
    const { dataset } = run(
      csv(
        repeaterRow({
          source_url: 'https://example.org/repeaters',
          notes: 'Confirmed by the keeper',
          status: 'offline',
          verification_status: 'verified',
        }),
      ),
    );
    const repeater = dataset.repeaters[0];
    expect(repeater.source.url).toBe('https://example.org/repeaters');
    expect(repeater.notes).toBe('Confirmed by the keeper');
    expect(repeater.status).toBe('reported-offline');
    expect(repeater.verificationStatus).toBe('maintainer-verified');
  });
});
