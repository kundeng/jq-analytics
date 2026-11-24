-- quality_report_mixed.sql: violation rows of three kinds on quality_numbers.json in one report:
-- check_columns (n over 100; n null), check_where (n negative) and check_unique on id (field NULL,
-- rule 'unique', the key as the value, one violation per row holding it). seq is the order the checks
-- are concatenated in; check_columns lists rows in order and, within a row, rules of one field.
WITH t AS (SELECT *, row_number() OVER () AS "row"
           FROM read_json('tests/fixtures/quality_numbers.json', columns = {id: 'INTEGER', n: 'INTEGER'})),
     v AS (SELECT 1 AS seq, "row", 'n' AS field, 'max' AS rule, n AS value FROM t WHERE n > 100
           UNION ALL SELECT 1, "row", 'n', 'nullable', n FROM t WHERE n IS NULL
           UNION ALL SELECT 2, "row", 'n', 'negative', n FROM t WHERE n < 0
           UNION ALL SELECT 3, "row", NULL, 'unique', id FROM t WHERE id IN (SELECT id FROM t GROUP BY id HAVING count(*) > 1)),
     d AS (SELECT field, rule, value, row_number() OVER (PARTITION BY field, rule ORDER BY to_json(value)::VARCHAR) AS k
           FROM (SELECT DISTINCT field, rule, value FROM v)),
     dv AS (SELECT field, rule, count(*) AS "distinct", list(value ORDER BY k) FILTER (k <= 10) AS "values" FROM d GROUP BY field, rule),
     g AS (SELECT field, rule, count(*) AS "count", list("row" ORDER BY seq, "row") AS "rows" FROM v GROUP BY field, rule)
SELECT list({field: g.field, rule: g.rule, "count": g."count", "distinct": dv."distinct", "values": dv."values", "rows": g."rows"}
            ORDER BY g.field NULLS FIRST, g.rule) AS result
FROM g JOIN dv ON g.field IS NOT DISTINCT FROM dv.field AND g.rule = dv.rule;
