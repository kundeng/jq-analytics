-- quality_report.sql: the worked example of spec 122. Three checks on quality_raw.json (seq is the
-- order they are concatenated in), then one row per field and rule: how many cells, how many distinct
-- values, the first 10 distinct values by their JSON text, and every row number.
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'})),
     n AS (SELECT *, TRY_CAST(temp AS DOUBLE) AS x FROM t),
     v AS (SELECT 1 AS seq, id AS "row", 'temp' AS field, 'missing marker' AS rule, temp AS value FROM t WHERE temp IN ('N/A', 'NA', '9999')
           UNION ALL SELECT 1, id, 'opened', 'missing marker', opened FROM t WHERE opened IN ('N/A', 'NA', '9999')
           UNION ALL SELECT 2, id, 'temp', 'not a number', temp FROM t
                     WHERE temp <> '' AND temp NOT IN ('N/A', '9999') AND NOT regexp_matches(temp, '^-?[0-9]+(\.[0-9]+)?$')
           UNION ALL SELECT 3, id, 'temp', 'out of range', temp FROM n WHERE x IS NOT NULL AND x <> 9999 AND (x < -60 OR x > 60)),
     d AS (SELECT field, rule, value, row_number() OVER (PARTITION BY field, rule ORDER BY to_json(value)::VARCHAR) AS k
           FROM (SELECT DISTINCT field, rule, value FROM v)),
     dv AS (SELECT field, rule, count(*) AS "distinct", list(value ORDER BY k) FILTER (k <= 10) AS "values" FROM d GROUP BY field, rule),
     g AS (SELECT field, rule, count(*) AS "count", list("row" ORDER BY seq, "row") AS "rows" FROM v GROUP BY field, rule)
SELECT list({field: g.field, rule: g.rule, "count": g."count", "distinct": dv."distinct", "values": dv."values", "rows": g."rows"}
            ORDER BY g.field, g.rule) AS result
FROM g JOIN dv ON g.field = dv.field AND g.rule = dv.rule;
