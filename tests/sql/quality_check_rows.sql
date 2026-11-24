-- quality_check_rows.sql: tickets closed before they were opened, as violation rows whose value is the whole row.
WITH t AS (FROM read_json('tests/fixtures/quality_tickets.json', columns = {id: 'INTEGER', opened: 'VARCHAR', closed: 'VARCHAR'}))
SELECT list({"row": id, field: NULL, rule: 'closed before opened', value: {id: id, opened: opened, closed: closed}} ORDER BY id) AS result
FROM t WHERE closed::TIMESTAMP < opened::TIMESTAMP;
