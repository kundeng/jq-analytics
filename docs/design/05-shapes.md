# Shapes: what the library takes, makes and hands on

The library takes JSON or YAML as it arrives and does everyday analytic work on it: joins, groups, statistics, time, state over time, trees, graphs and measures at several levels, short of fitting a model. It also reshapes data into what the next tool reads once the work outgrows jq.

Every function takes **rows**: an array of objects. The array is one value: jq runs a filter once per value it receives, so the whole table goes in at once (`$rows | f`), never row by row (`$rows[] | f`). The README's rule 6, "One value in", lists the functions whose input is something else and says what happens when a row is passed where a table is expected. What differs between functions is which fields a row must carry. That requirement is a function's **shape**. This document defines the shapes, the sources that are not shapes yet, and the conversions between them.

## The picture

```mermaid
flowchart LR
  subgraph sources [Sources: how data arrives]
    N[nested documents]
    K[object keyed by id]
    E[event log]
    Y[YAML]
    X[nested tree]
  end
  subgraph shapes [Shapes: what functions take]
    T[table]
    S[several tables]
    I[intervals]
    TR[tree: node rows]
    G[graph: edge rows]
    ST[star: facts and dimensions]
  end
  subgraph out [Out: what the next tool reads]
    CSV[CSV]
    MAP[object keyed by id]
    NT[nested tree]
    NL[node-link graph]
    W[wide table]
  end
  Y -- "yq, gojq --yaml-input" --> N
  N -- "unnest, flatten_fields" --> T
  K -- "rows_from_map" --> T
  X -- "nodes_from_nested" --> TR
  E -- "cast_columns, parse_ts" --> T
  E -- "split_by" --> S
  T -- "intervals_from_events, state_blocks, sessions" --> I
  T -- "lookup" --> ST
  T -- "to_csv" --> CSV
  T -- "to_map" --> MAP
  T -- "pivot" --> W
  TR -- "nested_from_nodes" --> NT
  G -- "node_link" --> NL
```

## The shapes

| Shape | One row is | Example row | Families that take it |
|---|---|---|---|
| table | one record | `{"id": "REQ1", "site": "North", "hours": "4.5"}` | math over a list, types and time, grouping and windows, joins |
| several tables | not a row: one object whose fields are tables | `{"dhcp": [...], "firewall": [...]}` | `split_by` makes it; `keep_tables`, `shape` |
| intervals | one span of one key, from a start to an end | `{"ip": "10.0.0.5", "mac": "m1", "start": 1731900000, "end": 1731943200}` | `join_within`, `join_overlap`, `merge_intervals`, `concurrency`; made by `intervals_from_events`, `state_blocks`, `sessions` |
| tree | one node, pointing at its parent | `{"id": "ops", "parent": "ceo"}` | `tree_paths`, `tree_rollup`, `nested_from_nodes` |
| graph | one edge | `{"from": "web01", "to": "db01"}` | `reachable`, `hops`, `shortest_path`, `topo_order`, `components`, `node_link` |
| star | a fact table plus dimension tables; the library builds a measure context from it | fact `{"day": "2026-03-02", "site_id": "s1", "amount": 40}`, dimension `{"id": "s1", "region": "east"}` | `lookup`; `rollup`, `measure`, `measure_with`, `share_of` and the context changes |

Three rules hold for every shape:

- **Fields are read through expressions, never fixed names.** `tree_paths(.emp_id; .manager_id)` works on any node rows, and a nested field can be read in place: `group_agg(.user.dept; length)`.
- **Values arrive as strings.** `cast_columns` and `parse_ts` turn them into numbers and epoch seconds before anything else runs; `""` becomes null.
- **Nulls behave as in SQL.** Aggregates skip them, a null join key never matches, a null group key forms one group.

A calendar is both a dimension and a set of intervals: `calendar` gives one row per day with its year, quarter, month and weeks, to `lookup` by date as a dimension of a star, and each day's local `start` and `end`, so `join_within` places an event in its day.

When the shape of a table is not known yet, `profile` shows it: one row per column with what is present, missing, empty and of which type. `diff_tables` compares two versions of one table by key.

## Sources that are not shapes

A source is a form data arrives in. It has to become a shape before a function can use it.

| Source | Looks like | Becomes | Through |
|---|---|---|---|
| nested document | a row holding arrays and objects | a table: one row per array element, nested objects as columns | `unnest`, `flatten_fields` |
| object keyed by id | `{"web01": {...}, "db01": {...}}` | a table, sorted by key | `rows_from_map` |
| nested tree | each node holding a `children` array | tree: node rows | `nodes_from_nested` |
| YAML | any of the above, in YAML | JSON first | `yq -o=json`, or `gojq --yaml-input` |
| API reply | rows in an envelope, a GraphQL connection, side-loaded records, buckets, or several calls | a table | see "Replies from APIs" |
| event log | rows with an entity, a time and what happened | see below | |

**An event log is a source, not a shape.** Its rows are already a table. What it becomes depends on the question:

| Question | The event log becomes | Through |
|---|---|---|
| how long was each ticket in each state? | intervals | `state_blocks` |
| which device held this address at 14:05? | intervals | `intervals_from_events`, then `join_within` |
| who reports to whom after these HR changes? | a tree | the latest row per person, then `tree_paths` |
| which hosts talked to which? | a graph | one edge row per pair, then `components` |
| how far do users get through view, cart, pay? | a table of one row per entity, then one per step | `funnel_steps`, `funnel` |
| of the users first seen in January, how many came back? | a table of one row per cohort and period | `cohorts`, `retention` |
| in what order can these steps run? | a graph | one edge row per "must come before", then `topo_order` |
| requests per site per month, with subtotals? | a star | `lookup` to attach dimensions, then `rollup` |

## Replies from APIs

The commonest source of JSON for analysis is the reply to an API call, and a reply is not a table: the rows sit inside an envelope, behind a link to the next page, beside the records they point to, or in the replies of several calls. Six kinds cover most of what an analyst meets; each is shown here with a made-up reply of the shape the API returns, the unwrap that turns it into a table, and the mistake people make with it. Where plain jq does the unwrap in a line and has no trap, the section shows the line and the library adds nothing; where the line has a trap, a function carries it. The calls themselves (authentication, paging loops, retries) belong to the caller: an audited fetch, a flow's replay step, a script.

| Source | Looks like | Example APIs | Becomes a table through | Carried to an answer in |
|---|---|---|---|---|
| envelope and pages | rows under a key, with a link, cursor or offset to the next page | ServiceNow `{"result": [...]}`, Microsoft Graph `{"value": [...], "@odata.nextLink": ...}`, many `{"data": [...]}` | `rows_from_pages` | [case 1](../reader-docs/teaching/cases/01-paged-rest.md), [case 3](../reader-docs/teaching/cases/03-list-then-detail.md) |
| GraphQL connection | `data.<path>.edges[].node` with `pageInfo`; connections inside nodes; an `errors` array beside partial `data` | GitHub, Shopify, most GraphQL APIs | `rows_from_connection` | [case 2](../reader-docs/teaching/cases/02-graphql-connection.md) |
| side-loaded records | rows pointing to related records by type and id, the related records given once in `included` | JSON:API, normalised REST, front-end stores | `resolve_refs` | [case 4](../reader-docs/teaching/cases/04-side-loaded.md) |
| aggregation buckets | nested `buckets` arrays, one level per grouping | Elasticsearch, OpenSearch, some metrics APIs | `rows_from_buckets` | [case 5](../reader-docs/teaching/cases/05-buckets.md) |
| RPC replies | a batch of replies matched to requests by `id`, a result or an error each | JSON-RPC, internal "action" endpoints | plain jq: `join_left` on the id | |
| several related calls | a list call, then a call per item, or calls to several systems, each reply kept with its request | list-then-detail, a ticket and its CMDB record and its logs | `rows_from_calls` | [case 3](../reader-docs/teaching/cases/03-list-then-detail.md) |

This section shows each unwrap on a few rows. The tutorial's second part ([the cases](../reader-docs/teaching/cases/README.md)) carries one reply of each kind through to the answer to a question, with the table after every stage; the last column links each source to its case.

Two functions serve any of them: `type_outline` shows an unfamiliar reply's structure with types, to choose the unwrap by, and `merge_docs` merges two documents when a reply and a default or a second page of settings must be combined.

### What a reply looks like, and how to read it first

A reply of the ServiceNow kind, two rows out of a larger list. Outline it before writing any unwrap:

```jq
{result: [
  {sys_id: "a1", number: "INC001", priority: 2, assigned_to: {value: "u1"}, closed_at: null},
  {sys_id: "a2", number: "INC002", priority: "3", assigned_to: "", closed_at: "2026-01-03", note: "x"}]}
| type_outline
```

```json
{"result": [{"assigned_to": {"one of": ["string", {"value": "string"}]}, "closed_at": "null|string", "note?": "string", "number": "string", "priority": "number|string", "sys_id": "string"}]}
```

The outline says what an unwrap must expect before it fails on row 4,000: `priority` is a number in one row and a string in the other, `assigned_to` is a string in one row and an object in the other, `note` is missing from some rows. `shape` and `profile` start from a table and cannot be used until the rows are out of the envelope.

### Envelope and pages

```jq
[{result: [{sys_id: "a1", number: "INC001"}, {sys_id: "a2", number: "INC002"}]},
 {result: [{sys_id: "a3", number: "INC003"}]}]
| rows_from_pages(.result; .sys_id) | map(.number)
```

```json
["INC001","INC002","INC003"]
```

Plain jq is `map(.result[])` and it is right when the pages do not overlap. The mistake is believing they cannot: offset paging reads each page as "rows N to N+99 of whatever the table holds now", so a record created or closed between two calls pushes one row onto two pages, or onto none. The repeat is the trace of it, and a function that wants the rows once refuses it, naming the key and the two pages (`rows_from_pages`). A row lost between two pages leaves no trace; compare the count with the API's own total where it gives one. A cursor or `@odata.nextLink` is followed by the caller; the function takes the replies it collected. Decision: function.

### GraphQL connection

```jq
{data: {repository: {issues: {edges: [
  {cursor: "c1", node: {number: 1, title: "Crash on start"}},
  {cursor: "c2", node: {number: 2, title: "Add export"}}]}}}}
| rows_from_connection(.data.repository.issues)
```

```json
[{"number":1,"title":"Crash on start","cursor":"c1"},{"number":2,"title":"Add export","cursor":"c2"}]
```

Plain jq is `.data.repository.issues.edges | map(.node + {cursor})`. It has two traps. A GraphQL server answers HTTP 200 whatever happens, with an `errors` array and as much data as it could get, so a reader of `data` alone passes a failed query off as an empty list. And the cursor is the only way to ask for the next page, and is on the edge, not the node: `map(.node)` drops it. `rows_from_connection` keeps the cursor, quotes the first error message unless asked to keep the partial data, and accepts an array of page replies. A connection inside a node (`labels` of an issue) stays a value in its row; unwrap it with a second call, or with `unnest` on its `nodes`. Decision: function.

### Side-loaded records

```jq
{data: [{type: "articles", id: "1", title: "Joins", author: {type: "people", id: "9"}}],
 included: [{type: "people", id: "9", name: "Ada"}]} as $d
| $d.data | resolve_refs($d.included; "unresolved") | map({title, author: .author.name, unresolved})
```

```json
[{"title":"Joins","author":"Ada","unresolved":[]}]
```

A reply that gives each related record once, and refers to it by `{type, id}`, cannot be flattened with `unnest`: the row holds a pointer, not the thing. Plain jq builds an index and looks each pointer up, which is `INDEX` and a lookup per field, and most hand-written versions index by `id` alone, so person 9 and comment 9 become one record. `resolve_refs` keys on type and id together, replaces every pointer at any depth, leaves a pointer whose record was not included as it was and lists it in the row (a sparse reply is normal, not a failure), and refuses two included records with one key. Decision: function.

### Aggregation buckets

```jq
{by_site: {buckets: [
  {key: "North", doc_count: 5, by_month: {buckets: [{key: "2026-01", doc_count: 3, avg_hours: {value: 4.5}}, {key: "2026-02", doc_count: 2, avg_hours: {value: 6}}]}},
  {key: "South", doc_count: 4, by_month: {buckets: [{key: "2026-01", doc_count: 4, avg_hours: {value: 2}}]}}]}}
| rows_from_buckets(["site", "month"])
```

```json
[{"site":"North","month":"2026-01","doc_count":3,"avg_hours":4.5},{"site":"North","month":"2026-02","doc_count":2,"avg_hours":6},{"site":"South","month":"2026-01","doc_count":4,"avg_hours":2}]
```

One level of `buckets` per grouping, the numbers at the leaves. The plain jq is a nested loop whose depth is fixed in the program, so it breaks when the query gains a grouping, and it takes the count of a middle bucket for the count of its leaves. `rows_from_buckets` takes the level names from the caller, one column each, and refuses a reply that is deeper or shallower than the names: a different table on the next query is worse than an error. A level with no buckets gives no rows. Decision: function.

### RPC replies

A batch of calls answered in one array, each reply naming its request by `id`, in any order, with a result or an error:

```jq
[{id: 1, host: "web01"}, {id: 2, host: "db01"}] as $requests
| [{id: 2, error: {message: "host down"}}, {id: 1, result: {pct: 41}}] as $replies
| $requests | join_left($replies; .id; .id) | map({host, pct: .result.pct, error: .error.message})
```

```json
[{"host":"web01","pct":41,"error":null},{"host":"db01","pct":null,"error":"host down"}]
```

The mistake is matching by position: a batch's replies come back in any order, and a failed call may be missing. The existing join on the id is the whole unwrap. Decision: plain jq; no function. (A batch that was kept as `{request, response}` records is the next case.)

### Several related calls

```jq
[{request: {method: "GET", host: "web01"}, response: {result: [{id: "d1", name: "nic0"}, {id: "d2", name: "nic1"}]}},
 {request: {method: "GET", host: "db01"}, response: {result: [{id: "d3", name: "eth0"}]}}]
| rows_from_calls(.response.result) | map({name, host: .request_host})
```

```json
[{"name":"nic0","host":"web01"},{"name":"nic1","host":"web01"},{"name":"eth0","host":"db01"}]
```

A list call and then one call per item, or a call to each of several systems, leaves replies that mean nothing apart from the call that made them: the device list says nothing of the host it was asked of. Plain jq concatenates the rows and loses the request, and every hand-written way of keeping it differs. The form that keeps them together is the record `{request, response}`, which is how an audited fetch keeps a call; `rows_from_calls` puts each request field on each row as `request_<field>`, so the rows can be joined to another call's by them, and refuses a call with no rows at that path, quoting the reply's own error. Decision: function.

### Not here

- **Making the calls.** Authentication, paging loops, retries and rate limits are the caller's.
- **XML and SOAP**, which are not JSON; convert first.
- **GraphQL schema introspection.** The function reads replies, not schemas.
- **Cursor and link following.** `pageInfo.endCursor` and `@odata.nextLink` tell the caller what to ask next.
- **Real replies.** The samples here are made up in the shape each API's documentation gives; they were not checked against live ServiceNow, Microsoft Graph or Splunk replies (decision file 2026-11-21-02 records why and what would change that).

## One case through three shapes

A made-up export of service requests, as an API returns it:

```json
[{"id": "REQ1", "site": {"code": "N", "region": "east"}, "events": [
    {"at": "2026-03-02 09:00:00", "state": "open"},
    {"at": "2026-03-02 11:00:00", "state": "waiting"},
    {"at": "2026-03-02 15:00:00", "state": "open"},
    {"at": "2026-03-03 09:00:00", "state": "closed"}]},
 {"id": "REQ2", "site": {"code": "S", "region": "west"}, "events": [
    {"at": "2026-03-02 10:00:00", "state": "open"},
    {"at": "2026-03-02 12:00:00", "state": "closed"}]}]
```

The question: hours spent open, by region.

1. **Nested document to tables.** Two tables come out of the export: the requests, and one row per event (plain jq here; `flatten_fields` and `unnest` do the same on wider exports):

   ```jq
   map({id, region: .site.region}) as $requests
   | map(. as $r | .events[] | {id: $r.id, t: (.at | parse_ts), state})
   ```

   | id | t (shown as a time) | state |
   |---|---|---|
   | REQ1 | 03-02 09:00 | open |
   | REQ1 | 03-02 11:00 | waiting |
   | REQ1 | 03-02 15:00 | open |
   | REQ1 | 03-03 09:00 | closed |
   | REQ2 | 03-02 10:00 | open |
   | REQ2 | 03-02 12:00 | closed |

2. **Table to intervals.** `state_blocks(.id; .t; .state)`: one row per stay in a state, from its start to the next change. The last state of each request has no end yet.

   | key | state | start | end | duration (hours) |
   |---|---|---|---|---|
   | REQ1 | open | 03-02 09:00 | 03-02 11:00 | 2 |
   | REQ1 | waiting | 03-02 11:00 | 03-02 15:00 | 4 |
   | REQ1 | open | 03-02 15:00 | 03-03 09:00 | 18 |
   | REQ1 | closed | 03-03 09:00 | null | null |
   | REQ2 | open | 03-02 10:00 | 03-02 12:00 | 2 |
   | REQ2 | closed | 03-02 12:00 | null | null |

   REQ1 is open twice. A plain "time from first open to close" would give 24 hours and count the 4 hours of waiting.

3. **Intervals to a star, then a grouped table.** Keep the `open` rows, attach each request as a dimension with `lookup`, and group by its region:

   ```jq
   | map(select(.state == "open"))
   | lookup($requests; .key; .id; "req")
   | group_agg(.req.region; {open_hours: (map(.duration / 3600) | add)})
   ```

   ```json
   [{"key":"east","open_hours":20},{"key":"west","open_hours":2}]
   ```

   Hand check: east is 2 + 18, west is 2. The three steps joined with `|` are one program; it gives this answer on jq 1.7.1, jq 1.8.2, gojq and jaq.

## Splitting large input

A caller that partitions the input and runs each part separately gets the same answer only if the split respects the function. The rule per kind of function:

| The function's answer | Safe split | Combine by |
|---|---|---|
| a sum or count over rows (`sum_nonnull`, `count_nonnull`, `group_agg` with sums and counts) | anywhere | adding the parts |
| reads only its own group's rows (`median`, `quantile_cont`, `group_agg` with any aggregate, `window` windows, `pivot`) | by the group key | concatenating |
| orders one entity's rows in time (`state_blocks`, `transitions`, `sessions`, `runs`, `join_asof`, `intervals_from_events` by resource, `merge_intervals` by key) | by the entity key, each part in time order | concatenating |
| reads two tables (`join_*`, `lookup`, `join_overlap`) | both tables by the join key | concatenating |
| walks a tree or graph (`tree_paths`, `tree_rollup`, `reachable`, `components`) | by connected component; when components are not known in advance, do not split | concatenating |
| totals at several levels (`rollup`, `measure_with`, `share_of`) | do not split: a subtotal reads rows of every part | |

A mean is not a sum: split it as its group's rows, or carry the sum and the count and divide at the end.

Keys that almost match are a property of two tables, not a shape: clean the key expression first; `join_fuzzy` compares within a blocking key for small tables; edit distance belongs in a database.

## What stays out

- **Model fitting and machine learning.**
- **Edit distance and phonetic matching.** jq computes them about a thousand times slower than a database.
- **Heavy volume.** jq works on one value at a time on one core. Past a few hundred thousand rows, or when the same data answers many questions, shape the data out to a columnar engine such as DuckDB. The README carries the measured line.
- **Binary formats.** jq cannot write Parquet or Excel.

## Adding a shape or a converter

The tests a new one must pass, worked on the next shape in line:

1. **Is it rows?** A shape is rows with required fields, or one object holding tables. *Intervals:* rows with a key, a start and an end. Yes.
2. **Does a family take it as it is?** If no function reads it, it is a source, not a shape. *Intervals:* `join_within`, `join_overlap`, `merge_intervals` and `concurrency` read them. Yes.
3. **What makes it?** Name the conversion from a shape or source that exists. *Intervals:* `intervals_from_events`, `state_blocks` and `sessions` from an event table.
4. **What does it refuse?** State the error for input that is not the shape. *Intervals:* an end before its start is an error in `merge_intervals` and `concurrency`; `join_overlap` and `join_within` match nothing for such a row.
5. **How is it split?** Add its row to the split table. *Intervals:* by key.

A candidate that fails test 2 is added as a source with its converter, as the nested tree was.
