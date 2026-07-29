import { getPool } from './db';

export interface CompanyRow {
  id: string;
  name: string;
  category: string | null;
  city: string | null;
  address: string | null;
  rating: string | null;
  reviews_count: number;
  site: string | null;
  phone: string | null;
}

export interface CompanyFilters {
  search?: string;
  city?: string;
}

export const RESULT_LIMIT = 100;

/**
 * Builds the parameterized listing query. Kept pure and separate from the pool so the
 * filter logic can be unit-tested without a database.
 */
export function buildCompaniesQuery(filters: CompanyFilters): { text: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];

  const search = filters.search?.trim();
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`name ILIKE $${values.length}`);
  }

  const city = filters.city?.trim();
  if (city) {
    values.push(city);
    conditions.push(`city = $${values.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  values.push(RESULT_LIMIT);

  return {
    text: `SELECT id, name, category, city, address, rating, reviews_count, site, phone
       FROM companies
       ${where}
       ORDER BY name
       LIMIT $${values.length}`.replace(/\s+/g, ' ').trim(),
    values,
  };
}

export async function findCompanies(filters: CompanyFilters): Promise<CompanyRow[]> {
  const { text, values } = buildCompaniesQuery(filters);
  const { rows } = await getPool().query<CompanyRow>(text, values);
  return rows;
}

export async function countCompanies(filters: CompanyFilters): Promise<number> {
  const { text, values } = buildCompaniesQuery(filters);
  const countText = text
    .replace(/^SELECT .*? FROM/, 'SELECT count(*)::int AS total FROM')
    .replace(/ ORDER BY name LIMIT \$\d+$/, '');
  const { rows } = await getPool().query<{ total: number }>(countText, values.slice(0, -1));
  return rows[0]?.total ?? 0;
}

export async function listCities(): Promise<string[]> {
  const { rows } = await getPool().query<{ city: string }>(
    'SELECT DISTINCT city FROM companies WHERE city IS NOT NULL ORDER BY city',
  );
  return rows.map((row) => row.city);
}
