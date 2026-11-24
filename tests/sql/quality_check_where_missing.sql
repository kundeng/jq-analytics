-- quality_check_where_missing.sql: rows whose temp is null or absent (both NULL to SQL), as violation rows.
WITH t AS (FROM read_json('tests/fixtures/quality_missing.json', columns = {id: 'INTEGER', temp: 'VARCHAR'}))
SELECT list({"row": id, field: 'temp', rule: 'no value', value: temp} ORDER BY id) AS result FROM t WHERE temp IS NULL;
