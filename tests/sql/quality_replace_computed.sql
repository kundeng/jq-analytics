-- quality_replace_computed.sql: a replacement computed from the old value: a temp that starts with a space, trimmed.
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'}))
SELECT list({id: id, temp: CASE WHEN temp LIKE ' %' THEN ltrim(temp) ELSE temp END, opened: opened} ORDER BY id) AS result FROM t;
