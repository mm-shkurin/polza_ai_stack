import { describe, expect, it } from 'vitest';
import { dedupToken, normalizeCompany, normalizePhone, normalizeSite } from '../src/lib/company.ts';

const valid = {
  id: 'c_000001',
  name: 'ООО «Прайм Медиа»',
  category: 'Типография',
  city: 'Челябинск',
  address: 'ул. Южная, д. 96',
  rating: 4.1,
  reviews_count: 191,
  site: null,
  phone: '+7 (495) 248-44-40',
};

describe('normalizeCompany', () => {
  it('maps a well-formed record field by field', () => {
    const { company, error, warnings } = normalizeCompany(valid, 'page_001.json');

    expect(error).toBeNull();
    expect(warnings).toEqual([]);
    expect(company).toEqual({
      id: 'c_000001',
      name: 'ООО «Прайм Медиа»',
      category: 'Типография',
      city: 'Челябинск',
      address: 'ул. Южная, д. 96',
      rating: 4.1,
      reviewsCount: 191,
      site: null,
      phone: '+74952484440',
      dedupKey: 'ооо прайм медиа|челябинск|ул южная д 96',
    });
  });

  it('rejects a record without an id', () => {
    const { company, error } = normalizeCompany({ ...valid, id: null }, 'page_001.json');

    expect(company).toBeNull();
    expect(error).toBe('page_001.json: record without id');
  });

  it('rejects a record with a blank name', () => {
    const { company, error } = normalizeCompany({ ...valid, name: '   ' }, 'page_003.json');

    expect(company).toBeNull();
    expect(error).toBe('page_003.json: c_000001 has no name');
  });

  it('stores an out-of-range rating as NULL and reports it', () => {
    const { company, warnings } = normalizeCompany({ ...valid, rating: 9.7 }, 'page_001.json');

    expect(company?.rating).toBeNull();
    expect(warnings).toEqual(['c_000001: rating 9.7 out of range, stored as NULL']);
  });

  it('stores a negative reviews_count as 0 and reports it', () => {
    const { company, warnings } = normalizeCompany({ ...valid, reviews_count: -4 }, 'page_001.json');

    expect(company?.reviewsCount).toBe(0);
    expect(warnings).toEqual(['c_000001: reviews_count -4 invalid, stored as 0']);
  });

  it('builds the same dedup key for the same company written differently', () => {
    const first = normalizeCompany(valid, 'page_001.json').company;
    const second = normalizeCompany(
      { ...valid, id: 'c_009999', name: 'ООО "Прайм  Медиа"', city: ' челябинск ' },
      'page_007.json',
    ).company;

    expect(second?.dedupKey).toBe(first?.dedupKey);
  });
});

describe('normalizePhone', () => {
  it('converts a formatted Russian number to E.164', () => {
    expect(normalizePhone('+7 (495) 248-44-40')).toBe('+74952484440');
  });

  it('treats a leading 8 as +7', () => {
    expect(normalizePhone('8 495 248 44 40')).toBe('+74952484440');
  });

  it('returns null for a missing phone', () => {
    expect(normalizePhone(null)).toBeNull();
  });
});

describe('normalizeSite', () => {
  it('keeps a valid URL and drops the trailing slash', () => {
    expect(normalizeSite('https://format-lab-782.ru/')).toBe('https://format-lab-782.ru');
  });

  it('adds the missing scheme', () => {
    expect(normalizeSite('format-lab-782.ru')).toBe('https://format-lab-782.ru');
  });

  it('returns null for a hostname without a dot', () => {
    expect(normalizeSite('нетсайта')).toBeNull();
  });
});

describe('dedupToken', () => {
  it('returns an empty token for a missing value', () => {
    expect(dedupToken(null)).toBe('');
  });
});
