-- Case 3 of the tutorial (docs/reader-docs/teaching/cases/03-list-then-detail.md): tickets per device model, and
-- the tickets with no device with the reason. Three kinds of reply in one document: the ticket list, one detail
-- call per ticket kept with its request, and two pages of the inventory.
WITH doc AS (
  SELECT * FROM read_json('tests/fixtures/cases/list_then_detail.json', columns = {ticket_list: 'JSON', ticket_details: 'JSON', inventory_pages: 'JSON'})
), listed AS (
  SELECT (t ->> 'id')::INT AS id FROM (SELECT unnest(json_extract(ticket_list, '$.tickets[*]')) AS t FROM doc)
), tickets AS (
  SELECT row_number() OVER () AS n, (t ->> 'id')::INT AS id, t ->> 'device_serial' AS device_serial
  FROM (SELECT unnest(json_extract(ticket_details, '$[*].response.ticket')) AS t FROM doc)
), devices AS (
  SELECT d ->> 'serialNumber' AS serial, d ->> 'model' AS model
  FROM (SELECT unnest(json_extract(inventory_pages, '$[*].value[*]')) AS d FROM doc)
), joined AS (
  SELECT t.*, d.model FROM tickets t LEFT JOIN devices d ON t.device_serial = d.serial
), no_device AS (
  SELECT id, CASE WHEN device_serial IS NULL THEN 'no device on the ticket'
                  ELSE 'device ' || device_serial || ' is not in the inventory' END AS why
  FROM joined WHERE model IS NULL
  UNION ALL
  SELECT id, 'the detail call failed' FROM listed WHERE id NOT IN (SELECT id FROM tickets)
)
SELECT to_json({
  by_model: (SELECT list({model: model, tickets: tickets} ORDER BY first_n)
             FROM (SELECT model, min(n) AS first_n, count(*) AS tickets FROM joined WHERE model IS NOT NULL GROUP BY model)),
  no_device: (SELECT list({id: id, why: why} ORDER BY id) FROM no_device)
}) AS result;
