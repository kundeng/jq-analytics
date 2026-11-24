-- Case 4 of the tutorial (docs/reader-docs/teaching/cases/04-side-loaded.md): revenue per customer segment from
-- a JSON:API reply. An order points to its customer and its products by type and id; the records are given
-- once in `included`, and type and id together are the key (customer 7 and product 7 are different records).
WITH doc AS (
  SELECT * FROM read_json('tests/fixtures/cases/side_loaded.json', columns = {data: 'JSON', included: 'JSON'})
), inc AS (
  SELECT r ->> 'type' AS type, r ->> 'id' AS id, r -> 'attributes' AS attributes
  FROM (SELECT unnest(json_extract(included, '$[*]')) AS r FROM doc)
), orders AS (
  SELECT o ->> 'id' AS ord, o ->> '$.relationships.customer.data.type' AS ctype, o ->> '$.relationships.customer.data.id' AS cid,
         json_extract(o, '$.relationships.products.data[*]') AS products
  FROM (SELECT unnest(json_extract(data, '$[*]')) AS o FROM doc)
), lines AS (
  SELECT l.ord, c.attributes ->> 'segment' AS segment, (p.attributes ->> 'price')::INT AS price
  FROM (SELECT ord, ctype, cid, unnest(products) AS product FROM orders) l
  LEFT JOIN inc c ON c.type = l.ctype AND c.id = l.cid
  LEFT JOIN inc p ON p.type = l.product ->> 'type' AND p.id = l.product ->> 'id'
), by_segment AS (
  SELECT segment, count(DISTINCT ord) AS orders, sum(price) AS revenue, sum(price) / (SELECT sum(price) FROM lines) AS share
  FROM lines GROUP BY segment
)
SELECT to_json({
  by_segment: list_concat(
    (SELECT list(json_object('segment', segment, 'level', 'segment', 'orders', orders, 'revenue', revenue, 'share', share) ORDER BY segment NULLS FIRST) FROM by_segment),
    [(SELECT json_object('level', 'all', 'orders', count(DISTINCT ord), 'revenue', sum(price), 'share', 1) FROM lines)]),
  unresolved: (SELECT list({"order": ord, unresolved: [{type: ctype, id: cid}]} ORDER BY ord)
               FROM orders o WHERE NOT EXISTS (SELECT 1 FROM inc c WHERE c.type = o.ctype AND c.id = o.cid))
}) AS result;
