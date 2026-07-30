import { describe, expect, it } from 'vitest';
import { parseCsv } from '../src/lib/csv';

describe('parseCsv', () => {
  it('splits a simple table into header and rows', () => {
    const { header, rows } = parseCsv('id,name\nc_1,Прайм\nc_2,Темп\n');

    expect(header).toEqual(['id', 'name']);
    expect(rows).toEqual([
      ['c_1', 'Прайм'],
      ['c_2', 'Темп'],
    ]);
  });

  it('keeps commas inside quoted fields', () => {
    const { rows } = parseCsv('id,address\nc_1,"ул. Садовая, д. 112, офис 4"\n');

    expect(rows).toEqual([['c_1', 'ул. Садовая, д. 112, офис 4']]);
  });

  it('unescapes doubled quotes', () => {
    const { rows } = parseCsv('id,name\nc_1,"ООО ""Прайм"""\n');

    expect(rows).toEqual([['c_1', 'ООО "Прайм"']]);
  });

  it('keeps a newline inside a quoted field', () => {
    const { rows } = parseCsv('id,note\nc_1,"первая\nвторая"\n');

    expect(rows).toEqual([['c_1', 'первая\nвторая']]);
  });

  it('handles CRLF line endings', () => {
    const { header, rows } = parseCsv('id,name\r\nc_1,Прайм\r\n');

    expect(header).toEqual(['id', 'name']);
    expect(rows).toEqual([['c_1', 'Прайм']]);
  });

  it('strips a UTF-8 BOM from the first header cell', () => {
    const { header } = parseCsv('﻿id,name\nc_1,Прайм\n');

    expect(header).toEqual(['id', 'name']);
  });

  it('preserves empty cells instead of dropping them', () => {
    const { rows } = parseCsv('id,name,city\n,,\n');

    expect(rows).toEqual([['', '', '']]);
  });

  it('does not trim values — raw data must survive to the staging table', () => {
    const { rows } = parseCsv('id,city\nc_1,Москва \n');

    expect(rows).toEqual([['c_1', 'Москва ']]);
  });
});
