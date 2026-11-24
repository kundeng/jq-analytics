-- quality_replace.sql: the markers N/A, NA and 9999 in temp and opened set to NULL; every other cell as it was.
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'}))
SELECT list({id: id, temp: CASE WHEN temp IN ('N/A', 'NA', '9999') THEN NULL ELSE temp END,
             opened: CASE WHEN opened IN ('N/A', 'NA', '9999') THEN NULL ELSE opened END} ORDER BY id) AS result FROM t;
