/**
 * Task 1 loader: reads data/data_pack/page_*.json and loads companies into PostgreSQL.
 *
 * Deduplication happens twice:
 *   1. in memory, by external id and by normalized name+city+address key;
 *   2. in the database, via the primary key and companies_dedup_key_uniq
 *      (ON CONFLICT DO NOTHING), so re-running the script is idempotent.
 *
 * Usage: npm run load:companies
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { normalizeCompany, type Company } from '../src/lib/company.ts';
import { closePool, getPool } from '../src/lib/db.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data/data_pack');
const BATCH_SIZE = 200;

type LoadedCompany = Company & { sourceFile: string };

interface Report {
  files: number;
  declaredTotal: number | null;
  recordsRead: number;
  duplicateById: number;
  duplicateByNaturalKey: number;
  rejected: string[];
  warnings: string[];
  inserted: number;
  skippedByDatabase: number;
}

async function readPages(): Promise<{ files: string[]; report: Report; companies: LoadedCompany[] }> {
  const files = (await readdir(DATA_DIR))
    .filter((file) => /^page_\d+\.json$/.test(file))
    .sort();

  const report: Report = {
    files: files.length,
    declaredTotal: null,
    recordsRead: 0,
    duplicateById: 0,
    duplicateByNaturalKey: 0,
    rejected: [],
    warnings: [],
    inserted: 0,
    skippedByDatabase: 0,
  };

  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const companies: LoadedCompany[] = [];

  for (const file of files) {
    const payload = JSON.parse(await readFile(path.join(DATA_DIR, file), 'utf8'));
    const items: unknown = payload?.items;
    if (!Array.isArray(items)) {
      report.rejected.push(`${file}: no "items" array`);
      continue;
    }
    if (typeof payload.total === 'number') report.declaredTotal = payload.total;

    for (const item of items) {
      report.recordsRead += 1;
      const { company, warnings, error } = normalizeCompany(item as Record<string, unknown>, file);
      report.warnings.push(...warnings);
      if (company === null) {
        report.rejected.push(error ?? `${file}: unknown problem`);
        continue;
      }
      if (seenIds.has(company.id)) {
        report.duplicateById += 1;
        continue;
      }
      if (seenKeys.has(company.dedupKey)) {
        report.duplicateByNaturalKey += 1;
        continue;
      }
      seenIds.add(company.id);
      seenKeys.add(company.dedupKey);
      companies.push({ ...company, sourceFile: file });
    }
  }

  return { files, report, companies };
}

async function insert(companies: LoadedCompany[], report: Report): Promise<void> {
  const pool = getPool();
  for (let offset = 0; offset < companies.length; offset += BATCH_SIZE) {
    const batch = companies.slice(offset, offset + BATCH_SIZE);
    const values: unknown[] = [];
    const rows = batch.map((company, index) => {
      const base = index * 11;
      values.push(
        company.id,
        company.name,
        company.category,
        company.city,
        company.address,
        company.rating,
        company.reviewsCount,
        company.site,
        company.phone,
        company.dedupKey,
        company.sourceFile,
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11})`;
    });

    const result = await pool.query(
      `INSERT INTO companies
         (id, name, category, city, address, rating, reviews_count, site, phone, dedup_key, source_file)
       VALUES ${rows.join(', ')}
       ON CONFLICT DO NOTHING`,
      values,
    );
    report.inserted += result.rowCount ?? 0;
    report.skippedByDatabase += batch.length - (result.rowCount ?? 0);
  }
}

function printReport(report: Report): void {
  const unique = report.recordsRead - report.duplicateById - report.duplicateByNaturalKey - report.rejected.length;
  console.log('\n=== companies load report ===');
  console.log(`files read              : ${report.files}`);
  console.log(`total declared by API   : ${report.declaredTotal ?? 'n/a'}`);
  console.log(`records read            : ${report.recordsRead}`);
  console.log(`duplicates by id        : ${report.duplicateById}`);
  console.log(`duplicates by name/city/address : ${report.duplicateByNaturalKey}`);
  console.log(`rejected (invalid)      : ${report.rejected.length}`);
  console.log(`unique candidates       : ${unique}`);
  console.log(`inserted                : ${report.inserted}`);
  console.log(`already in database     : ${report.skippedByDatabase}`);

  if (report.warnings.length > 0) {
    console.log(`\nfield-level corrections (${report.warnings.length}):`);
    for (const warning of report.warnings.slice(0, 20)) console.log(`  - ${warning}`);
    if (report.warnings.length > 20) console.log(`  ... and ${report.warnings.length - 20} more`);
  }
  if (report.rejected.length > 0) {
    console.log(`\nrejected records (${report.rejected.length}):`);
    for (const rejected of report.rejected.slice(0, 20)) console.log(`  - ${rejected}`);
  }
  if (report.declaredTotal !== null && report.declaredTotal !== report.recordsRead) {
    console.log(
      `\nWARNING: API declared ${report.declaredTotal} records but the pages contain ${report.recordsRead}`,
    );
  }
}

async function main(): Promise<void> {
  const { report, companies } = await readPages();
  await insert(companies, report);
  const { rows } = await getPool().query<{ count: string }>('SELECT count(*) FROM companies');
  printReport(report);
  console.log(`rows in companies       : ${rows[0].count}\n`);
  await closePool();
}

main().catch(async (error) => {
  console.error(error);
  await closePool();
  process.exit(1);
});
