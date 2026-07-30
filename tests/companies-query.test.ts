import { describe, expect, it } from 'vitest';
import { buildCompaniesQuery, RESULT_LIMIT } from '../src/lib/companies';

describe('buildCompaniesQuery', () => {
  it('returns an unfiltered query when no filters are given', () => {
    const { text, values } = buildCompaniesQuery({});

    expect(text).toBe(
      'SELECT id, name, category, city, address, rating, reviews_count, site, phone FROM companies ORDER BY name LIMIT $1',
    );
    expect(values).toEqual([RESULT_LIMIT]);
  });

  it('wraps the name search in ILIKE wildcards', () => {
    const { text, values } = buildCompaniesQuery({ search: 'Прайм' });

    expect(text).toContain('WHERE name ILIKE $1');
    expect(values).toEqual(['%Прайм%', RESULT_LIMIT]);
  });

  it('matches the city exactly', () => {
    const { text, values } = buildCompaniesQuery({ city: 'Казань' });

    expect(text).toContain('WHERE city = $1');
    expect(values).toEqual(['Казань', RESULT_LIMIT]);
  });

  it('combines both filters with AND in parameter order', () => {
    const { text, values } = buildCompaniesQuery({ search: 'Медиа', city: 'Москва' });

    expect(text).toContain('WHERE name ILIKE $1 AND city = $2');
    expect(values).toEqual(['%Медиа%', 'Москва', RESULT_LIMIT]);
  });

  it('ignores whitespace-only filters', () => {
    const { text, values } = buildCompaniesQuery({ search: '   ', city: '  ' });

    expect(text).not.toContain('WHERE');
    expect(values).toEqual([RESULT_LIMIT]);
  });

  it('never inlines user input into the SQL text', () => {
    const { text, values } = buildCompaniesQuery({ search: "'; DROP TABLE companies; --" });

    expect(text).not.toContain('DROP TABLE');
    expect(values[0]).toBe("%'; DROP TABLE companies; --%");
  });
});
