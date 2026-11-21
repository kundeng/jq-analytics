-- date_trunc in the session's time zone, as DuckDB computes it, for every unit and every instant of the fixture
SET TimeZone = 'America/Detroit';
SELECT to_json({'hour': list(epoch(date_trunc('hour', to_timestamp(t))) ORDER BY rn), 'day': list(epoch(date_trunc('day', to_timestamp(t))) ORDER BY rn), 'week': list(epoch(date_trunc('week', to_timestamp(t))) ORDER BY rn), 'month': list(epoch(date_trunc('month', to_timestamp(t))) ORDER BY rn), 'quarter': list(epoch(date_trunc('quarter', to_timestamp(t))) ORDER BY rn), 'year': list(epoch(date_trunc('year', to_timestamp(t))) ORDER BY rn)}) AS result
FROM (SELECT t, row_number() OVER () AS rn FROM read_json('tests/fixtures/bucket_instants.json'));
