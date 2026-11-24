-- quality_report_cap.sql: 30 cells holding 25 distinct values "m0" to "m24" under one rule: the report
-- counts all 30, says 25 distinct, and lists the first 10 by JSON text ("m0", "m1", "m10", "m11", ...).
WITH v AS (SELECT i + 1 AS "row", 'm' || (i % 25) AS value FROM range(30) r(i)),
     d AS (SELECT value, row_number() OVER (ORDER BY to_json(value)::VARCHAR) AS k FROM (SELECT DISTINCT value FROM v))
SELECT [{field: 'v', rule: 'all', "count": (SELECT count(*) FROM v), "distinct": (SELECT count(*) FROM d),
         "values": (SELECT list(value ORDER BY k) FROM d WHERE k <= 10),
         "rows": (SELECT list("row" ORDER BY "row") FROM v)}] AS result;
