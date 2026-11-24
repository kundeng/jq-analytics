-- ntile(3) and ntile(4) over each key's rows ordered by w, ties in input order
SELECT to_json({n3: list(a ORDER BY rn), n4: list(b ORDER BY rn)}) AS result
FROM (SELECT rn, ntile(3) OVER o AS a, ntile(4) OVER o AS b
      FROM (SELECT row_number() OVER () AS rn, k, t, w, v FROM read_json('tests/fixtures/window_rows.json')) WINDOW o AS (PARTITION BY k ORDER BY w, rn));
