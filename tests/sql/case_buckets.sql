-- Case 5 of the tutorial (docs/reader-docs/teaching/cases/05-buckets.md): errors per service and hour from nested
-- aggregation buckets, every hour present (0 where the reply had no bucket), and each service's share of all
-- errors. A bucket's key is epoch milliseconds; the hours are a grid of 3,600 seconds from the first to the last.
WITH leaf AS (
  SELECT row_number() OVER () AS n, s ->> 'key' AS service, (h ->> 'key')::BIGINT // 1000 AS hour, (h ->> 'doc_count')::INT AS errors
  FROM (SELECT s, unnest(json_extract(s, '$.by_hour.buckets[*]')) AS h
        FROM (SELECT unnest(json_extract(aggregations, '$.by_service.buckets[*]')) AS s
              FROM read_json('tests/fixtures/cases/buckets.json', columns = {aggregations: 'JSON'})))
), services AS (
  SELECT service, min(n) AS first_n FROM leaf GROUP BY service
), hours AS (
  SELECT unnest(generate_series(min(hour), max(hour), 3600)) AS hour FROM leaf
), grid AS (
  SELECT s.service, s.first_n, h.hour, strftime(make_timestamp(h.hour * 1000000), '%H:%M') AS label, coalesce(l.errors, 0) AS errors
  FROM services s CROSS JOIN hours h LEFT JOIN leaf l ON l.service = s.service AND l.hour = h.hour
), by_hour AS (
  SELECT first_n, json_merge_patch(json_object('service', service), json_group_object(label, errors)) AS row FROM grid GROUP BY service, first_n
), share AS (
  SELECT service, sum(errors) AS errors, sum(errors) / (SELECT sum(errors) FROM grid) AS share FROM grid GROUP BY service
)
SELECT to_json({
  by_hour: (SELECT list(row ORDER BY first_n) FROM by_hour),
  share: list_concat(
    (SELECT list(json_object('service', service, 'level', 'service', 'errors', errors, 'share', share) ORDER BY service) FROM share),
    [(SELECT json_object('level', 'all', 'errors', sum(errors), 'share', 1) FROM grid)])
}) AS result;
