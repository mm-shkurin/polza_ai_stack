/**
 * Normalization and validation for company records coming from the internal API dump.
 * Pure functions only — the loader owns all I/O, these are unit-tested directly.
 */

export type RawCompany = Record<string, unknown>;

export interface Company {
  id: string;
  name: string;
  category: string | null;
  city: string | null;
  address: string | null;
  rating: number | null;
  reviewsCount: number;
  site: string | null;
  phone: string | null;
  dedupKey: string;
}

export interface NormalizeResult {
  company: Company | null;
  /** Non-fatal corrections applied to the record (kept for the load report). */
  warnings: string[];
  /** Set when the record cannot be stored at all. */
  error: string | null;
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : null;
}

/** Strips quotes, punctuation and case so that the same company always yields the same key. */
export function dedupToken(value: string | null): string {
  if (value === null) return '';
  return value
    .toLowerCase()
    .replace(/[«»"'`]/g, '')
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhone(value: unknown): string | null {
  const raw = text(value);
  if (raw === null) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    return `+7${digits.slice(1)}`;
  }
  if (digits.length === 10) return `+7${digits}`;
  return raw;
}

export function normalizeSite(value: unknown): string | null {
  const raw = text(value);
  if (raw === null) return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.hostname === '' || !url.hostname.includes('.')) return null;
    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function normalizeCompany(raw: RawCompany, sourceFile: string): NormalizeResult {
  const warnings: string[] = [];

  const id = text(raw.id);
  const name = text(raw.name);
  if (id === null) return { company: null, warnings, error: `${sourceFile}: record without id` };
  if (name === null) return { company: null, warnings, error: `${sourceFile}: ${id} has no name` };

  const city = text(raw.city);
  const address = text(raw.address);

  let rating: number | null = null;
  if (raw.rating !== null && raw.rating !== undefined) {
    const parsed = Number(raw.rating);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 5) {
      warnings.push(`${id}: rating ${JSON.stringify(raw.rating)} out of range, stored as NULL`);
    } else {
      rating = Math.round(parsed * 10) / 10;
    }
  }

  let reviewsCount = 0;
  if (raw.reviews_count !== null && raw.reviews_count !== undefined) {
    const parsed = Number(raw.reviews_count);
    if (!Number.isInteger(parsed) || parsed < 0) {
      warnings.push(`${id}: reviews_count ${JSON.stringify(raw.reviews_count)} invalid, stored as 0`);
    } else {
      reviewsCount = parsed;
    }
  }

  const site = normalizeSite(raw.site);
  if (raw.site !== null && raw.site !== undefined && site === null && text(raw.site) !== null) {
    warnings.push(`${id}: site ${JSON.stringify(raw.site)} is not a usable URL, stored as NULL`);
  }

  const dedupKey = [dedupToken(name), dedupToken(city), dedupToken(address)].join('|');

  return {
    company: {
      id,
      name,
      category: text(raw.category),
      city,
      address,
      rating,
      reviewsCount,
      site,
      phone: normalizePhone(raw.phone),
      dedupKey,
    },
    warnings,
    error: null,
  };
}
