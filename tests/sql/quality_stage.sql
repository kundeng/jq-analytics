-- quality_stage.sql: the whole stage on quality_raw.json: markers to NULL, the leading space trimmed,
-- the date that does not exist (30 February) to NULL, then the casts: temp a DOUBLE, opened a UTC instant.
SET TimeZone = 'UTC';
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'})),
     r AS (SELECT id, ltrim(CASE WHEN temp IN ('N/A', 'NA', '9999') THEN NULL ELSE temp END) AS temp,
                  CASE WHEN opened IN ('N/A', 'NA', '9999', '2026-02-30 00:00:00') THEN NULL ELSE opened END AS opened FROM t)
SELECT list({id: id, temp: temp::DOUBLE, opened: epoch(nullif(opened, '')::TIMESTAMPTZ)} ORDER BY id) AS result FROM r;
