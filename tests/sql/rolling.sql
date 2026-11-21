-- a trailing 86,400-second window over time (RANGE frame, left end closed at 86,399 preceding for whole-second times), per key
SELECT to_json(list(m ORDER BY rn)) AS result
FROM (SELECT row_number() OVER () AS rn, k, t, v FROM read_json('tests/fixtures/readings_gaps.json')) r
JOIN (SELECT rn AS rn2, avg(v) OVER (PARTITION BY k ORDER BY t RANGE BETWEEN 86399 PRECEDING AND CURRENT ROW) AS m
      FROM (SELECT row_number() OVER () AS rn, k, t, v FROM read_json('tests/fixtures/readings_gaps.json'))) x ON r.rn = x.rn2;
