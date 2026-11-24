-- quality_one_of.sql: per row of quality_raw.json, whether temp is one of the three markers (SQL's IN).
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'}))
SELECT list(temp IN ('N/A', 'NA', '9999') ORDER BY id) AS result FROM t;
