### What it is for

Four definitions. Two are each other's opposite: `unpivot` turns columns into rows, and `pivot` turns rows into columns. The other two change only the names of the columns: `rename_fields` renames the ones listed, and `prefix_fields` puts a prefix on all of them.

A table with one column per measurement (`cpu`, `ram`) is called wide. The same data with one row per measurement, and the measurement's name in a column of its own, is called long. Grouping and joining work on long tables; reports are usually wide. A round trip, long and back to wide:

```jq run
[{id: 1, a: 10, b: null}, {id: 2, a: 11, b: 21}]
| unpivot(["id"]; "col"; "val") as $long
| $long, ($long | pivot(["a", "b"]; {id}; .col; .val; add))
```

The renames answer three needs: after a join, `site_right` says which side a value came from, and a reader wants to know what it is; before two tables are stacked, one may say `host` where the other says `hostname`; before a report, the columns get the names its reader expects.

### The rules it keeps

- **`unpivot` keeps nulls**: a field whose value is null still gets its row. Within each input row the unpivoted fields come in name order, so every engine gives the same row order (gojq would otherwise give fields sorted and jq written order). Output rows follow the input rows.
- **`pivot` takes its column list from the caller.** The output has exactly those columns, in that order, on every row, whatever the data holds: a column with no values is null (and `agg` is not called), and a value of `colf` not in the list is dropped. Rows come in the order their row keys first appear (it is built on `group_agg`). Several values in one cell are combined by `agg` (`max`, `add`, `length`, `first`), which receives them in input order.
- **`rename_fields` changes names, never values or places.** A field keeps its place in the row (on the engines that keep field order). A row without the field is left as it is; no null field is added. All names change at once, so `{a: "b", b: "a"}` swaps two fields.
- **Refuses:** an input that is not a table (page 00); in `rename_fields`, a new name that is already another field of the row, and an argument that is not an object of strings; in `prefix_fields`, a prefix that is not a string. A prefix cannot create a clash, so none is checked.

### Beside core jq, SQL and pandas

Core jq writes a pivot as `group_by(.host) | map({host: .[0].host} + (map({(.metric): .v}) | add))`. On the five measurements of the `pivot` note it runs on jq 1.7.1, gojq and jaq, and shows three differences from `pivot`: the last value of a cell wins with no rule stated (two `cpu` values for web01, the second kept); the columns depend on the data (db01 gets `disk` and no `cpu` field at all, web01 no `disk`); and the hosts come sorted (db01 before web01) rather than in order of appearance. An unpivot is `.[] | to_entries[]` with the kept fields put back, which has no order rule across engines. A rename is `map(.new = .old | del(.old))`, which adds a null `new` to a row without `old` and, on jq and jaq, moves the field to the end of the row (the `rename_fields` note runs it).

SQL: DuckDB's `FROM t UNPIVOT INCLUDE NULLS (value FOR metric IN (cpu, ram))` (the form the test suite compares `unpivot` with) and `PIVOT t ON metric IN ('cpu', 'ram') USING max(v) GROUP BY host`, and `AS` for renames. The `IN` list is the same idea as `pivot`'s column list; Power Query's "Pivot Column" also asks for its values.

pandas, checked with pandas 3.1.1: `df.melt(id_vars=["host"])` keeps nulls but orders the long rows column by column (both hosts' `cpu`, then both hosts' `ram`), where `unpivot` goes row by row. `pivot_table(index="host", columns="metric", values="v", aggfunc="max")` takes its columns from the data (`disk` appears), and plain `pivot` refuses a cell with two values (`ValueError: Index contains duplicate entries, cannot reshape`). `rename(columns={...})` is `rename_fields`; `add_prefix` is `prefix_fields`.

What the family adds: a pivot whose output shape never depends on the data, and renames that leave ragged rows ragged.

### Decisions

- **The column list of `pivot` is required**, from 0.1.0, as Power Query's `pivotValues` is: jq cannot know the columns before reading all the data, and a fixed list gives every row the same columns in the same order.
- **0.9.0 (2026-11-18, spec 55).** `pivot` groups a row group's values by column name once instead of appending each value to its column's array (review finding 8); its cost now follows its rows, whatever the size of one cell. No answer changed.
- **2026-11-19, spec 61, version 0.13.0.** `rename_fields` and `prefix_fields` added on the owner's word ("ok add both now"). They followed the join rule of 0.12.0, which produces `site_right`. A list of fields for `prefix_fields` to leave alone, a suffix function and renaming by a function were left out; selecting and dropping columns are short in plain jq (`map({host, site})`, `map(del(.site))`).

## unpivot/3
<!-- code: aa8d1d8d -->

Wide to long: every column that is not kept becomes a row of its own. It is Power Query's "Unpivot Other Columns", SQL's `UNPIVOT`, and pandas' `melt`.

### The example

Two hosts with two measurements each. The second row has its fields in another order, and one null.

| host | cpu | ram |
|---|---|---|
| web01 | 0.5 | 16 |
| db01 | null | 64 |

```jq run
[{host: "web01", cpu: 0.5, ram: 16}, {host: "db01", ram: 64, cpu: null}]
| unpivot(["host"]; "metric"; "value")
```

Two rows in, four out: one per host and measurement. `host` is repeated on each. The null `cpu` of `db01` still gets its row. Within each host the measurements come in name order, `cpu` before `ram`, whatever order the fields were written in.

### Reading the call

All three arguments are values (each has a `$` in the definition).

| Argument | In the example | Meaning |
|---|---|---|
| `$keep` | `["host"]` | the columns that stay as they are, on every output row |
| `$name` | `"metric"` | the name of the new column that holds the old column's name |
| `$value` | `"value"` | the name of the new column that holds its value |

### What happens inside, on the example

The steps run once per input row. For the first row, `{host: "web01", cpu: 0.5, ram: 16}`:

Both steps rest on three jq built-ins that turn an object into a list and back, so they come first.

`to_entries` gives the object as a list, one `{key, value}` pair per field. A list can be filtered and sorted, which an object cannot:

```jq run
{cpu: 0.5, host: "web01", ram: 16} | to_entries
```

The fields are written in name order in this one block because the engines differ here: jq and jaq list the pairs in the order the fields were written, and gojq always lists them by name. On the row as written, `{host: ..., cpu: ..., ram: ...}`, jq gives `host`, `cpu`, `ram` and gojq gives `cpu`, `host`, `ram`. Step 2 sorts for that reason.

`from_entries` is the way back: a list of `{key, value}` pairs becomes an object.

```jq run
[{key: "host", value: "web01"}, {key: "ram", value: 16}] | from_entries
```

`with_entries(f)` is short for `to_entries | map(f) | from_entries`: take the object apart, run `f` on each pair, put it together again. A pair that `f` drops (with `select`) is a field that disappears.

Step 1, `with_entries(select(.key as $k | $keep | any(. == $k)))`: the row cut down to its kept fields. Written out, it is three parts: `to_entries` (three pairs, as above), then `map(select(...))`, which keeps a pair when its key is in `$keep`, then `from_entries`. The first two parts leave one pair:

```jq run
{host: "web01", cpu: 0.5, ram: 16} | to_entries | map(select(.key as $k | ["host"] | any(. == $k)))
```

`from_entries` turns that one pair into the object `{host: "web01"}`. And the whole of step 1 as the definition writes it. This is `$base`:

```jq run
{host: "web01", cpu: 0.5, ram: 16} | with_entries(select(.key as $k | ["host"] | any(. == $k)))
```

Step 2 takes the same row apart again and this time keeps the other fields, as pairs, not as an object. `to_entries | sort_by(.key)` is the pairs in name order, still one list:

```jq run
{host: "web01", cpu: 0.5, ram: 16} | to_entries | sort_by(.key)
```

`[]` then emits the pairs one at a time, and the `select` drops the kept fields (`host`). Two values come out, one per remaining field:

```jq run
{host: "web01", cpu: 0.5, ram: 16}
| to_entries | sort_by(.key)[] | select(.key as $k | ["host"] | any(. == $k) | not)
```

Step 3, `$base + {($name): .key, ($value): .value}`: each pair becomes an output row. Again two values:

```jq run
{host: "web01"} as $base
| ({key: "cpu", value: 0.5}, {key: "ram", value: 16}) | $base + {("metric"): .key, ("value"): .value}
```

The outer `[...]` collects the rows of all input rows into one array.

### The definition

<!-- definition -->

- `[.[] as $r | ...]`: one pass per input row `$r`.
- The `$base` line: step 1. `any(. == $k)` asks whether the field's name is in `$keep`.
- `$r | to_entries | sort_by(.key)[]`: step 2. jq and jaq keep fields in the order they were written and gojq sorts them, so sorting here is what makes every engine give the same row order.
- `select(... | not)`: the kept fields are not unpivoted.
- `$base + {($name): .key, ($value): .value}`: step 3. The parentheses make the field names come from the variables. No `select` on the value follows, so a null value keeps its row.

## pivot/5
<!-- code: d965cb5b -->

Long to wide: one output row per row key, and one column per name in a list the caller gives. It is a spreadsheet's pivot table, SQL's `PIVOT`, and Power Query's "Pivot Column".

### The example

Five measurements in long form. `web01` has two `cpu` values. `db01` has no `cpu` and has a `disk` value.

| host | metric | v |
|---|---|---|
| web01 | cpu | 0.5 |
| web01 | cpu | 0.7 |
| web01 | ram | 16 |
| db01 | ram | 64 |
| db01 | disk | 1 |

The call: one row per host, columns `cpu` and `ram`, each holding the greatest value.

```jq run
[{host: "web01", metric: "cpu", v: 0.5}, {host: "web01", metric: "cpu", v: 0.7}, {host: "web01", metric: "ram", v: 16},
 {host: "db01", metric: "ram", v: 64}, {host: "db01", metric: "disk", v: 1}]
| pivot(["cpu", "ram"]; {host}; .metric; .v; max)
```

Two rows. For `web01`, `cpu` is 0.7, the greater of its two values. `db01` has no `cpu` rows, so its `cpu` is null. Its `disk` row is dropped, because `disk` is not in the list.

### Reading the call

`pivot(["cpu", "ram"]; {host}; .metric; .v; max)` has five arguments, separated by `;`.

| Argument | In the example | Runs on | Meaning |
|---|---|---|---|
| `$cols` | `["cpu", "ram"]` | nothing: it is a value | the output columns, in this order |
| `rowkey` | `{host}` | one row | the object that identifies the output row |
| `colf` | `.metric` | one row | which column the row's value goes to |
| `valf` | `.v` | one row | the value |
| `agg` | `max` | the array of one cell's values | the one value shown in the cell |

`{host}` is short for `{host: .host}`. The caller lists the columns because jq cannot know them before it has read all the data, and a fixed list gives every row the same columns in the same order.

### What happens inside, on the example

Step 1, `group_agg(rowkey; ...)`: the rows are grouped by `{host}`, as on the grouping page. Steps 2 and 3 run inside each group. The `web01` group is the first three rows.

Step 2, `group_by(colf | tostring) | map({key: ..., value: map(valf)}) | from_entries`: the group's values gathered per column name. This is `$cells`.

```jq run
[{host: "web01", metric: "cpu", v: 0.5}, {host: "web01", metric: "cpu", v: 0.7}, {host: "web01", metric: "ram", v: 16}]
| group_by(.metric | tostring) | map({key: (.[0] | .metric | tostring), value: map(.v)}) | from_entries
```

Step 3, `reduce $cols[] as $c ({}; .[$c] = ...)`: the output columns are built one at a time, in the order of `$cols`. Each is `agg` on that column's list. The run uses `foreach`, which does the same as `reduce` and also prints the object after each column:

```jq run
{cpu: [0.5, 0.7], ram: [16]} as $cells
| foreach ("cpu", "ram") as $c ({}; .[$c] = ($cells[$c] | if . == null then null else max end))
```

Two values: the object after `cpu`, then after `ram`. `group_agg` puts the group's key `{host: "web01"}` in front of the last one.

For `db01`, `$cells` has `ram` and `disk`. `$cells["cpu"]` is null, so the `cpu` column is null and `max` is not called. `disk` is never asked for.

### The definition

<!-- definition -->

- `group_agg(rowkey; ...)`: step 1. The row key should be an object, such as `{host}`, so that its fields become the first columns.
- The `$cells` expression: step 2. `tostring` is applied to the column value because the names in `$cols` are strings. Inside a group, `group_by` keeps input order, so the values reach `agg` in input order.
- `reduce $cols[] as $c ({}; .[$c] = ($cells[$c] | if . == null then null else agg end))`: step 3. A column with no rows gives null without calling `agg`.

## rename_fields/1
<!-- code: 3e86fb3b -->

New names for the fields listed, in every row of a table. It is SQL's `AS`, pandas' and Polars' `rename`, Power Query's "Rename Columns" and Splunk's `rename`.

It is needed in three places. After a join, `site_right` says which side a value came from, and a reader wants to know what it is. Before two tables are stacked, one may say `host` where the other says `hostname`. Before a report, the columns get the names its reader expects.

### The example

The result of a join of hosts with an inventory, both of which had a `site`. The second host matched nothing, so it has no `site_right`. The third row is empty.

| host | site | site_right |
|---|---|---|
| db01 | N | S |
| web01 | N | |
| | | |

```jq run
[{host: "db01", site: "N", site_right: "S"}, {host: "web01", site: "N"}, {}]
| rename_fields({site_right: "site_cmdb"})
```

In the first row `site_right` is now `site_cmdb`, with the same value, in the same place. The other two rows have no `site_right` and are unchanged: no `site_cmdb` is added to them.

### Reading the call

The one argument, `{site_right: "site_cmdb"}`, is a value: an object with the old name as key and the new name as value. Several fields are renamed in one call, `{site_right: "site_cmdb", host: "hostname"}`. An old name that no row has is ignored.

### Why not plain jq

Plain jq has no rename. The usual way is to copy the field and delete the old one:

```jq run
[{host: "db01", site: "N", site_right: "S"}, {host: "web01", site: "N"}, {}]
| map(.site_cmdb = .site_right | del(.site_right))
```

The first row is the same as before. The other two rows now have a `site_cmdb` that is null: jq reads a missing field as null and writes it back as a real one. On jq and jaq the copied field also moves to the end of its row, where `rename_fields` leaves it in place (gojq prints every object's fields sorted by name, so there the place cannot be seen).

### All names change at once

Each field is looked up once, under its old name. So two fields can swap names in one call, which two copy-and-delete steps cannot do without a third name:

```jq run
[{first: "a", second: "b"}] | rename_fields({first: "second", second: "first"}) | map([.first, .second])
```

`first` now holds "b" and `second` holds "a".

### What happens inside, on the example

Each row is handled alone. For the first row:

Step 1, `to_entries`: the row as a list of `{key, value}` entries, in the row's order.

Step 2, `map(.key = ($names[.key] // .key))`: each entry's key is looked up in `$names`. `$names["site_right"]` is `"site_cmdb"`, so that key is replaced. `$names["host"]` is null, and `// .key` puts the old key back. This list is `$e`.

```jq run
{site_right: "site_cmdb"} as $names
| {host: "db01", site: "N", site_right: "S"} | to_entries | map(.key = ($names[.key] // .key))
```

Step 3, `$e | from_entries`: the entries back into an object, `$o`. That is the output row.

### What is refused

A new name that is already another field of the row. `from_entries` would keep one of the two values and drop the other without a word, so the two lengths are compared: three entries went in, and an object of two fields came out.

```jq run
try ([{host: "db01", site: "N", site_right: "S"}] | rename_fields({site_right: "site"})) catch .
```

The fix is to rename both, or to drop one first with `map(del(.site))`. An argument that is not an object of strings is refused too, with a message showing the form expected:

```jq run
try ([{host: "db01"}] | rename_fields({host: 1})) catch .
```

### The definition

<!-- definition -->

- The first `if` checks the argument: an object, all of whose values are strings.
- `map(...)`: one row at a time.
- `(to_entries | map(.key = ($names[.key] // .key))) as $e`: steps 1 and 2.
- `($e | from_entries) as $o`: step 3.
- `if ($o | length) != ($e | length)`: the check of "What is refused". The message names the first name that occurs twice in `$e`.

## prefix_fields/1
<!-- code: 52cbd052 -->

A prefix in front of every field name of a table. Put on one table before a join, it makes every field of the result show which table it came from, which is how Power Query names the columns of a merged table.

### The example

A registry of hosts, and an empty row.

```jq run
[{host: "db01", owner: "bo", team: "dba"}, {}] | prefix_fields("reg_")
```

Every field has `reg_` in front. The values are untouched, and the empty row stays empty.

### Before a join

Two tables that both have `host` and `owner`. Joined as they are, the result has `owner` and `owner_right` (the joins page says why). With the registry prefixed first, no name is shared, and each field says where it came from. The right key is then `.reg_host`:

```jq run
[{host: "db01", owner: "ann"}, {host: "web01", owner: "cy"}]
| join_left([{host: "db01", owner: "bo", team: "dba"}] | prefix_fields("reg_"); .host; .reg_host)
```

`db01` has its own owner and the registry's. Both key fields are kept, `host` and `reg_host`, because they now have different names. `web01` matched nothing and has only its own fields.

To prefix all fields but one, rename that one back: `prefix_fields("reg_") | rename_fields({reg_host: "host"})`.

### What is refused

A prefix that is not a string:

```jq run
try ([{host: "db01"}] | prefix_fields(null)) catch .
```

Two fields cannot end up with the same name, because two different names stay different with the same text in front. So there is no clash to check, unlike `rename_fields`.

### The definition

<!-- definition -->

- The `if` checks that the prefix is a string.
- `map(with_entries(.key = $prefix + .key))`: for each row, `with_entries` turns the row into `{key, value}` entries, puts the prefix in front of each key, and builds the row again. On strings, `+` joins.
