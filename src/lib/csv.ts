/**
 * Minimal RFC 4180 CSV reader: quoted fields, escaped quotes, embedded commas and newlines.
 * Values are returned exactly as written in the file — no trimming, no type guessing —
 * because task 3 is about seeing the data as delivered.
 */

export interface CsvTable {
  header: string[];
  rows: string[][];
}

export function parseCsv(input: string): CsvTable {
  const text = input.replace(/^﻿/, '');
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;

  const endField = () => {
    record.push(field);
    field = '';
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      endField();
    } else if (char === '\r') {
      if (text[i + 1] === '\n') i += 1;
      endRecord();
    } else if (char === '\n') {
      endRecord();
    } else {
      field += char;
    }
  }

  if (field !== '' || record.length > 0) endRecord();

  const nonEmpty = records.filter((row) => !(row.length === 1 && row[0] === ''));
  const [header = [], ...rows] = nonEmpty;
  return { header, rows };
}
