import { describe, expect, it } from 'vitest';

import {
  CsvFormatError,
  escapeCsvField,
  normalizeHeader,
  parseCsv,
  rowToRecord,
  toCsv,
} from '@/services/csv';

describe('normalizeHeader', () => {
  it('lowercases and strips separators', () => {
    expect(normalizeHeader(' Output Frequency MHz ')).toBe('output_frequency_mhz');
    expect(normalizeHeader('Country-Code')).toBe('country_code');
    expect(normalizeHeader('\uFEFFrecord_type')).toBe('record_type');
  });
});

describe('parseCsv', () => {
  it('parses a simple table', () => {
    const table = parseCsv('a,b\n1,2\n3,4\n');
    expect(table.headers).toEqual(['a', 'b']);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0]).toEqual({ line: 2, values: ['1', '2'] });
  });

  it('handles quoted commas, escaped quotes and newlines', () => {
    const table = parseCsv('name,notes\n"Smith, John","He said ""hi""\nsecond line"\n');
    expect(table.rows[0].values).toEqual(['Smith, John', 'He said "hi"\nsecond line']);
  });

  it('handles CRLF line endings and a BOM', () => {
    const table = parseCsv('\uFEFFa,b\r\n1,2\r\n');
    expect(table.headers).toEqual(['a', 'b']);
    expect(table.rows[0].values).toEqual(['1', '2']);
  });

  it('skips blank lines and tracks physical line numbers', () => {
    const table = parseCsv('a,b\n\n1,2\n\n3,4');
    expect(table.rows.map((row) => row.line)).toEqual([3, 5]);
  });

  it('keeps trailing empty cells', () => {
    const table = parseCsv('a,b,c\n1,,\n');
    expect(table.rows[0].values).toEqual(['1', '', '']);
  });

  it('rejects an unterminated quoted field', () => {
    expect(() => parseCsv('a,b\n"oops,2\n')).toThrow(CsvFormatError);
  });

  it('rejects a quote inside an unquoted field', () => {
    expect(() => parseCsv('a,b\nva"lue,2\n')).toThrow(/Unexpected quote/);
  });

  it('rejects an empty column name', () => {
    expect(() => parseCsv('a,,c\n1,2,3\n')).toThrow(/Empty column/);
  });

  it('rejects duplicate headers', () => {
    expect(() => parseCsv('a,a\n1,2\n')).toThrow(/Duplicate column/);
  });

  it('rejects an empty file', () => {
    expect(() => parseCsv('   \n')).toThrow(CsvFormatError);
  });
});

describe('rowToRecord', () => {
  it('maps header names to trimmed values', () => {
    const table = parseCsv('a,b\n 1 , x \n');
    expect(rowToRecord(table.headers, table.rows[0])).toEqual({ a: '1', b: 'x' });
  });

  it('fills missing trailing cells', () => {
    const table = parseCsv('a,b,c\n1\n');
    expect(rowToRecord(table.headers, table.rows[0])).toEqual({ a: '1', b: '', c: '' });
  });
});

describe('CSV writing helpers', () => {
  it('quotes only when needed', () => {
    expect(escapeCsvField('plain')).toBe('plain');
    expect(escapeCsvField('a,b')).toBe('"a,b"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvField(' padded')).toBe('" padded"');
  });

  it('round-trips through the parser', () => {
    const text = toCsv(['a', 'b'], [['1', 'x,y'], ['2', 'line\nbreak']]);
    const table = parseCsv(text);
    expect(table.rows.map((row) => row.values)).toEqual([
      ['1', 'x,y'],
      ['2', 'line\nbreak'],
    ]);
  });
});
