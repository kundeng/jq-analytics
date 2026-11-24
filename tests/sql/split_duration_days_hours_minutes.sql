-- seconds split into days, hours and minutes only: on the absolute value, whole days, whole hours of the rest, and the rest in minutes as a fraction; the sign of the input is then put on every part
SELECT to_json(list({'d': sign(s) * floor(abs(s) / 86400), 'h': sign(s) * floor(fmod(abs(s), 86400) / 3600), 'm': sign(s) * fmod(abs(s), 3600) / 60} ORDER BY rn)) AS result
FROM (SELECT s, row_number() OVER () AS rn FROM read_json('tests/fixtures/durations_seconds.json', columns = {s: 'DOUBLE'}));
