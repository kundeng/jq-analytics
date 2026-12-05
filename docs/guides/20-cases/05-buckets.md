---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - src/jq_analytics/analytics.jq@4b4f3a7
  - docs/design/05-shapes.md@4b4f3a7
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@4b4f3a7
checked_by: tools/check_primer.py --library
---

# Case 5: aggregation buckets to a service-by-hour table

A search engine of the Elasticsearch kind can count on the server and return only the counts. The reply to such a query is not rows: it is `buckets` inside `buckets`, one level per grouping, with the numbers at the innermost level. This page takes one such reply, errors counted per service and then per hour, to a table with a row per service and a column per hour. The data is made up. Every output below is written by a run of the program above it on three jq engines (`tools/check_primer.py`); nothing is typed in.

## The question

**How many errors did each service log in each hour, as one table with every hour present; and what is each service's share of all the errors?**

"Every hour present" is the part that needs care. A server that counts documents returns a bucket only where there was something to count, so an hour in which a service logged nothing is absent from the reply, and the table has to show it as 0.

## The reply, as returned

```jq
# input: tests/fixtures/cases/buckets.json
.
```

```json
{
  "took": 14,
  "timed_out": false,
  "hits": {"total": {"value": 40, "relation": "eq"}, "hits": []},
  "aggregations": {
    "by_service": {
      "doc_count_error_upper_bound": 0,
      "sum_other_doc_count": 0,
      "buckets": [
        {
          "key": "checkout",
          "doc_count": 20,
          "by_hour": {
            "buckets": [
              {"key_as_string": "2026-06-01T09:00:00.000Z", "key": 1780304400000, "doc_count": 8},
              {"key_as_string": "2026-06-01T10:00:00.000Z", "key": 1780308000000, "doc_count": 9},
              {"key_as_string": "2026-06-01T11:00:00.000Z", "key": 1780311600000, "doc_count": 3}
            ]
          }
        },
        {
          "key": "search",
          "doc_count": 12,
          "by_hour": {
            "buckets": [
              {"key_as_string": "2026-06-01T09:00:00.000Z", "key": 1780304400000, "doc_count": 4},
              {"key_as_string": "2026-06-01T10:00:00.000Z", "key": 1780308000000, "doc_count": 2},
              {"key_as_string": "2026-06-01T11:00:00.000Z", "key": 1780311600000, "doc_count": 6}
            ]
          }
        },
        {"key": "auth", "doc_count": 8, "by_hour": {"buckets": [{"key_as_string": "2026-06-01T10:00:00.000Z", "key": 1780308000000, "doc_count": 5}, {"key_as_string": "2026-06-01T11:00:00.000Z", "key": 1780311600000, "doc_count": 3}]}}
      ]
    }
  }
}
```

- `hits.hits` is empty: the query asked for no documents, only counts. `hits.total.value` says 40 documents matched.
- `aggregations.by_service.buckets` has one bucket per service: its name in `key`, its count in `doc_count`.
- Inside each, `by_hour.buckets` has one bucket per hour. Its `key` is the start of the hour in milliseconds since 1970; `key_as_string` is the same instant as text.
- `checkout` and `search` have three hour buckets, 09:00, 10:00 and 11:00. `auth` has two: its first error came in the 10:00 hour, so there is no 09:00 bucket for it.
- `sum_other_doc_count` is the number of documents in services beyond the ones listed. It is 0 here; when it is not, the buckets are not the whole picture.

## Look before unwrapping

```jq
# input: tests/fixtures/cases/buckets.json
type_outline
```

```json
{
  "aggregations": {
    "by_service": {"buckets": [{"by_hour": {"buckets": [{"doc_count": "number", "key": "number", "key_as_string": "string"}]}, "doc_count": "number", "key": "string"}], "doc_count_error_upper_bound": "number", "sum_other_doc_count": "number"}
  },
  "hits": {"hits": [], "total": {"relation": "string", "value": "number"}},
  "timed_out": "boolean",
  "took": "number"
}
```

Two levels of `buckets`, the outer under `by_service` and the inner under `by_hour`: those are the two groupings, from the outside in. The outline cannot show a missing hour, since every bucket that is present has the same fields.

## The answer this page builds toward

<!-- output: whole -->
```json
{
  "by_hour": [
    {"service": "checkout", "09:00": 8, "10:00": 9, "11:00": 3},
    {"service": "search", "09:00": 4, "10:00": 2, "11:00": 6},
    {"service": "auth", "09:00": 0, "10:00": 5, "11:00": 3}
  ],
  "share": [
    {"service": "auth", "level": "service", "errors": 8, "share": 0.2},
    {"service": "checkout", "level": "service", "errors": 20, "share": 0.5},
    {"service": "search", "level": "service", "errors": 12, "share": 0.3},
    {"level": "all", "errors": 40, "share": 1}
  ]
}
```

`by_hour` is the table: a row per service, a column per hour, 0 where the reply had no bucket. `share` has each service's errors and its share of the 40, and a last row for all services.

## A hand check

| Service | 09:00 | 10:00 | 11:00 | Total | Share of 40 |
|---|---|---|---|---|---|
| checkout | 8 | 9 | 3 | 20 | 0.5 |
| search | 4 | 2 | 6 | 12 | 0.3 |
| auth | no bucket | 5 | 3 | 8 | 0.2 |

20 + 12 + 8 = 40, the number `hits.total.value` reports.

## The program, stage by stage

```mermaid
flowchart LR
  A["nested buckets"] --> B["2. one row per innermost bucket<br/>rows_from_buckets"]
  B --> C["3. seconds, and plain names<br/>plain jq"]
  C --> D["4. every service at every hour<br/>fill_grid"]
  D --> E["5. a label per hour<br/>format_local"]
  E --> F["6. a column per hour<br/>pivot"]
  E --> G["7. share of the total<br/>rollup, share_of"]
  F --> H["the answer"]
  G --> H
```

The table is long (one row per service and hour) until stage 6, which makes it wide. Filling the gaps happens while it is long, because a missing row is easy to add and a missing cell in a wide table has no place to be.

### Stage 2: one row per innermost bucket

`rows_from_buckets(levels)` takes the aggregations object and the names to give the grouping levels, from the outside in:

```jq
# input: tests/fixtures/cases/buckets.json
# name: leaves
.aggregations | rows_from_buckets(["service", "hour"])
```

```json
[
  {"service": "checkout", "hour": 1780304400000, "doc_count": 8},
  {"service": "checkout", "hour": 1780308000000, "doc_count": 9},
  {"service": "checkout", "hour": 1780311600000, "doc_count": 3},
  {"service": "search", "hour": 1780304400000, "doc_count": 4},
  {"service": "search", "hour": 1780308000000, "doc_count": 2},
  {"service": "search", "hour": 1780311600000, "doc_count": 6},
  {"service": "auth", "hour": 1780308000000, "doc_count": 5},
  {"service": "auth", "hour": 1780311600000, "doc_count": 3}
]
```

Eight rows, one per hour bucket. Each level's `key` became a column under the name given for it, and the innermost bucket's `doc_count` came with it. The `doc_count` of the service buckets (20, 12, 8) is not in the table: it is a subtotal of rows that are, and keeping it beside them would count every error twice.

The number of names has to match the depth of the reply. With one name it stops, because a query that gained a grouping should not produce a different table without anyone noticing:

```jq
# input: tests/fixtures/cases/buckets.json
.aggregations | try rows_from_buckets(["service"]) catch .
```

```json
"rows_from_buckets: the buckets go deeper than $levels, which names 1"
```

Before going on, check that the buckets are all of it. The rows should add up to the documents matched, and nothing should be in the unlisted remainder:

```jq
# input: tests/fixtures/cases/buckets.json
{matched: .hits.total.value,
 in_rows: (.aggregations | rows_from_buckets(["service", "hour"]) | map(.doc_count) | add),
 not_listed: .aggregations.by_service.sum_other_doc_count}
```

```json
{"matched": 40, "in_rows": 40, "not_listed": 0}
```

### Stage 3: seconds, and names that say what the columns are

```jq
# after: leaves
# name: counts
map({service, hour: (.hour / 1000), errors: .doc_count})
```

```json
[
  {"service": "checkout", "hour": 1780304400, "errors": 8},
  {"service": "checkout", "hour": 1780308000, "errors": 9},
  {"service": "checkout", "hour": 1780311600, "errors": 3},
  {"service": "search", "hour": 1780304400, "errors": 4},
  {"service": "search", "hour": 1780308000, "errors": 2},
  {"service": "search", "hour": 1780311600, "errors": 6},
  {"service": "auth", "hour": 1780308000, "errors": 5},
  {"service": "auth", "hour": 1780311600, "errors": 3}
]
```

Plain jq. The hour is divided by 1,000 because the functions that work with time take seconds since 1970, and the reply gave milliseconds. `doc_count` becomes `errors`, which is what it counts here.

### Stage 4: every service at every hour

```jq
# after: counts
# name: filled
fill_grid(["service"]; "hour"; 3600; {errors: 0})
```

```json
[
  {"service": "checkout", "hour": 1780304400, "errors": 8},
  {"service": "checkout", "hour": 1780308000, "errors": 9},
  {"service": "checkout", "hour": 1780311600, "errors": 3},
  {"service": "search", "hour": 1780304400, "errors": 4},
  {"service": "search", "hour": 1780308000, "errors": 2},
  {"service": "search", "hour": 1780311600, "errors": 6},
  {"service": "auth", "hour": 1780304400, "errors": 0},
  {"service": "auth", "hour": 1780308000, "errors": 5},
  {"service": "auth", "hour": 1780311600, "errors": 3}
]
```

- `fill_grid(keys; time field; step; fill)`: for every value of the key fields, a row at every step from the earliest time in the table to the latest. The step is 3,600 seconds, one hour.
- A combination the table lacked gets a row with the key, the time and the fill. Here that is one row: `auth` at 09:00 with `errors: 0`.

Nine rows, three services at three hours. The fill is 0 and not `null` because the server counted and found nothing; `null` would say the count is unknown.

### Stage 5: a label per hour

```jq
# after: filled
# name: labelled
map(.label = (.hour | format_local("UTC"; "%H:%M")))
```

```json
[
  {"service": "checkout", "hour": 1780304400, "errors": 8, "label": "09:00"},
  {"service": "checkout", "hour": 1780308000, "errors": 9, "label": "10:00"},
  {"service": "checkout", "hour": 1780311600, "errors": 3, "label": "11:00"},
  {"service": "search", "hour": 1780304400, "errors": 4, "label": "09:00"},
  {"service": "search", "hour": 1780308000, "errors": 2, "label": "10:00"},
  {"service": "search", "hour": 1780311600, "errors": 6, "label": "11:00"},
  {"service": "auth", "hour": 1780304400, "errors": 0, "label": "09:00"},
  {"service": "auth", "hour": 1780308000, "errors": 5, "label": "10:00"},
  {"service": "auth", "hour": 1780311600, "errors": 3, "label": "11:00"}
]
```

`format_local(zone; format)` writes an instant as text in a time zone. The labels become column names in the next stage. The zone is a decision: these are UTC hours, and for a table read by people in one place the zone's name goes here (`"America/Detroit"`) and daylight saving is applied.

### Stage 6: a column per hour

```jq
# after: labelled
(map(.label) | unique) as $hours
| pivot($hours; {service}; .label; .errors; add)
```

```json
[
  {"service": "checkout", "09:00": 8, "10:00": 9, "11:00": 3},
  {"service": "search", "09:00": 4, "10:00": 2, "11:00": 6},
  {"service": "auth", "09:00": 0, "10:00": 5, "11:00": 3}
]
```

- `(map(.label) | unique) as $hours`: the column names, taken from the data and sorted: `["09:00", "10:00", "11:00"]`.
- `pivot(columns; row key; column of; value of; aggregate)`: one output row per `service`; for each name in `$hours`, the `errors` of the rows whose `label` is that name, combined with `add`.
- Every row has every column, in the same order, because the columns come from the list and not from each row's own data.

### Stage 7: each service's share

```jq
# after: labelled
rollup(["service"];
  {errors: measure(map(.errors) | add),
   share: share_of(map(.errors) | add; without_filter("service"))})
```

```json
[
  {"service": "auth", "level": "service", "errors": 8, "share": 0.2},
  {"service": "checkout", "level": "service", "errors": 20, "share": 0.5},
  {"service": "search", "level": "service", "errors": 12, "share": 0.3},
  {"level": "all", "errors": 40, "share": 1}
]
```

- `rollup(dimensions; cell)`: one row per service, then one for all, marked by `level`.
- `measure(f)`: `f` on the cell's own rows, here the sum of their errors.
- `share_of(f; change)`: the cell's sum divided by the sum of a changed cell; `without_filter("service")` lifts the restriction to one service, so the divisor is 40.

## What plain jq does with this reply

A loop inside a loop, one array per service: the name, then the counts of its hour buckets in order.

```jq
# input: tests/fixtures/cases/buckets.json
.aggregations.by_service.buckets | map([.key] + [.by_hour.buckets[].doc_count])
```

```json
[
  ["checkout", 8, 9, 3],
  ["search", 4, 2, 6],
  ["auth", 5, 3]
]
```

Read as a table with the columns service, 09:00, 10:00, 11:00, the third row says `auth` logged 5 errors at 09:00, 3 at 10:00 and nothing at 11:00. It logged none at 09:00, 5 at 10:00 and 3 at 11:00. A row built from the buckets that happen to exist puts each count in the next free column, and the hour it belongs to is lost. Nothing in the output marks the row as short except its length.

The loop is also two levels deep because the program says so. When the query gains a third grouping, the same program still runs and returns the counts of the wrong level.

## The whole program

```jq
# input: tests/fixtures/cases/buckets.json
# name: whole
.aggregations
| rows_from_buckets(["service", "hour"])
| map({service, hour: (.hour / 1000), errors: .doc_count})
| fill_grid(["service"]; "hour"; 3600; {errors: 0})
| map(.label = (.hour | format_local("UTC"; "%H:%M")))
| (map(.label) | unique) as $hours
| {by_hour: pivot($hours; {service}; .label; .errors; add),
   share: rollup(["service"];
     {errors: measure(map(.errors) | add),
      share: share_of(map(.errors) | add; without_filter("service"))})}
```

```json
{
  "by_hour": [
    {"service": "checkout", "09:00": 8, "10:00": 9, "11:00": 3},
    {"service": "search", "09:00": 4, "10:00": 2, "11:00": 6},
    {"service": "auth", "09:00": 0, "10:00": 5, "11:00": 3}
  ],
  "share": [
    {"service": "auth", "level": "service", "errors": 8, "share": 0.2},
    {"service": "checkout", "level": "service", "errors": 20, "share": 0.5},
    {"service": "search", "level": "service", "errors": 12, "share": 0.3},
    {"level": "all", "errors": 40, "share": 1}
  ]
}
```

The same answer is computed in SQL by `tests/sql/case_buckets.sql`, and the test run compares the two on five engines (case `case_buckets` in `tests/cases.json`).

## What this page does not cover

- **An hour missing for every service.** `fill_grid` fills from the earliest to the latest time in the table, so an hour inside that range that no service has is filled for all of them. An hour before the first or after the last is not known to the table; ask the server for fixed bounds, or add a row at each end.
- **Services beyond the listed ones.** When `sum_other_doc_count` is not 0, the buckets cover only the top services and a share of "all errors" computed from them is a share of the listed ones. Use `hits.total.value` as the divisor, or ask for more buckets.
- **Metrics inside a bucket.** A bucket can carry an average or a sum beside its count (`{"avg_ms": {"value": 41.5}}`). `rows_from_buckets` puts each in a column under its name; this reply has none.

## The functions used

| Function | What it did here | How it is written | Tutorial chapter |
|---|---|---|---|
| `type_outline` | showed the two levels of `buckets` | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_outline-type_outline) | 2 |
| `rows_from_buckets` | one row per innermost bucket, a column per level; refused the wrong number of levels | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#rows_from_buckets) | 2 |
| `fill_grid` | the missing hour as a row with 0 | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#fill_grid) | 7 |
| `format_local` | an hour as a column label | [time zones and calendar](../90-reference/05-families/15-time-zones-and-calendar.md#format_local) | 3 |
| `pivot` | a row per service, a column per hour | [reshape](../90-reference/05-families/40-reshape.md#pivot) | 7 |
| `rollup` | a row per service and a row for all | [measures in a context](../90-reference/05-families/60-measures-in-a-context.md#rollup) | 11 |
| `measure`, `share_of`, `without_filter` | errors per service, and its share of all | [measures in a context](../90-reference/05-families/60-measures-in-a-context.md#measure-measure_with-share_of), [the context changes](../90-reference/05-families/60-measures-in-a-context.md#without_filter-only_filters-with_filter) | 11 |

The chapters are those of the [tutorial outline](../../steering/tutorial-outline.md). The other cases are listed in the [index](index.md).
