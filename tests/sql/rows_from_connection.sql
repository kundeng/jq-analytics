-- the node of every edge with its cursor: the edges list unnested, the cursor added to the node's fields
SELECT to_json(list(struct_insert(e.node, cursor := e.cursor))) AS result
FROM (SELECT unnest(data.repository.issues.edges) AS e FROM read_json('tests/fixtures/api_graphql.json'));
