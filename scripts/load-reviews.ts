/**
 * Task 3 loader: puts data/data_pack/review.csv into the review_import staging table
 * verbatim (all columns TEXT), then runs the anomaly checks from db/anomalies.sql.
 *
 * Nothing is cleaned or dropped on the way in — a loader that silently fixes bad rows
 * hides exactly what this task asks to find.
 *
 * Usage: npm run load:reviews
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseCsv } from '../src/lib/csv';
import { closePool, getPool } from '../src/lib/db';

const CSV_PATH = path.resolve(process.cwd(), 'data/data_pack/review.csv');
const EXPECTED_HEADER = ['id', 'name', 'category', 'city', 'address', 'rating', 'reviews_count', 'site', 'phone'];

async function main(): Promise<void> {
  const { header, rows } = parseCsv(await readFile(CSV_PATH, 'utf8'));
  const pool = getPool();

  console.log('=== review.csv load report ===');
  console.log(`header                  : ${header.join(', ')}`);
  if (header.join(',') !== EXPECTED_HEADER.join(',')) {
    console.log(`WARNING: header differs from the expected company columns (${EXPECTED_HEADER.join(', ')})`);
  }
  console.log(`data rows               : ${rows.length}`);

  const wrongWidth = rows.filter((row) => row.length !== header.length).length;
  console.log(`rows with wrong width   : ${wrongWidth}`);

  await pool.query('TRUNCATE review_import');
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const cell = (position: number): string | null => row[position] ?? null;
    await pool.query(
      `INSERT INTO review_import
         (row_number, id, name, category, city, address, rating, reviews_count, site, phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        index + 2, // +2: CSV line number, header is line 1
        cell(0),
        cell(1),
        cell(2),
        cell(3),
        cell(4),
        cell(5),
        cell(6),
        cell(7),
        cell(8),
      ],
    );
  }

  const { rows: loaded } = await pool.query<{ count: string }>('SELECT count(*) FROM review_import');
  console.log(`loaded into review_import: ${loaded[0].count}`);

  const anomaliesSql = await readFile(path.resolve(process.cwd(), 'db/anomalies.sql'), 'utf8');
  const checks = anomaliesSql
    .split(/;\s*\n/)
    .map((statement) => statement.trim())
    // Each chunk starts with its "-- check:" label, so keep the ones that also carry SQL.
    .filter((statement) =>
      statement.split('\n').some((line) => line.trim().length > 0 && !line.trim().startsWith('--')),
    );

  console.log('\n=== anomaly checks (db/anomalies.sql) ===');
  for (const check of checks) {
    const label = check.match(/--\s*check:\s*(.+)/)?.[1] ?? 'check';
    const { rows: result } = await pool.query(check);
    console.log(`\n-- ${label}`);
    if (result.length === 0) {
      console.log('   clean');
    } else {
      for (const row of result.slice(0, 12)) console.log('   ', JSON.stringify(row));
      if (result.length > 12) console.log(`    ... and ${result.length - 12} more rows`);
    }
  }

  await closePool();
}

main().catch(async (error) => {
  console.error(error);
  await closePool();
  process.exit(1);
});
