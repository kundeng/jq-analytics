---
audience: readers of the library's code, and contributors
status: published
written_from:
  - src/jq_analytics/analytics.jq@c1232e3
  - docs/reader-docs/families/notes/windows.md@0099bec
generated_by: tools/readout.py
---

# Windows

Generated from `src/jq_analytics/analytics.jq` and `docs/reader-docs/families/notes/windows.md`. Do not edit.

## Design

### What it is for

Eleven definitions. `window` does what SQL's `OVER (PARTITION BY ... ORDER BY ...)` does: it adds a column whose value for each row depends on the other rows of its group in a chosen order. That answers "the running total per site by day", "the previous reading of the same sensor", "the rank of each host within its site", "the mean of the last three days". The other six are window functions: each takes one sorted partition and computes one value per row of it. They are passed to `window` as its last argument.

```jq
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "sum"; running_sum(.x)) | map([.day, .site, .sum])
```

```json
[
  [2, "N", 8],
  [1, "N", 3],
  [1, "S", 9],
  [3, "N", 8]
]
```

The rows come back in the order they came in, each with its new column. Site N in day order is 3, 5, null, so its running sums are 3, 8, 8.

```mermaid
flowchart TD
  R[rows] --> P[window: split by part, sort each partition by ord]
  P --> W[window function: array of rows in, array of values out]
  W --> B[values written back to the rows, in input order]
```

A partition is the set of rows that share a value, such as all rows of one site. A window function sees one partition at a time, as an array of rows already in order. Any function that takes such an array and returns an array of the same length can be passed as the window function, not only the six here.

### The rules it keeps

- **Rows come back in input order**, with one new column; nothing is dropped or added. Several columns are a chain of `window` calls.
- **Ties in the order keep input order**, because the sort is stable. A null `part` is a partition of its own.
- **Frames are rows, each row on its own.** `running_sum` and `moving_mean` count the rows up to and including the current one. Two rows that tie on the order get different running sums; SQL's default frame (`RANGE`) would give both the same.
- **Nulls:** `running_sum` skips them and is null until the first value, then repeats the last sum over a missing value. `moving_mean` skips them inside its window and is null only when the window has no values. `lag` and `lead` give null where there is no row that many places away.
- **`rank_by` is SQL's `RANK`**: equal values share a rank and the next rank skips. The partition must be ordered by the value being ranked, which the caller does by passing the same expression as `ord`.
- **Refuses:** an input that is not a table (page 00). The window functions themselves are not checked, because `window` always hands them an array.

### Beside core jq, SQL and pandas

Core jq has no window. The nearest idiom groups, sorts, and walks each group with `foreach`:

```jq
group_by(.site) | map(sort_by(.day) | [foreach .[] as $r (0; . + ($r.x // 0); $r + {sum: .})]) | add
```

On the four rows above it gives the right sums on jq 1.7.1, gojq and jaq, but the rows come out grouped by site and sorted by day (N 1, N 2, N 3, S 1), not in the order they came in, and every window function is a new piece of `foreach`. `window` puts the rows back where they were, so a chain of windows, or a join after one, sees the table it started with.

SQL: `SUM(x) OVER (PARTITION BY site ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` gives the same sums as `running_sum`; the test suite compares each window function with DuckDB's. Without the `ROWS` clause the frame is `RANGE`, and DuckDB gives two rows tied on `day` the same sum (3 and 3 for values 1 and 2, where `running_sum` gives 1 and 3). `ROW_NUMBER()`, `RANK()`, `LAG`, `LEAD` and `AVG(x) OVER (... ROWS BETWEEN n-1 PRECEDING AND CURRENT ROW)` are the others.

pandas: `df.sort_values("day").groupby("site")["x"].cumsum()` aligns the result back to the original rows by index, as `window` does. It differs on nulls and null partitions, checked with pandas 3.1.1: the day-3 row with no x gets `NaN` where `running_sum` gives 8, and the rows whose `site` is null get `NaN` unless `groupby(..., dropna=False)` is passed. `rank(method="min")`, `shift(k)` and `rolling(n, min_periods=1).mean()` are the other window functions.

What the family adds: SQL's window functions in jq with input order kept, null partitions kept, and one frame rule stated.

### Decisions

- **Rows frames**, from 0.1.0: each row's running value is its own, and the README states the difference from SQL's default frame.
- **0.9.0 (2026-11-18, spec 55).** `rank_by` was rewritten to group once instead of counting earlier rows for each row (review finding 7); its cost now follows the sort, not the square of the partition. No answer changed.
- **0.10.0 (2026-11-18, spec 57).** `over` was renamed `window`, because the old name did not say what it does.

## The functions

In the order of the file:

| Function | Whose | What it is for |
|---|---|---|
| `window` | Public function | Adds one column to a table, computed per partition in a chosen order, and returns the rows in the order they came in |
| `row_number` | Public function | 1, 2, 3 and so on for the rows of a partition, in its order |
| `rank_by` | Public function | SQL's `RANK()`: rows with the same value share a rank, and the next rank skips |
| `lag`, `lead` | Public functions | The value from the row `$k` places before the current one (`lag`) or after it (`lead`) |
| `running_sum` | Public function | The sum of a value from the start of the partition up to each row |
| `moving_mean` | Public function | The mean of a value over the current row and the `$n - 1` rows before it |
| `rolling`, `fill_down`, `fill_up` | Public functions | Two things the row-count windows above cannot say |

---

## window

**Public function** · `window(part; ord; $col; wf)`

Adds one column to a table, computed per partition in a chosen order, and returns the rows in the order they came in. It is SQL's `SELECT *, f(...) OVER (PARTITION BY part ORDER BY ord) AS col`.

### window: the example

Four rows: request counts `x` per site and day, not in day order. One count is missing.

| day | site | x |
|---|---|---|
| 2 | N | 5 |
| 1 | N | 3 |
| 1 | S | 9 |
| 3 | N | null |

The call: per site, in day order, the running sum of x, in a new column `sum`.

```jq
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "sum"; running_sum(.x))
```

```json
[
  {"day": 2, "site": "N", "x": 5, "sum": 8},
  {"day": 1, "site": "N", "x": 3, "sum": 3},
  {"day": 1, "site": "S", "x": 9, "sum": 9},
  {"day": 3, "site": "N", "x": null, "sum": 8}
]
```

The same four rows in the same order, each with `sum`. Check site N by hand: in day order its x values are 3, 5 and null, so the running sums are 3, 8 and 8. The first row is day 2, so it gets 8. The second row is day 1 and gets 3.

### window: reading the call

`window(.site; .day; "sum"; running_sum(.x))` has four arguments, separated by `;`.

| Argument | In the example | Runs on | Meaning |
|---|---|---|---|
| `part` | `.site` | one row | the partition the row belongs to |
| `ord` | `.day` | one row | the value the partition is sorted by |
| `$col` | `"sum"` | nothing: it is a value | the name of the new column |
| `wf` | `running_sum(.x)` | one sorted partition: an array of rows | an array with one value per row |

`part`, `ord` and `wf` are filters: pieces of program that `window` runs later, on an input it chooses. `$col` has a `$` in the definition and is a plain value. Inside `wf` the input is a partition, so `.x` inside `running_sum(.x)` is run by `running_sum` on each row of that partition.

### window: what happens inside, on the example

Step 1, `to_entries | map({i: .key, r: .value})`: every row `r` with its input position `i`.

```jq
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| to_entries | map({i: .key, r: .value})
```

```json
[
  {"i": 0, "r": {"day": 2, "site": "N", "x": 5}},
  {"i": 1, "r": {"day": 1, "site": "N", "x": 3}},
  {"i": 2, "r": {"day": 1, "site": "S", "x": 9}},
  {"i": 3, "r": {"day": 3, "site": "N", "x": null}}
]
```

Step 2, `group_by(.r | .site)`: the partitions. N has positions 0, 1 and 3, and S has position 2. In the code a `[]` follows, which hands the partitions on one at a time, so steps 3 to 5 run once per partition.

```jq
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| to_entries | map({i: .key, r: .value}) | group_by(.r | .site)
```

```json
[
  [{"i": 0, "r": {"day": 2, "site": "N", "x": 5}}, {"i": 1, "r": {"day": 1, "site": "N", "x": 3}}, {"i": 3, "r": {"day": 3, "site": "N", "x": null}}],
  [{"i": 2, "r": {"day": 1, "site": "S", "x": 9}}]
]
```

Step 3, on the N partition, `sort_by(.r | .day)`: the partition in day order. The positions are now 1, 0, 3.

```jq
[{i: 0, r: {day: 2, site: "N", x: 5}}, {i: 1, r: {day: 1, site: "N", x: 3}}, {i: 3, r: {day: 3, site: "N", x: null}}]
| sort_by(.r | .day)
```

```json
[
  {"i": 1, "r": {"day": 1, "site": "N", "x": 3}},
  {"i": 0, "r": {"day": 2, "site": "N", "x": 5}},
  {"i": 3, "r": {"day": 3, "site": "N", "x": null}}
]
```

Step 4, `(map(.r) | wf) as $v`: the positions are set aside and the window function runs on the rows alone. It returns one value per row.

```jq
[{day: 1, site: "N", x: 3}, {day: 2, site: "N", x: 5}, {day: 3, site: "N", x: null}] | running_sum(.x)
```

```json
[3,8,8]
```

Step 5, `to_entries[] | {i: .value.i, v: $v[.key]}`: each value is paired with the input position of its row. This emits three values for N, one per row:

```jq
[3, 8, 8] as $v
| [{i: 1, r: {day: 1, site: "N", x: 3}}, {i: 0, r: {day: 2, site: "N", x: 5}}, {i: 3, r: {day: 3, site: "N", x: null}}]
| to_entries[] | {i: .value.i, v: $v[.key]}
```

```json
{"i":1,"v":3}
{"i":0,"v":8}
{"i":3,"v":8}
```

The S partition gives one more, `{i: 2, v: 9}`. The outer `[...]` collects all four into one array.

Step 6, `sort_by(.i) | map(.v) as $vals`: the values in input order.

```jq
[{i: 1, v: 3}, {i: 0, v: 8}, {i: 3, v: 8}, {i: 2, v: 9}] | sort_by(.i) | map(.v)
```

```json
[8,3,9,8]
```

Step 7, the last line: each original row gets the value at its own position, under the name in `$col`. That is the result at the top.

### window: several columns

Each call adds one column, so several windows are written as a chain. The row number in day order, the running sum, and the previous day's x:

```jq
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "n"; row_number) | window(.site; .day; "sum"; running_sum(.x)) | window(.site; .day; "prev"; lag(.x; 1))
```

```json
[
  {"day": 2, "site": "N", "x": 5, "n": 2, "sum": 8, "prev": 3},
  {"day": 1, "site": "N", "x": 3, "n": 1, "sum": 3, "prev": null},
  {"day": 1, "site": "S", "x": 9, "n": 1, "sum": 9, "prev": null},
  {"day": 3, "site": "N", "x": null, "n": 3, "sum": 8, "prev": 5}
]
```

The first row is day 2 of site N: second in its partition, running sum 3 + 5, previous value 3.

### window: edge cases

Two rows with the same `ord` keep their input order, because the sort is stable. Rows with a null `part` form one partition. The running values are per row: two rows that tie on `ord` get different running sums, where SQL's default frame would give both the same.

```jq
[{site: null, day: 1, x: 1}, {site: null, day: 1, x: 2}] | window(.site; .day; "sum"; running_sum(.x))
```

```json
[
  {"site": null, "day": 1, "x": 1, "sum": 1},
  {"site": null, "day": 1, "x": 2, "sum": 3}
]
```

### window: the definition

`window/4`, lines 461 to 471:

```jq
# Window over partitions: split rows by part (first appearance), sort each partition by ord
# (stable: ties keep input order), call wf on the sorted partition (an array of rows), which must
# return an array of the same length, and write its i-th value into field $col of the i-th row.
# Rows come back in input order. Frames are ROWS frames (each row by itself), not SQL's default
# RANGE frame, which gives tied rows the same running value.
def window(part; ord; $col; wf): _table("window"; "the input") |
  . as $rows
  | [to_entries | map({i: .key, r: .value}) | group_by(.r | part)[]
     | sort_by(.r | ord) | (map(.r) | wf) as $v | to_entries[] | {i: .value.i, v: $v[.key]}]
  | sort_by(.i) | map(.v) as $vals
  | [$rows | to_entries[] | .value + {($col): $vals[.key]}];
```

Built into jq: `group_by`, `map`, `sort_by`, `to_entries`. From this library: `_table`.

- `. as $rows`: the input table, kept for the last line.
- `to_entries | map({i: .key, r: .value})`: step 1.
- `group_by(.r | part)[]`: step 2, one partition at a time.
- `sort_by(.r | ord)`: step 3. `sort_by` is stable, so ties keep input order.
- `(map(.r) | wf) as $v`: step 4.
- `to_entries[] | {i: .value.i, v: $v[.key]}`: step 5. `.key` is the row's place in the sorted partition and `.value.i` its place in the input.
- `sort_by(.i) | map(.v) as $vals`: step 6.
- `[$rows | to_entries[] | .value + {($col): $vals[.key]}]`: step 7. A window function that returns fewer values than the partition has rows leaves null in the rows it did not cover.

---

## row_number

**Public function** · `row_number`

1, 2, 3 and so on for the rows of a partition, in its order. It is SQL's `ROW_NUMBER()`.

### row_number: the example

A partition of three rows. Only their number matters, so the rows can be anything.

```jq
[{day: 1}, {day: 2}, {day: 3}] | row_number
```

```json
[1,2,3]
```

Inside `window` the partition is already sorted, so this numbers the rows of each site by day; the chain under `window` above shows it as column `n`.

### row_number: the definition

`row_number/0`, lines 473 to 474:

```jq
# window value functions: input is one sorted partition (array of rows)
def row_number: [range(1; length + 1)];
```

Built into jq: `length`, `range`.

`range(1; length + 1)` emits the whole numbers from 1 up to the number of rows, and the brackets collect them into an array.

---

## rank_by

**Public function** · `rank_by(f)`

SQL's `RANK()`: rows with the same value share a rank, and the next rank skips. A row's rank is one more than the number of rows before it with a different value.

### rank_by: the example

Four rows sorted by x, two of them tied at 20.

```jq
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | rank_by(.x)
```

```json
[1,2,2,4]
```

The two 20s share rank 2. The 30 is rank 4, not 3: three rows come before it.

Inside `window`, the partition has to be sorted by the same value that is ranked. That is the caller's job, done by passing it as `ord`:

```jq
[{site: "N", host: "web01", x: 20}, {site: "N", host: "db01", x: 10}, {site: "N", host: "app07", x: 20}, {site: "S", host: "web02", x: 5}]
| window(.site; .x; "rank"; rank_by(.x))
```

```json
[
  {"site": "N", "host": "web01", "x": 20, "rank": 2},
  {"site": "N", "host": "db01", "x": 10, "rank": 1},
  {"site": "N", "host": "app07", "x": 20, "rank": 2},
  {"site": "S", "host": "web02", "x": 5, "rank": 1}
]
```

### rank_by: what happens inside, on the example

Step 1, `to_entries`: each row with its position as `key`.

```jq
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | to_entries
```

```json
[
  {"key": 0, "value": {"x": 10}},
  {"key": 1, "value": {"x": 20}},
  {"key": 2, "value": {"x": 20}},
  {"key": 3, "value": {"x": 30}}
]
```

Step 2, `group_by(.value | .x)`: the rows of each value together, each still carrying its position, in input order.

```jq
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | to_entries | group_by(.value | .x)
```

```json
[
  [{"key": 0, "value": {"x": 10}}],
  [{"key": 1, "value": {"x": 20}}, {"key": 2, "value": {"x": 20}}],
  [{"key": 3, "value": {"x": 30}}]
]
```

Step 3, on each group, `to_entries[] | {i: .value.key, r: (.value.key + 1 - .key)}`. The inner `to_entries` numbers the group's members 0, 1, 2 and so on, and that number is how many earlier rows share the value. So the rank is position plus one, minus that number. On the group of 20s this emits two values:

```jq
[{key: 1, value: {x: 20}}, {key: 2, value: {x: 20}}]
| to_entries[] | {i: .value.key, r: (.value.key + 1 - .key)}
```

```json
{"i":1,"r":2}
{"i":2,"r":2}
```

Position 1 gives 1 + 1 - 0 = 2, and position 2 gives 2 + 1 - 1 = 2.

Step 4, `sort_by(.i) | map(.r)`: the ranks back in row order, which is the result at the top.

### rank_by: the definition

`rank_by/1`, lines 475 to 480:

```jq
# rank with gaps (SQL RANK) by f over the partition's order: tied f values share a rank
# (a row's rank is its position plus one, minus the earlier rows that share its value; grouping
# once gives that count for every row, where counting per row took the square of the partition)
def rank_by(f):
  [to_entries | group_by(.value | f)[] | to_entries[] | {i: .value.key, r: (.value.key + 1 - .key)}]
  | sort_by(.i) | map(.r);
```

Built into jq: `group_by`, `map`, `sort_by`, `to_entries`.

- `[to_entries | group_by(.value | f)[] | to_entries[] | {...}]`: steps 1 to 3, collected into one array of `{i, r}`.
- `sort_by(.i) | map(.r)`: step 4.
- Grouping once gives every row its count of earlier equal rows. The cost follows the sort inside `group_by`, not the square of the partition.

---

## lag, lead

**Public functions** · `lag(f; $k)`, `lead(f; $k)`

The value from the row `$k` places before the current one (`lag`) or after it (`lead`). They are SQL's `LAG(x, k)` and `LEAD(x, k)`. Where there is no such row the value is null.

### lag and the others: the example

Three rows in order.

```jq
[{x: 1}, {x: 2}, {x: 3}] | lag(.x; 1), lead(.x; 2)
```

```json
[null,1,2]
[3,null,null]
```

Two arrays, one per call. `lag(.x; 1)` gives each row the x of the row before it, and the first row has none. `lead(.x; 2)` gives each row the x two rows on, which exists only for the first row.

### lag and the others: reading the call

The first argument, `.x`, is a filter run on the row that is `$k` places away. The second, `$k`, is a value: the distance in rows.

### lag and the others: the definition

`lag/2`, line 481:

```jq
def lag(f; $k): . as $a | [range(length) as $i | if $i - $k >= 0 then ($a[$i - $k] | f) else null end];
```

Built into jq: `length`, `range`.

`lead/2`, line 482:

```jq
def lead(f; $k): . as $a | length as $n | [range($n) as $i | if $i + $k < $n then ($a[$i + $k] | f) else null end];
```

Built into jq: `length`, `range`.

- `. as $a`: the partition under a name, so rows can be read by position.
- `[range(length) as $i | ...]`: one value per position `$i`, from 0.
- `lag`: `if $i - $k >= 0 then ($a[$i - $k] | f) else null end`. The test is written out because in jq a negative position counts from the end of the array, so `$a[-1]` would be the last row and not null.
- `lead`: the same with `$i + $k < $n`.

---

## running_sum

**Public function** · `running_sum(f)`

The sum of a value from the start of the partition up to each row. It is SQL's `SUM(x) OVER (... ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`, and a spreadsheet's running total column.

### running_sum: the example

Four rows, two of them with no x.

```jq
[{x: null}, {x: 2}, {x: null}, {x: 5}] | running_sum(.x)
```

```json
[null,2,2,7]
```

One value per row. The first is null: nothing has been summed yet, and that is not the same as a sum of 0. The second is 2. The third row has no x and repeats the 2. The fourth is 2 + 5.

### running_sum: what happens inside, on the example

There is one stage. `foreach .[] as $r (null; update; .)` starts with a state of null, runs `update` once per row, and emits the state after each row, so its outputs are the running sums themselves. The update is `($r | f) as $v | if $v == null then . else (. // 0) + $v end`:

| row | `$v` | state before | state after |
|---|---|---|---|
| 1 | null | null | null: a null value leaves the state as it is |
| 2 | 2 | null | `(null // 0) + 2` = 2 |
| 3 | null | 2 | 2 |
| 4 | 5 | 2 | `(2 // 0) + 5` = 7 |

`//` gives its right-hand side when the left is null, so `(. // 0)` reads the state as 0 only at the first value.

### running_sum: the definition

`running_sum/1`, lines 483 to 484:

```jq
# running sum of f, ROWS frame from the partition start: nulls skipped; null until the first non-null
def running_sum(f): [foreach .[] as $r (null; ($r | f) as $v | if $v == null then . else (. // 0) + $v end; .)];
```

- `foreach .[] as $r (null; ...; .)`: the loop described above. The final `.` says to emit the state itself.
- `[...]` collects the emitted states into one array, one per row.

---

## moving_mean

**Public function** · `moving_mean(f; $n)`

The mean of a value over the current row and the `$n - 1` rows before it. It is SQL's `AVG(x) OVER (... ROWS BETWEEN n-1 PRECEDING AND CURRENT ROW)`. Nulls in the window are skipped.

### moving_mean: the example

Four rows, one with no x, and a window of 2 rows.

```jq
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | moving_mean(.x; 2)
```

```json
[2,3,4,8]
```

One value per row. The first row has no row before it, so its mean is of 2 alone. The second is (2 + 4) / 2 = 3. The third window holds 4 and a null, and the mean of what is left is 4. The fourth holds a null and 8.

### moving_mean: what happens inside, on the example

Step 1: for each position `$i`, the slice `$a[max($i - $n + 1, 0):($i + 1)]` is the window of rows. The four windows:

```jq
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | . as $a | [range(length) as $i | $a[([$i - 2 + 1, 0] | max):($i + 1)]]
```

```json
[
  [{"x": 2}],
  [{"x": 2}, {"x": 4}],
  [{"x": 4}, {"x": null}],
  [{"x": null}, {"x": 8}]
]
```

Step 2, `[...[] | f]`: the x of each row in each window.

```jq
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | . as $a | [range(length) as $i | [$a[([$i - 2 + 1, 0] | max):($i + 1)][] | .x]]
```

```json
[
  [2],
  [2, 4],
  [4, null],
  [null, 8]
]
```

Step 3, `mean` of each list. It is the library's own `mean` from the math page, so the nulls are skipped, and a window with no values at all gives null.

### moving_mean: the definition

`moving_mean/2`, lines 485 to 486:

```jq
# moving mean of f over the current row and the $n - 1 rows before it (fewer at the start); nulls skipped
def moving_mean(f; $n): . as $a | [range(length) as $i | [$a[([$i - $n + 1, 0] | max):($i + 1)][] | f] | mean];
```

Built into jq: `length`, `max`, `range`. From this library: `mean`.

- `[$i - $n + 1, 0] | max`: the window's first position, never below 0, which is why the first rows have shorter windows.
- `$a[first:($i + 1)]`: a slice; the end position is not included, so `$i + 1` makes the current row the last one.
- `[...[] | f] | mean`: steps 2 and 3.
- Each row slices its own window, so the cost is rows times `$n`.

---

## rolling, fill_down, fill_up

**Public functions** · `rolling(time; $span; f; agg)`, `fill_down(f)`, `fill_down(f; $max_age; time)`, `fill_up(f)`

Two things the row-count windows above cannot say. `rolling` is a window over a span of time, not a count of rows: "the mean over the last 7 days" for readings that do not arrive evenly. `fill_down` and `fill_up` carry the last (or the next) known value over a gap, as `LAST_VALUE(x IGNORE NULLS)` does in SQL. All four are window functions: `window` hands each the rows of one partition, sorted.

### rolling and the others: the example

Readings of one sensor, uneven in time, with gaps:

```jq
[{t: 0, v: 1}, {t: 5, v: null}, {t: 5, v: 3}, {t: 20, v: 10}, {t: 21, v: null}]
| window(.t >= 0; .t; "mean10"; rolling(.t; 10; .v; mean))
| window(.t >= 0; .t; "n10"; rolling(.t; 10; .v; count_nonnull))
| window(.t >= 0; .t; "down"; fill_down(.v))
| window(.t >= 0; .t; "up"; fill_up(.v))
| map([.t, .v, .mean10, .n10, .down, .up])
```

```json
[
  [0, 1, 1, 1, 1, 1],
  [5, null, 2, 2, 1, 3],
  [5, 3, 2, 2, 3, 3],
  [20, 10, 10, 1, 10, 10],
  [21, null, 10, 1, 10, null]
]
```

`rolling(.t; 10; .v; mean)` is, for each row, the mean of `.v` over the rows whose time is in the last 10 seconds, the row itself included: `(t - 10, t]`. The row at 5 sees the rows at 0 and 5 (and the other row at 5, which has the same time and is a peer, as in SQL's `RANGE`): values 1, null and 3, mean 2, since the null is skipped. The row at 21 sees 20 and 21: 10 and null, mean 10. The first row has only itself in its window; nothing is padded. A window that holds no value gives null.

`fill_down(.v)` gives each row the last value that is not null at or before it: 1, 1, 3, 10, 10; `fill_up` the next one: 1, 3, 3, 10, null (nothing after the last row). `false` and `0` are values and are carried, as null is the only gap.

With an age limit, a value is not carried for ever:

```jq
[{t: 0, v: 1}, {t: 5, v: null}, {t: 20, v: null}, {t: 21, v: 10}, {t: 40, v: null}] | fill_down(.v; 10; .t)
```

```json
[1,1,null,10,null]
```

The row at 20 is 20 seconds after the value was seen, over the limit of 10, so it stays null; the row at 40 is 19 seconds after 21, also over.

### rolling and the others: what is refused

```jq
(try ([{t: 2}, {t: 1}] | rolling(.t; 3; .t; length)) catch .), (try ([{t: null}] | rolling(.t; 3; .t; length)) catch .)
```

```json
"rolling: the partition is not in ascending time order at row 2; order the window by the same time"
"rolling: row 1 of the partition has no time"
```

A partition that is not in ascending time order gives wrong windows without a word, so it is an error naming the row: order the window by the same time expression. A row with no time has no window.

### rolling and the others: against SQL

`AVG(v) OVER (PARTITION BY k ORDER BY t RANGE BETWEEN 86399 PRECEDING AND CURRENT ROW)` gives the same values as `rolling(.t; 86400; .v; mean)` on whole-second times: DuckDB's frame is closed on the left, the function's is open, so the SQL span is one second shorter. `last_value(v IGNORE NULLS)` and `first_value(v IGNORE NULLS)` are `fill_down` and `fill_up`. Both are checked on 14 readings of two keys.

### rolling and the others: cost

The left and right ends of the windows only move forward, so the windows are found in one pass; `agg` then reads each window's values, so the cost is the number of rows times the typical window size. A window that holds most of the partition makes it quadratic.

### rolling and the others: the definition

`rolling/4`, lines 488 to 507:

```jq
# rolling: window function over time. For each row of a sorted partition, f of the rows whose
# time is in (t - $span, t], the row itself and rows with the same time included, then agg (a
# function of a list: mean, sum_nonnull, max_nonnull, count_nonnull, ...) on that list. Time is a
# number (epoch seconds) read by `time`; the partition must already be in ascending time order, which
# window gives when it is ordered by the same expression, and a null time or an order that goes
# backwards is an error naming the row. The first rows have fewer rows in their window: nothing is padded.
# The left end moves forward only, so finding the windows costs one pass; agg then costs the window's size.
def rolling(time; $span; f; agg):
  . as $a | length as $n
  | [$a[] | time] as $t
  | [$a[] | f] as $v
  | (reduce range($n) as $i (null;
       if $t[$i] == null then error("rolling: row \($i + 1) of the partition has no time")
       elif $i > 0 and $t[$i] < $t[$i - 1] then error("rolling: the partition is not in ascending time order at row \($i + 1); order the window by the same time")
       else . end)) as $_
  | reduce range($n) as $i ({lo: 0, hi: 0, out: []};
      .lo = (.lo | until(. >= $n or $t[.] > $t[$i] - $span; . + 1))
      | .hi = (.hi | until(. >= $n or $t[.] > $t[$i]; . + 1))
      | .out += [$v[.lo:.hi] | agg])
  | .out;
```

Built into jq: `error`, `length`, `range`, `until`.

`fill_down/1`, lines 509 to 512:

```jq
# fill_down: each row gets f of the nearest row at or before it where f is not null; null where
# there is none. false and 0 are values. With $max_age and a time expression the carried value is
# dropped (null) once the row where it was seen is more than $max_age seconds older.
def fill_down(f): [foreach .[] as $r (null; ($r | f) as $x | if $x == null then . else $x end; .)];
```

`fill_down/3`, lines 513 to 518:

```jq
def fill_down(f; $max_age; time):
  [foreach .[] as $r ({v: null, t: null, out: null};
     ($r | f) as $x | ($r | time) as $at
     | if $x != null then .v = $x | .t = $at | .out = $x
       elif .t != null and $at != null and ($at - .t) <= $max_age then .out = .v
       else .out = null end; .out)];
```

`fill_up/1`, lines 519 to 520:

```jq
# fill_up: the same from the later rows
def fill_up(f): reverse | fill_down(f) | reverse;
```

Built into jq: `reverse`. From this library: `fill_down`.

- `rolling`: `$t` and `$v` are the times and values of the partition, read once. The `reduce` over `range($n)` checks every row's time first (null or going backwards is the error), then keeps `lo`, the first row inside the window, and `hi`, the first row after the current time, each moved forward by `until`; `$v[lo:hi]` is the window.
- `fill_down(f)`: `foreach` carries the last non-null value; a null leaves it unchanged.
- `fill_down(f; $max_age; time)`: keeps the value and the time it was seen, and gives null when the row's time minus that time is more than `$max_age`.
- `fill_up`: `reverse`, `fill_down`, `reverse`.
