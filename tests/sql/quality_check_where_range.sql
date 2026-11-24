-- quality_check_where_range.sql: temp cells that read as a number outside -60 to 60, the marker 9999 left out.
WITH t AS (FROM read_json('tests/fixtures/quality_raw.json', columns = {id: 'INTEGER', temp: 'VARCHAR', opened: 'VARCHAR'})),
     n AS (SELECT id, temp, TRY_CAST(temp AS DOUBLE) AS x FROM t)
SELECT list({"row": id, field: 'temp', rule: 'out of range', value: temp} ORDER BY id) AS result
FROM n WHERE x IS NOT NULL AND x <> 9999 AND (x < -60 OR x > 60);
