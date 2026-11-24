-- quality_check_where.sql: the cells of temp and opened that hold a marker, as violation rows in row
-- order, then temp before opened. The fixture's id is the 1-based row number.
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'})),
     u AS (SELECT id AS "row", 1 AS pos, 'temp' AS field, temp AS value FROM t
           UNION ALL SELECT id, 2, 'opened', opened FROM t)
SELECT list({"row": "row", field: field, rule: 'missing marker', value: value} ORDER BY "row", pos) AS result
FROM u WHERE value IN ('N/A', 'NA', '9999');
