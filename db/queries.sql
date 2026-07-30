-- Task 1 analytics queries. Run: npm run db:queries
-- (or: psql "$DATABASE_URL" -f db/queries.sql)

-- 1. Top 5 categories by company count.
SELECT
    category,
    count(*) AS companies
FROM companies
WHERE category IS NOT NULL
GROUP BY category
ORDER BY companies DESC, category
LIMIT 5;

-- 2. Average rating per city, counting only companies with 10 or more reviews.
--    Companies without a rating are excluded from the average but still gated by the review threshold.
SELECT
    city,
    round(avg(rating), 2) AS avg_rating,
    count(*)              AS rated_companies
FROM companies
WHERE reviews_count >= 10
  AND rating IS NOT NULL
GROUP BY city
ORDER BY avg_rating DESC, city;

-- 3. Share of companies that have a website, per category.
SELECT
    category,
    count(*)                                        AS companies,
    count(site)                                     AS with_site,
    round(100.0 * count(site) / count(*), 1)        AS with_site_pct
FROM companies
WHERE category IS NOT NULL
GROUP BY category
ORDER BY with_site_pct DESC, companies DESC;
