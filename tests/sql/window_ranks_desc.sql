-- the rank family over each key's rows ordered by w descending: the largest w is rank 1
SELECT to_json({rank: list(r ORDER BY rn), dense: list(dr ORDER BY rn), pct: list(pr ORDER BY rn), cume: list(cd ORDER BY rn)}) AS result
FROM (SELECT rn, rank() OVER o AS r, dense_rank() OVER o AS dr, percent_rank() OVER o AS pr, cume_dist() OVER o AS cd
      FROM (SELECT row_number() OVER () AS rn, k, t, w, v FROM read_json('tests/fixtures/window_rows.json')) WINDOW o AS (PARTITION BY k ORDER BY w DESC));
