-- Schema for the company directory loaded from the internal API dump (page_001..020.json).
-- Applied automatically by docker-compose on first start of an empty volume,
-- and idempotently by `npm run db:schema`.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS companies (
    -- External identifier from the source API. Stable across pages, so it is the primary key.
    id             text PRIMARY KEY,
    name           text NOT NULL,
    category       text,
    city           text,
    address        text,
    -- Source ratings are 0.0..5.0 with one decimal; NULL means "not rated yet".
    rating         numeric(2, 1) CHECK (rating IS NULL OR rating BETWEEN 0 AND 5),
    reviews_count  integer NOT NULL DEFAULT 0 CHECK (reviews_count >= 0),
    site           text,
    phone          text,
    -- Normalized natural key: catches the same company arriving under a different id.
    dedup_key      text NOT NULL,
    source_file    text NOT NULL,
    loaded_at      timestamptz NOT NULL DEFAULT now()
);

-- Second deduplication level: same name + city + address, regardless of external id.
CREATE UNIQUE INDEX IF NOT EXISTS companies_dedup_key_uniq ON companies (dedup_key);

-- Staging table for review.csv (task 3). Every column stays TEXT on purpose:
-- the point is to inspect the file as delivered, not to let the database reject rows silently.
CREATE TABLE IF NOT EXISTS review_import (
    row_number    integer PRIMARY KEY,   -- line number in the CSV, header excluded
    id            text,
    name          text,
    category      text,
    city          text,
    address       text,
    rating        text,
    reviews_count text,
    site          text,
    phone         text,
    loaded_at     timestamptz NOT NULL DEFAULT now()
);

-- Query paths used by queries.sql and the /companies page.
CREATE INDEX IF NOT EXISTS companies_city_idx     ON companies (city);
CREATE INDEX IF NOT EXISTS companies_category_idx ON companies (category);
CREATE INDEX IF NOT EXISTS companies_rating_idx   ON companies (rating) WHERE rating IS NOT NULL;
-- Case-insensitive substring search by name (ILIKE '%...%').
CREATE INDEX IF NOT EXISTS companies_name_trgm_idx ON companies USING gin (name gin_trgm_ops);
