-- the last non-null value at or before each row, per key, in time order; the later non-null value for fill_up
SELECT to_json({down: list(d ORDER BY rn), up: list(u ORDER BY rn)}) AS result
FROM (SELECT rn,
        last_value(v IGNORE NULLS) OVER (PARTITION BY k ORDER BY t, rn ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS d,
        first_value(v IGNORE NULLS) OVER (PARTITION BY k ORDER BY t, rn ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING) AS u
      FROM (SELECT row_number() OVER () AS rn, k, t, v FROM read_json('tests/fixtures/readings_gaps.json')));
