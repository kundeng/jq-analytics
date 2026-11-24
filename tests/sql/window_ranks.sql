-- the rank family over each key's rows ordered by w, as SQL computes it, in the rows' input order
SELECT to_json({dense: list(dr ORDER BY rn), pct: list(pr ORDER BY rn), cume: list(cd ORDER BY rn)}) AS result
FROM (SELECT rn, dense_rank() OVER o AS dr, percent_rank() OVER o AS pr, cume_dist() OVER o AS cd
      FROM (SELECT row_number() OVER () AS rn, k, t, w, v FROM read_json('tests/fixtures/window_rows.json')) WINDOW o AS (PARTITION BY k ORDER BY w));
