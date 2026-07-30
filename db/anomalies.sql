-- Task 3: anomaly checks over the raw review.csv staging table.
-- Every statement carries a label comment; scripts/load-reviews.ts runs them in order
-- and prints the rows each one returns. A statement returning no rows is clean.

-- check: file shape — columns present in review.csv
SELECT string_agg(column_name, ', ' ORDER BY ordinal_position) AS columns
FROM information_schema.columns
WHERE table_name = 'review_import'
  AND column_name NOT IN ('row_number', 'loaded_at');

-- check: fully empty rows
SELECT row_number
FROM review_import
WHERE coalesce(id, '') = ''
  AND coalesce(name, '') = ''
  AND coalesce(city, '') = '';

-- check: duplicate ids inside the file
SELECT id, count(*) AS rows, array_agg(row_number ORDER BY row_number) AS at_lines
FROM review_import
WHERE coalesce(id, '') <> ''
GROUP BY id
HAVING count(*) > 1
ORDER BY id;

-- check: duplicate name+city+address inside the file
SELECT lower(btrim(name)) AS name, lower(btrim(city)) AS city, count(*) AS rows,
       array_agg(row_number ORDER BY row_number) AS at_lines
FROM review_import
WHERE coalesce(name, '') <> ''
GROUP BY 1, 2, lower(btrim(address))
HAVING count(*) > 1
ORDER BY 1;

-- check: ids that already exist in companies (rows are not new)
SELECT count(*) AS overlapping_ids
FROM review_import r
JOIN companies c ON c.id = r.id;

-- check: overlapping ids whose payload contradicts what is already stored
SELECT r.row_number, r.id, c.name AS name_in_db, r.name AS name_in_csv,
       c.city AS city_in_db, r.city AS city_in_csv,
       c.rating AS rating_in_db, r.rating AS rating_in_csv
FROM review_import r
JOIN companies c ON c.id = r.id
WHERE c.name IS DISTINCT FROM r.name
   OR c.city IS DISTINCT FROM r.city
   OR c.rating::text IS DISTINCT FROM r.rating
ORDER BY r.row_number;

-- check: ids outside the c_000001..c_001999 sequence of the source dump
SELECT row_number, id
FROM review_import
WHERE coalesce(id, '') <> ''
  AND (id !~ '^c_\d{6}$' OR substring(id from 3)::int >= 2000)
ORDER BY id;

-- check: rating not parseable as a number
SELECT row_number, id, rating
FROM review_import
WHERE coalesce(rating, '') <> ''
  AND rating !~ '^-?\d+(\.\d+)?$'
ORDER BY row_number;

-- check: rating numeric but outside 0..5
SELECT row_number, id, rating
FROM review_import
WHERE rating ~ '^-?\d+(\.\d+)?$'
  AND (rating::numeric < 0 OR rating::numeric > 5)
ORDER BY row_number;

-- check: rating missing
SELECT count(*) AS empty_ratings
FROM review_import
WHERE coalesce(rating, '') = '';

-- check: reviews_count not a non-negative integer
SELECT row_number, id, reviews_count
FROM review_import
WHERE coalesce(reviews_count, '') = ''
   OR reviews_count !~ '^\d+$'
ORDER BY row_number;

-- check: city values that do not match any city already in companies
SELECT r.city, count(*) AS rows, array_agg(r.row_number ORDER BY r.row_number) AS at_lines
FROM review_import r
WHERE coalesce(r.city, '') <> ''
  AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.city = r.city)
GROUP BY r.city
ORDER BY rows DESC;

-- check: city values that only differ from a known city by case or padding
SELECT r.row_number, r.id, r.city AS city_in_csv, c.city AS canonical_city
FROM review_import r
JOIN LATERAL (
    SELECT DISTINCT city FROM companies
    WHERE lower(btrim(city)) = lower(btrim(r.city))
      AND city IS DISTINCT FROM r.city
) c ON true
ORDER BY r.row_number;

-- check: text fields that look like UTF-8 read as cp1251 (mojibake)
SELECT row_number, id, name, city
FROM review_import
-- UTF-8 Cyrillic decoded as cp1251 always produces these two-character sequences.
WHERE name LIKE ANY (ARRAY['%Р°%', '%Рµ%', '%Рѕ%', '%СЂ%', '%С‚%', '%Рё%'])
   OR city LIKE ANY (ARRAY['%Р°%', '%Рµ%', '%Рѕ%', '%СЂ%', '%С‚%', '%Рё%'])
ORDER BY row_number;

-- check: site that is not a usable URL
SELECT row_number, id, site
FROM review_import
WHERE coalesce(site, '') <> ''
  AND site !~ '^https?://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
ORDER BY row_number;

-- check: phone that does not match the +7 (XXX) XXX-XX-XX format used by the source dump
SELECT row_number, id, phone
FROM review_import
WHERE coalesce(phone, '') <> ''
  AND phone !~ '^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$'
ORDER BY row_number;

-- check: rows missing a name
SELECT row_number, id
FROM review_import
WHERE coalesce(btrim(name), '') = ''
ORDER BY row_number;

-- check: empty site and phone counts
SELECT
    count(*) FILTER (WHERE coalesce(site, '') = '')  AS empty_site,
    count(*) FILTER (WHERE coalesce(phone, '') = '') AS empty_phone,
    count(*)                                          AS total_rows
FROM review_import;
