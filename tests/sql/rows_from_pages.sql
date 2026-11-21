-- the rows of every page, in page order: DuckDB reads the pages as one column of lists and unnests it
SELECT to_json(list(r)) AS result
FROM (SELECT unnest(result) AS r FROM read_json('tests/fixtures/api_pages.json'));
