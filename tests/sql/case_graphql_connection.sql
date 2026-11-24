-- Case 2 of the tutorial (docs/reader-docs/teaching/cases/02-graphql-connection.md): hours from opening a pull
-- request to its first review, per author. The replies are read as JSON; a pull request whose reviews came
-- back null (the reply's errors say why) is counted as unknown, one with an empty list as waiting.
WITH prs AS (
  SELECT row_number() OVER () AS n, (node ->> 'number')::INT AS number, node ->> '$.author.login' AS author,
         (node ->> 'createdAt')::TIMESTAMPTZ AS created_at, node -> 'reviews' AS reviews
  FROM (SELECT unnest(json_extract(data, '$.repository.pullRequests.edges[*].node')) AS node
        FROM read_json('tests/fixtures/cases/graphql_connection.json', columns = {data: 'JSON'}))
), first_review AS (
  SELECT n, author, created_at, json_type(reviews) = 'OBJECT' AS reviews_known,
         (SELECT min((r ->> 'submittedAt')::TIMESTAMPTZ) FROM (SELECT unnest(json_extract(reviews, '$.nodes[*]')) AS r)) AS first_review_at
  FROM prs
), hours AS (
  SELECT *, date_diff('second', created_at, first_review_at) / 3600.0 AS hours FROM first_review
)
SELECT to_json(list({author: author, prs: prs, reviewed: reviewed, median_hours: median_hours, waiting: waiting, unknown: unknown} ORDER BY first_n)) AS result
FROM (SELECT author, min(n) AS first_n, count(*) AS prs, count(hours) AS reviewed, median(hours) AS median_hours,
             count(*) FILTER (WHERE reviews_known AND hours IS NULL) AS waiting,
             count(*) FILTER (WHERE NOT reviews_known) AS unknown
      FROM hours GROUP BY author);
