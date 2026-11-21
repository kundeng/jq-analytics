-- the fiscal year starting in July (named by the year it ends), a Friday-Saturday weekend and three holidays,
-- for every day of 2024 to 2027, written the way a SQL report would: from the date alone
WITH days AS (SELECT cast(x AS DATE) AS dt FROM generate_series(DATE '2024-01-01', DATE '2027-12-31', INTERVAL 1 DAY) t(x))
SELECT to_json(list({date: strftime(dt, '%Y-%m-%d'),
                     fiscal_year: year(dt) + CASE WHEN month(dt) >= 7 THEN 1 ELSE 0 END,
                     fiscal_quarter: CAST(floor(((month(dt) - 7 + 12) % 12) / 3) AS INTEGER) + 1,
                     fiscal_month: ((month(dt) - 7 + 12) % 12) + 1,
                     is_business_day: dayofweek(dt) NOT IN (5, 6) AND strftime(dt, '%Y-%m-%d') NOT IN ('2026-12-25', '2027-01-01', '2026-07-03')} ORDER BY dt)) AS result
FROM days;
