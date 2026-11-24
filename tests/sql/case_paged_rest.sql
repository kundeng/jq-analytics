-- Case 1 of the tutorial (docs/reader-docs/teaching/cases/01-paged-rest.md): the median days to close per
-- assignment group, and the rows left out with the reason. priority and assigned_to change type from row to
-- row, so each row is read as JSON and the three fields the answer needs are taken out as text.
WITH rows AS (
  SELECT row_number() OVER () AS n, r ->> 'assignment_group' AS grp,
         r ->> 'opened_at' AS opened_text, r ->> 'closed_at' AS closed_text
  FROM (SELECT unnest(result) AS r FROM read_json('tests/fixtures/cases/paged_rest.json', columns = {result: 'JSON[]'}))
), measured AS (
  SELECT n, grp,
         CASE WHEN closed_text IN ('N/A', '') THEN 'no close time'
              WHEN closed_text < opened_text THEN 'closed before opened' END AS rule,
         CASE WHEN closed_text NOT IN ('N/A', '') AND closed_text >= opened_text
              THEN date_diff('second', opened_text::TIMESTAMP, closed_text::TIMESTAMP) / 86400.0 END AS days
  FROM rows
), by_group AS (
  SELECT grp, min(n) AS first_n, count(*) AS incidents, count(days) AS measured, median(days) AS median_days
  FROM measured GROUP BY grp
), left_out AS (
  SELECT rule, count(*) AS count, list(n ORDER BY n) AS rows FROM measured WHERE rule IS NOT NULL GROUP BY rule
)
SELECT to_json({
  by_group: (SELECT list({"group": grp, incidents: incidents, measured: measured, median_days: median_days} ORDER BY first_n) FROM by_group),
  left_out: (SELECT list({rule: rule, count: count, rows: rows} ORDER BY rule) FROM left_out)
}) AS result;
