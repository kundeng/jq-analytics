---
audience: readers of the library's code, and contributors
status: published
written_from:
  - src/jq_analytics/analytics.jq@a6454d2
  - docs/reader-docs/families/notes/grouping.md@0099bec
generated_by: tools/readout.py
---

# Grouping

Generated from `src/jq_analytics/analytics.jq` and `docs/reader-docs/families/notes/grouping.md`. Do not edit.

**Used in** the tutorial's cases: [case 1, a paged REST reply to a median per group](../teaching/cases/01-paged-rest.md) (`group_agg`); [case 2, a GraphQL connection, with a connection inside it, to a time to first review](../teaching/cases/02-graphql-connection.md) (`group_agg`); [case 3, a list call, a call per item, and a second system, to a count per device model](../teaching/cases/03-list-then-detail.md) (`group_agg`).

## Design

### What it is for

Two definitions. `_groups` is used all over the library (intervals, funnels, shapes); `group_agg` is the public face. Together they answer "per site, how many, and what is the mean": SQL's `GROUP BY`. The input is a table; the output is a table with one row per group, holding the key's fields and the fields the aggregate computed.

```jq
[{site: "N", x: 1}, {site: "S", x: 5}, {site: null, x: 7}, {site: "N", x: null}, {site: "N", x: 3}]
| group_agg({site}; map(.x) | {rows: length, n: count_nonnull, mean: mean})
```

```json
[
  {"site": "N", "rows": 3, "n": 2, "mean": 2},
  {"site": "S", "rows": 1, "n": 1, "mean": 5},
  {"site": null, "rows": 1, "n": 1, "mean": 7}
]
```

The first argument, the key, is a filter run on each row; the second, the aggregate, is a filter run on each group, which is an array of rows, and it must return an object. Any expression may be a key: `{site, month}` groups by two fields, `{big: (.x > 2)}` by a computed one.

### The rules it keeps

- **Groups come in the order their keys first appear**, on every engine; rows inside a group keep input order. In the example N comes first because the first row is N.
- **A null key forms one group of its own**, as in SQL's `GROUP BY` (README, rule 2).
- **Keys are compared as values**, so the number `1` and the string `"1"` are two groups, and two object keys are equal when all their fields are.
- **The key is copied into the output row.** An object key is merged in as it is (`{site}` gives a column `site`); any other key goes in a field named `key`. A result field with the same name as a key field overwrites it.
- **Nulls inside a group** are the aggregate's business: `length` counts every row, `count_nonnull` and `mean` skip nulls (page 05).
- **Refuses** an input that is not a table (page 00). A bare word as the key (`site` without the dot) is jq's own error `site/0 is not defined`.

### Beside core jq, SQL and pandas

The core-jq idiom is `group_by(.site) | map({site: .[0].site, n: length})`. It gives the same groups with the same rows, with two differences:

- **Order.** `group_by` sorts on the key, so its groups come out in jq's sort order: null first, then `"N"`, then `"S"`, on jq 1.7.1, gojq and jaq alike. `group_agg` keeps the order of the data, so input sorted by date gives a report sorted by date, and a key that is an object, which has no order a reader would expect, comes out in the order it was met. gojq additionally prints every object's fields sorted by name (`{"n":1,"site":null}`), which is printing, not grouping.
- **The key is written once.** In the idiom it is named twice: once to group and once to copy it from the group's first row (`.[0].site`).

The `_groups` note below shows how first-appearance order is built on top of `group_by` in four steps, and why it is not a `reduce` into an object keyed by group (quadratic copying, and a different key order on gojq).

SQL: `SELECT site, count(*), count(x), avg(x) FROM t GROUP BY site` gives the same three rows. Their order is not defined unless the query sorts: DuckDB returned S, null, N on one run of this table.

pandas: `df.groupby("site")["x"].agg(["size", "count", "mean"])` sorts the groups by key and **drops the null-key group** by default. `groupby("site", sort=False, dropna=False)` gives the library's answer: N, S, then the null group (checked with pandas 3.1.1).

What the family adds: a stated order that holds on every engine, a null group as SQL has, and a key that names its own output column.

### Decisions

- **Order of first appearance**, from 0.1.0 (README, rule 3). Every function built on `_groups` (intervals, funnels, `split_by`, retention) inherits one stated rule instead of the builtin's sort order. Power Query's `Table.Group` with `GroupKind.Global` is the closest named equivalent.
- **No `reduce` that appends rows to their group**: appending inside a `reduce` copies the growing array, so the cost grows with the square of a group's size. The same rule later shaped `pivot`, `retention` and `nested_from_nodes` (0.9.0, spec 55).
- **0.9.1 (2026-11-18).** The comment of `group_agg` had drifted above another definition (review finding 5); it was moved back.
- **2026-11-18.** The owner's review of this page asked for the one-value-in assumption to be explicit when it is broken; that became the input check of 0.14.0 (page 00).

## The functions

In the order of the file:

| Function | Whose | What it is for |
|---|---|---|
| `_groups` | Internal helper, not for callers | Rows into groups: an array of groups, each an array of rows |
| `group_agg` | Public function | Group a table by a key and compute something per group: one output row per group, holding the key and the results |

---

## _groups

**Internal helper, not for callers** · `_groups(f)`

Rows into groups: an array of groups, each an array of rows. Groups come in the order their keys first appear; rows inside a group keep input order.

### _groups: the example

Four rows; `b` appears twice, and one row has a null key.

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}] | _groups(.g)
```

```json
[
  [{"g": "b", "x": 1}, {"g": "b", "x": 4}],
  [{"g": "a", "x": 2}],
  [{"g": null, "x": 3}]
]
```

The result is one value: an array holding three groups. The `b` group is first because `b` appeared first.

### _groups: what happens inside, on the example

At every step the result is one value, an array, and that whole array is what the next step receives.

Step 1, `to_entries`: each row with its position as `key`.

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}] | to_entries
```

```json
[
  {"key": 0, "value": {"g": "b", "x": 1}},
  {"key": 1, "value": {"g": "a", "x": 2}},
  {"key": 2, "value": {"g": null, "x": 3}},
  {"key": 3, "value": {"g": "b", "x": 4}}
]
```

Step 2, `group_by(.value | .g)`: three groups, sorted by the group key, so null comes first, then "a", then "b". Inside "b" the rows keep their input order (positions 0 and 3). `group_by` gives one array holding the groups; it does not give three separate values.

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}] | to_entries | group_by(.value | .g)
```

```json
[
  [{"key": 2, "value": {"g": null, "x": 3}}],
  [{"key": 1, "value": {"g": "a", "x": 2}}],
  [{"key": 0, "value": {"g": "b", "x": 1}}, {"key": 3, "value": {"g": "b", "x": 4}}]
]
```

Step 3, `sort_by(.[0].key)`: the groups ordered by the position of their first row: 0 ("b"), 1 ("a"), 2 (null). That is the order in which the keys first appeared.

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}] | to_entries | group_by(.value | .g) | sort_by(.[0].key)
```

```json
[
  [{"key": 0, "value": {"g": "b", "x": 1}}, {"key": 3, "value": {"g": "b", "x": 4}}],
  [{"key": 1, "value": {"g": "a", "x": 2}}],
  [{"key": 2, "value": {"g": null, "x": 3}}]
]
```

Step 4, `map(map(.value))`: the positions dropped, the rows left. This is the result at the top.

### _groups: why not the builtin alone

`group_by(.g)` on the same rows gives the same three groups, with the same rows in each, in a different order:

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}] | group_by(.g)
```

```json
[
  [{"g": null, "x": 3}],
  [{"g": "a", "x": 2}],
  [{"g": "b", "x": 1}, {"g": "b", "x": 4}]
]
```

The builtin works by sorting on the key, so its groups come out in jq's sort order: null first, then "a", then "b". The input had "b" first. `_groups` exists to put the groups back in the order their keys first appeared, which is the two extra steps around the builtin.

The library wants first-appearance order for three reasons. A report then lists its groups in the order the data does, so input sorted by date gives output sorted by date without sorting again. A key that is an object, as in `group_agg({site, month}; ...)`, has no sort order a reader would expect. And every function built on `_groups` (intervals, funnels, `split_by`) inherits one stated rule, rule 3 in the README, instead of the builtin's.

### _groups: the argument is a filter, run on each row

`_groups(.g)` does not receive a value; it receives the piece of program `.g` and runs it on every row to get that row's key. This is the first function in the library's reading order that takes such an argument, and every grouping, join and window function does the same. What can be written there, on the four rows of the example:

| Written as | Groups | Why |
|---|---|---|
| `.g` | b (2 rows), a, null | the field's value is the key |
| `{g}` | the same three | short for `{g: .g}`: an object as key; rows with the same g still fall together |
| `.x > 2` | false (2 rows), true (2 rows) | any expression on the row will do |
| `g` | error: `g/0 is not defined` | a bare word is a call to a function of that name; a field is always `.g` |
| `"g"` | one group of all four rows | a string is a constant, the same for every row |

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: null, x: 3}, {g: "b", x: 4}]
| (_groups(.g) == _groups({g})), (_groups(.x > 2) | map(length)), (_groups("g") | map(length))
```

```json
true
[2,2]
[4]
```

For `_groups` the first two forms give the same result. They differ only in `group_agg` below, which copies the key into its output row and needs a column name for it.

### _groups: the definition

`_groups/1`, lines 403 to 408:

```jq
# rows grouped by f: an array of groups in order of first appearance, each group in input order.
# Built on the builtin group_by (a stable sort), then put back in first-appearance order by each
# group's first input position. Appending rows to groups inside a reduce is avoided everywhere in
# this file: it grows with the square of a group's size (measured: 40 times the time for 10 times
# the rows), and an object's key order differs between engines (gojq sorts keys).
def _groups(f): to_entries | group_by(.value | f) | sort_by(.[0].key) | map(map(.value));
```

Built into jq: `group_by`, `map`, `sort_by`, `to_entries`.

The comment says why this is not written as a `reduce` that appends each row to its group: appending inside a `reduce` copies the growing array each time, so the cost grows with the square of the group's size, and an object keyed by group would come out in a different key order on gojq.

---

## group_agg

**Public function** · `group_agg(keyf; aggf)`

Group a table by a key and compute something per group: one output row per group, holding the key and the results. It is SQL's `SELECT site, count(*), avg(x) ... GROUP BY site`.

### group_agg: the example

Five rows. Site N has three, one of them with no x; one row has no site.

| site | x |
|---|---|
| N | 1 |
| S | 5 |
| null | 7 |
| N | null |
| N | 3 |

The call: per site, how many rows, how many with an x, and the mean x.

```jq
[{site: "N", x: 1}, {site: "S", x: 5}, {site: null, x: 7}, {site: "N", x: null}, {site: "N", x: 3}]
| group_agg({site}; map(.x) | {rows: length, n: count_nonnull, mean: mean})
```

```json
[
  {"site": "N", "rows": 3, "n": 2, "mean": 2},
  {"site": "S", "rows": 1, "n": 1, "mean": 5},
  {"site": null, "rows": 1, "n": 1, "mean": 7}
]
```

One row per site, in the order the sites first appear. Check N by hand: three rows, two of them with an x (1 and 3), mean 2.

### group_agg: reading the call

`group_agg({site}; map(.x) | {rows: length, n: count_nonnull, mean: mean})` has two arguments, separated by the `;`.

- **`;` separates arguments.** jq uses a semicolon where most languages use a comma, because in jq a comma already means "emit both values".
- **`{site}` is short for `{site: .site}`**: an object with one field, taken from the current row. On the first row it gives `{"site":"N"}`. It is ordinary jq, not something the library adds.
- **Both arguments are filters, not values.** Each is a piece of program that `group_agg` runs later, on an input it chooses:

| Argument | In the example | Runs on | Returns |
|---|---|---|---|
| first: the key | `{site}` | one row | that row's group key |
| second: the aggregate | `map(.x)`, then `{rows: length, n: count_nonnull, mean: mean}` | one group: an array of rows | an object of result columns |

So inside the second argument the one input value is a group, not the table and not a row. `map(.x)` takes the group's x values, and `length`, `count_nonnull` and `mean` each run on that list.

### group_agg: what happens inside, on the example

Step 1, `_groups({site})`: one array of three groups. The null site is a group like any other.

```jq
[{site: "N", x: 1}, {site: "S", x: 5}, {site: null, x: 7}, {site: "N", x: null}, {site: "N", x: 3}]
| _groups({site})
```

```json
[
  [{"site": "N", "x": 1}, {"site": "N", "x": null}, {"site": "N", "x": 3}],
  [{"site": "S", "x": 5}],
  [{"site": null, "x": 7}]
]
```

Step 2: for each group, two objects are made and merged. For the first group, the key run on the group's first row, then the aggregate run on the group's three rows, then the two merged into the output row:

```jq
[{site: "N", x: 1}, {site: "N", x: null}, {site: "N", x: 3}]
| (.[0] | {site}), (map(.x) | {rows: length, n: count_nonnull, mean: mean}), ((.[0] | {site}) + (map(.x) | {rows: length, n: count_nonnull, mean: mean}))
```

```json
{"site":"N"}
{"rows":3,"n":2,"mean":2}
{"site":"N","rows":3,"n":2,"mean":2}
```

The same for S and for the null site gives the result at the top.

### group_agg: other ways to write the key

The key is a filter run on each row, as in `_groups` above; what is new here is that the key is copied into the output row, so its form decides the column's name. `group_agg` runs the key on the group's first row and starts the output row from what comes back. `{site}` gives the object `{"site":"N"}`, which is used as it is, so the column is `site`. `.site` gives the string `"N"`, which is not an object, so it is wrapped as `{"key":"N"}` and the column is `key`.

On three rows, two of site N and one of site S, with `{rows: length}` as the aggregate: the object form, the bare field, the object form with another name, and a constant by mistake.

```jq
[{site: "N", x: 1}, {site: "S", x: 5}, {site: "N", x: 3}]
| group_agg({site}; {rows: length}),
  group_agg(.site; {rows: length}),
  group_agg({place: .site}; {rows: length}),
  group_agg("site"; {rows: length})
```

```json
[{"site":"N","rows":2},{"site":"S","rows":1}]
[{"key":"N","rows":2},{"key":"S","rows":1}]
[{"place":"N","rows":2},{"place":"S","rows":1}]
[{"key":"site","rows":3}]
```

The fourth is the quiet mistake: a string is the same for every row, so there is one group. A bare `site` without the dot is an error, `site/0 is not defined`, because a bare word is a function call.

**Groups by several fields** need nothing more: the key may be any value, and two rows are in the same group when their keys are equal. An object with two fields is such a value.

```jq
[{site: "N", month: "Jan", x: 1}, {site: "N", month: "Feb", x: 2}, {site: "S", month: "Jan", x: 5}, {site: "N", month: "Jan", x: 3}]
| group_agg({site, month}; {rows: length, total: (map(.x) | add)})
```

```json
[
  {"site": "N", "month": "Jan", "rows": 2, "total": 4},
  {"site": "N", "month": "Feb", "rows": 1, "total": 2},
  {"site": "S", "month": "Jan", "rows": 1, "total": 5}
]
```

Rows 1 and 4 share the key `{"site":"N","month":"Jan"}`, so they form one group. A key field can also be computed: `{site, big: (.x > 2)}` groups by site and by whether x is above 2.

### group_agg: what it adds to plain jq

Not much, and that is deliberate. The same count with the builtin and with the library:

```jq
[{site: "N", x: 1}, {site: "S", x: 5}, {site: null, x: 7}, {site: "N", x: 3}]
| (group_by(.site) | map({site: .[0].site, rows: length})),
  group_agg({site}; {rows: length})
```

```json
[{"site":null,"rows":1},{"site":"N","rows":2},{"site":"S","rows":1}]
[{"site":"N","rows":2},{"site":"S","rows":1},{"site":null,"rows":1}]
```

- **Order.** The builtin's groups come sorted by key (null, "N", "S"). `group_agg`'s come in the order the keys first appear ("N", "S", null), because it is built on `_groups`.
- **The key is written once.** In plain jq the key is named twice: once to group, and once to copy it into the output row from the group's first row (`.[0].site`). `group_agg` does that copy itself.

### group_agg: the definition

`group_agg/2`, lines 410 to 415:

```jq
# group rows by keyf and aggregate each group with aggf (applied to the group's array of rows).
# Output: one row per group, in order of first appearance (group_by sorts by key instead).
# A key that is an object is merged into the output row; any other key goes in field "key".
# aggf must return an object. Null keys form one group, as in SQL GROUP BY.
def group_agg(keyf; aggf): _table("group_agg"; "the input") |
  _groups(keyf) | map((.[0] | keyf | if type == "object" then . else {key: .} end) + aggf);
```

Built into jq: `map`, `type`. From this library: `_groups`, `_table`.

With the example in mind, clause by clause. `keyf` is the first argument (`{site}`), `aggf` the second.

- `_groups(keyf)` makes the groups, in order of first appearance: the array of three groups shown above.
- `map(...)` turns each group into one output row. Inside it, `.` is one group.
- `.[0] | keyf` runs the key on the group's first row: `{"site":"N"}`. Every row of a group has the same key, so the first will do.
- `if type == "object" then . else {key: .} end`: a key that is an object is used as it is; any other key has no name, so it goes in a field called `key`.
- `+ aggf` runs the aggregate on the group and merges its object into the key's. A result field with the same name as a key field would overwrite it.
