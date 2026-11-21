-- business days between dates, and the date n business days away, from a table of days with the same rules
CREATE TEMP TABLE bd AS
  SELECT cast(x AS DATE) AS dt, row_number() OVER (ORDER BY x) AS rn
  FROM generate_series(DATE '2026-01-01', DATE '2027-06-30', INTERVAL 1 DAY) t(x)
  WHERE dayofweek(cast(x AS DATE)) NOT IN (0, 6) AND strftime(cast(x AS DATE), '%Y-%m-%d') NOT IN ('2026-12-25', '2027-01-01', '2026-07-03', '2026-05-25');
SELECT to_json({
  between: [(SELECT count(*) FROM bd WHERE dt >= DATE '2026-12-18' AND dt < DATE '2027-01-06'),
            -(SELECT count(*) FROM bd WHERE dt >= DATE '2026-12-18' AND dt < DATE '2027-01-06'),
            (SELECT count(*) FROM bd WHERE dt >= DATE '2026-05-22' AND dt < DATE '2026-05-26'),
            (SELECT count(*) FROM bd WHERE dt >= DATE '2026-03-07' AND dt < DATE '2026-03-08')],
  plus: [strftime((SELECT dt FROM bd WHERE rn = (SELECT max(rn) FROM bd WHERE dt <= DATE '2026-12-23') + 10), '%Y-%m-%d'),
         strftime((SELECT dt FROM bd WHERE rn = (SELECT max(rn) FROM bd WHERE dt <= DATE '2026-12-24') + 1), '%Y-%m-%d')],
  minus: [strftime((SELECT dt FROM bd WHERE rn = (SELECT min(rn) FROM bd WHERE dt >= DATE '2027-01-04') - 3), '%Y-%m-%d'),
          strftime((SELECT dt FROM bd WHERE rn = (SELECT min(rn) FROM bd WHERE dt >= DATE '2026-05-26') - 1), '%Y-%m-%d')]}) AS result;
