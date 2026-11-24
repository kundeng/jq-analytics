-- elapsed time from a to b in each unit: the interval's seconds divided by the unit's seconds (a week 604,800, a day 86,400); NULL when either end is NULL
SELECT to_json(list({'id': id, 'w': epoch(b - a) / 604800, 'd': epoch(b - a) / 86400, 'h': epoch(b - a) / 3600, 'm': epoch(b - a) / 60, 's': epoch(b - a)} ORDER BY id)) AS result
FROM read_json('tests/fixtures/time_between_pairs.json', columns = {id: 'INTEGER', a: 'TIMESTAMP', b: 'TIMESTAMP'});
