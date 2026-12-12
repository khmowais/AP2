/**
 * RFC 4180 CSV reader/writer used by the import pipeline.
 *
 * Kept dependency-free so it can be unit-tested in isolation and reused by the
 * browser build. The parser is intentionally strict about quoting but tolerant
 * of BOMs, CRLF/CR line endings and blank lines, which is what real spreadsheet
 * exports look like.
 */

export class CsvFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvFormatError';
  }
}

export type CsvRow = {
  /** 1-based physical line where the record starts. */
  line: number;
  values: string[];
};

export type CsvTable = {
  headers: string[];
  rows: CsvRow[];
};

/** Lowercase, trim and normalise header separators: `Output Frequency MHz` → `output_frequency_mhz`. */
export function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export function parseCsv(text: string): CsvTable {
  const input = text.replace(/^\uFEFF/, '');

  const rows: CsvRow[] = [];
  let values: string[] = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;
  let sawAnyCharacter = false;

  const pushRow = () => {
    if (values.length > 0 || field.trim().length > 0) {
      values.push(field);
      rows.push({ line: rowStartLine, values });
    }
    values = [];
    field = '';
    rowStartLine = line;
  };

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    sawAnyCharacter = true;

    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (character === '\n') line += 1;
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.length > 0) {
        throw new CsvFormatError(`Unexpected quote on line ${line}`);
      }
      inQuotes = true;
      continue;
    }

    if (character === ',') {
      values.push(field);
      field = '';
      continue;
    }

    if (character === '\r') {
      if (input[index + 1] === '\n') index += 1;
      line += 1;
      pushRow();
      continue;
    }

    if (character === '\n') {
      line += 1;
      pushRow();
      continue;
    }

    field += character;
  }

  if (inQuotes) {
    throw new CsvFormatError('Unterminated quoted field at end of file');
  }

  if (sawAnyCharacter) pushRow();

  const dataRows = rows.filter((row) => row.values.some((value) => value.trim().length > 0));
  if (dataRows.length === 0) {
    throw new CsvFormatError('The file is empty');
  }

  const [headerRow, ...bodyRows] = dataRows;
  const headers = headerRow.values.map(normalizeHeader);
  const seen = new Set<string>();

  for (const header of headers) {
    if (header.length === 0) {
      throw new CsvFormatError(`Empty column name on line ${headerRow.line}`);
    }
    if (seen.has(header)) {
      throw new CsvFormatError(`Duplicate column "${header}" in the header row`);
    }
    seen.add(header);
  }

  return { headers, rows: bodyRows };
}

export function rowToRecord(headers: string[], row: CsvRow): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((header, index) => {
    record[header] = (row.values[index] ?? '').trim();
  });
  return record;
}

/** Escapes one CSV field, adding quotes only when required. */
export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value) || value !== value.trim()) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  const lines = [headers.map(escapeCsvField).join(',')];
  for (const row of rows) {
    lines.push(headers.map((_, index) => escapeCsvField(row[index] ?? '')).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}
