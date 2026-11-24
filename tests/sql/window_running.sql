-- running minimum, maximum and count of v from the start of each key's rows ordered by t, and the first and last w of the key
SELECT to_json({mn: list(a ORDER BY rn), mx: list(b ORDER BY rn), cnt: list(c ORDER BY rn), first_w: list(d ORDER BY rn), last_w: list(e ORDER BY rn)}) AS result
FROM (SELECT rn,
        min(v) OVER (PARTITION BY k ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS a,
        max(v) OVER (PARTITION BY k ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS b,
        count(v) OVER (PARTITION BY k ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS c,
        first_value(w) OVER (PARTITION BY k ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS d,
        last_value(w) OVER (PARTITION BY k ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS e
      FROM (SELECT row_number() OVER () AS rn, k, t, w, v FROM read_json('tests/fixtures/window_rows.json')));
