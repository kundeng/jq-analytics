### What it is for

Twenty definitions. `window` does what SQL's `OVER (PARTITION BY ... ORDER BY ...)` does: it adds a column whose value for each row depends on the other rows of its group in a chosen order. That answers "the running total per site by day", "the previous reading of the same sensor", "the rank of each host within its site", "the mean of the last three days", "the quarter of the hosts each one falls in", "the highest reading so far". The others are window functions: each takes one sorted partition and computes one value per row of it. They are passed to `window` as its last argument.

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "sum"; running_sum(.x)) | map([.day, .site, .sum])
```

The rows come back in the order they came in, each with its new column. Site N in day order is 3, 5, null, so its running sums are 3, 8, 8.

```mermaid
flowchart TD
  R[rows] --> P[window: split by part, sort each partition by ord]
  P --> W[window function: array of rows in, array of values out]
  W --> B[values written back to the rows, in input order]
```

A partition is the set of rows that share a value, such as all rows of one site. A window function sees one partition at a time, as an array of rows already in order. Any function that takes such an array and returns an array of the same length can be passed as the window function, not only the ones here.

### The rules it keeps

- **Rows come back in input order**, with one new column; nothing is dropped or added. Several columns are a chain of `window` calls.
- **Ties in the order keep input order**, because the sort is stable. A null `part` is a partition of its own.
- **Frames are rows, each row on its own.** `running_sum` and `moving_mean` count the rows up to and including the current one. Two rows that tie on the order get different running sums; SQL's default frame (`RANGE`) would give both the same.
- **Nulls:** `running_sum`, `running_min` and `running_max` skip them and are null until the first value, then repeat the last answer over a missing value; `running_count` is 0 until the first value. `moving_mean` skips them inside its window and is null only when the window has no values. `lag` and `lead` give null where there is no row that many places away.
- **`rank_by` is SQL's `RANK`**: equal values share a rank and the next rank skips. The partition must be ordered by the value being ranked, which the caller does by passing the same expression as `ord`.
- **The rank family follows the window's order.** `dense_rank_by`, `percent_rank_by` and `cume_dist_by` take the value whose equal rows are peers and read the order from the partition, as `rank_by` does: order the window by that value, ascending or negated for the largest first. A null is a value and sorts first, which is SQL's `NULLS FIRST`.
- **`ntile` uses positions only**, so tied rows can land in different buckets, as in SQL. `first_of` and `last_of` read the whole partition and do not skip nulls.
- **Refuses:** an input that is not a table (page 00). The window functions themselves are not checked, because `window` always hands them an array.

### Beside core jq, SQL and pandas

Core jq has no window. The nearest idiom groups, sorts, and walks each group with `foreach`:

```jq
group_by(.site) | map(sort_by(.day) | [foreach .[] as $r (0; . + ($r.x // 0); $r + {sum: .})]) | add
```

On the four rows above it gives the right sums on jq 1.7.1, gojq and jaq, but the rows come out grouped by site and sorted by day (N 1, N 2, N 3, S 1), not in the order they came in, and every window function is a new piece of `foreach`. `window` puts the rows back where they were, so a chain of windows, or a join after one, sees the table it started with.

SQL: `SUM(x) OVER (PARTITION BY site ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` gives the same sums as `running_sum`; the test suite compares each window function with DuckDB's. Without the `ROWS` clause the frame is `RANGE`, and DuckDB gives two rows tied on `day` the same sum (3 and 3 for values 1 and 2, where `running_sum` gives 1 and 3). `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, `PERCENT_RANK()`, `CUME_DIST()`, `NTILE(n)`, `LAG`, `LEAD`, `MIN`, `MAX` and `COUNT` over the same `ROWS` frame, `FIRST_VALUE` and `LAST_VALUE` over the whole partition, and `AVG(x) OVER (... ROWS BETWEEN n-1 PRECEDING AND CURRENT ROW)` are the others. Not here: `NTH_VALUE`, and frames other than "from the start", "the last n rows", a trailing span of time and "the whole partition".

pandas: `df.sort_values("day").groupby("site")["x"].cumsum()` aligns the result back to the original rows by index, as `window` does. It differs on nulls and null partitions, checked with pandas 3.1.1: the day-3 row with no x gets `NaN` where `running_sum` gives 8, and the rows whose `site` is null get `NaN` unless `groupby(..., dropna=False)` is passed. `rank(method="min")`, `rank(method="dense")`, `rank(pct=True)`, `pd.qcut`, `cummin()`, `cummax()`, `cumcount()`, `transform("first")`, `shift(k)` and `rolling(n, min_periods=1).mean()` are the other window functions; their rules for ties and nulls were not compared with these, DuckDB's were.

What the family adds: SQL's window functions in jq with input order kept, null partitions kept, and one frame rule stated.

### Decisions

- **Rows frames**, from 0.1.0: each row's running value is its own, and the README states the difference from SQL's default frame.
- **0.9.0 (2026-11-18, spec 55).** `rank_by` was rewritten to group once instead of counting earlier rows for each row (review finding 7); its cost now follows the sort, not the square of the partition. No answer changed.
- **0.10.0 (2026-11-18, spec 57).** `over` was renamed `window`, because the old name did not say what it does.
- **0.21.0 (2026-11-23, spec 115).** The rest of SQL's window functions were added for completeness against SQL, not from the survey of questions. The rank functions keep `rank_by`'s contract (the caller orders the window by the ranked value) and do not sort or check; a check would cost a pass and cannot tell an ascending order from a descending one the caller meant. `first_of` and `last_of` use the whole partition, where SQL's default frame for `LAST_VALUE` ends at the current row and returns the row's own value, a known trap.

## window/4
<!-- code: 0c7d4eb4 -->

Adds one column to a table, computed per partition in a chosen order, and returns the rows in the order they came in. It is SQL's `SELECT *, f(...) OVER (PARTITION BY part ORDER BY ord) AS col`.

### The example

Four rows: request counts `x` per site and day, not in day order. One count is missing.

| day | site | x |
|---|---|---|
| 2 | N | 5 |
| 1 | N | 3 |
| 1 | S | 9 |
| 3 | N | null |

The call: per site, in day order, the running sum of x, in a new column `sum`.

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "sum"; running_sum(.x))
```

The same four rows in the same order, each with `sum`. Check site N by hand: in day order its x values are 3, 5 and null, so the running sums are 3, 8 and 8. The first row is day 2, so it gets 8. The second row is day 1 and gets 3.

### Reading the call

`window(.site; .day; "sum"; running_sum(.x))` has four arguments, separated by `;`.

| Argument | In the example | Runs on | Meaning |
|---|---|---|---|
| `part` | `.site` | one row | the partition the row belongs to |
| `ord` | `.day` | one row | the value the partition is sorted by |
| `$col` | `"sum"` | nothing: it is a value | the name of the new column |
| `wf` | `running_sum(.x)` | one sorted partition: an array of rows | an array with one value per row |

`part`, `ord` and `wf` are filters: pieces of program that `window` runs later, on an input it chooses. `$col` has a `$` in the definition and is a plain value. Inside `wf` the input is a partition, so `.x` inside `running_sum(.x)` is run by `running_sum` on each row of that partition.

### What happens inside, on the example

Step 1, `to_entries | map({i: .key, r: .value})`: every row `r` with its input position `i`.

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| to_entries | map({i: .key, r: .value})
```

Step 2, `group_by(.r | .site)`: the partitions. N has positions 0, 1 and 3, and S has position 2. In the code a `[]` follows, which hands the partitions on one at a time, so steps 3 to 5 run once per partition.

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| to_entries | map({i: .key, r: .value}) | group_by(.r | .site)
```

Step 3, on the N partition, `sort_by(.r | .day)`: the partition in day order. The positions are now 1, 0, 3.

```jq run
[{i: 0, r: {day: 2, site: "N", x: 5}}, {i: 1, r: {day: 1, site: "N", x: 3}}, {i: 3, r: {day: 3, site: "N", x: null}}]
| sort_by(.r | .day)
```

Step 4, `(map(.r) | wf) as $v`: the positions are set aside and the window function runs on the rows alone. It returns one value per row.

```jq run
[{day: 1, site: "N", x: 3}, {day: 2, site: "N", x: 5}, {day: 3, site: "N", x: null}] | running_sum(.x)
```

Step 5, `to_entries[] | {i: .value.i, v: $v[.key]}`: each value is paired with the input position of its row. This emits three values for N, one per row:

```jq run
[3, 8, 8] as $v
| [{i: 1, r: {day: 1, site: "N", x: 3}}, {i: 0, r: {day: 2, site: "N", x: 5}}, {i: 3, r: {day: 3, site: "N", x: null}}]
| to_entries[] | {i: .value.i, v: $v[.key]}
```

The S partition gives one more, `{i: 2, v: 9}`. The outer `[...]` collects all four into one array.

Step 6, `sort_by(.i) | map(.v) as $vals`: the values in input order.

```jq run
[{i: 1, v: 3}, {i: 0, v: 8}, {i: 3, v: 8}, {i: 2, v: 9}] | sort_by(.i) | map(.v)
```

Step 7, the last line: each original row gets the value at its own position, under the name in `$col`. That is the result at the top.

### Several columns

Each call adds one column, so several windows are written as a chain. The row number in day order, the running sum, and the previous day's x:

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: null}]
| window(.site; .day; "n"; row_number) | window(.site; .day; "sum"; running_sum(.x)) | window(.site; .day; "prev"; lag(.x; 1))
```

The first row is day 2 of site N: second in its partition, running sum 3 + 5, previous value 3.

### Edge cases

Two rows with the same `ord` keep their input order, because the sort is stable. Rows with a null `part` form one partition. The running values are per row: two rows that tie on `ord` get different running sums, where SQL's default frame would give both the same.

```jq run
[{site: null, day: 1, x: 1}, {site: null, day: 1, x: 2}] | window(.site; .day; "sum"; running_sum(.x))
```

### The definition

<!-- definition -->

- `. as $rows`: the input table, kept for the last line.
- `to_entries | map({i: .key, r: .value})`: step 1.
- `group_by(.r | part)[]`: step 2, one partition at a time.
- `sort_by(.r | ord)`: step 3. `sort_by` is stable, so ties keep input order.
- `(map(.r) | wf) as $v`: step 4.
- `to_entries[] | {i: .value.i, v: $v[.key]}`: step 5. `.key` is the row's place in the sorted partition and `.value.i` its place in the input.
- `sort_by(.i) | map(.v) as $vals`: step 6.
- `[$rows | to_entries[] | .value + {($col): $vals[.key]}]`: step 7. A window function that returns fewer values than the partition has rows leaves null in the rows it did not cover.

## row_number/0
<!-- code: 11910703 -->

1, 2, 3 and so on for the rows of a partition, in its order. It is SQL's `ROW_NUMBER()`.

### The example

A partition of three rows. Only their number matters, so the rows can be anything.

```jq run
[{day: 1}, {day: 2}, {day: 3}] | row_number
```

Inside `window` the partition is already sorted, so this numbers the rows of each site by day; the chain under `window` above shows it as column `n`.

### The definition

<!-- definition -->

`range(1; length + 1)` emits the whole numbers from 1 up to the number of rows, and the brackets collect them into an array.

## rank_by/1
<!-- code: 0a1d9370 -->

SQL's `RANK()`: rows with the same value share a rank, and the next rank skips. A row's rank is one more than the number of rows before it with a different value.

### The example

Four rows sorted by x, two of them tied at 20.

```jq run
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | rank_by(.x)
```

The two 20s share rank 2. The 30 is rank 4, not 3: three rows come before it.

Inside `window`, the partition has to be sorted by the same value that is ranked. That is the caller's job, done by passing it as `ord`:

```jq run
[{site: "N", host: "web01", x: 20}, {site: "N", host: "db01", x: 10}, {site: "N", host: "app07", x: 20}, {site: "S", host: "web02", x: 5}]
| window(.site; .x; "rank"; rank_by(.x))
```

### What happens inside, on the example

Step 1, `to_entries`: each row with its position as `key`.

```jq run
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | to_entries
```

Step 2, `group_by(.value | .x)`: the rows of each value together, each still carrying its position, in input order.

```jq run
[{x: 10}, {x: 20}, {x: 20}, {x: 30}] | to_entries | group_by(.value | .x)
```

Step 3, on each group, `to_entries[] | {i: .value.key, r: (.value.key + 1 - .key)}`. The inner `to_entries` numbers the group's members 0, 1, 2 and so on, and that number is how many earlier rows share the value. So the rank is position plus one, minus that number. On the group of 20s this emits two values:

```jq run
[{key: 1, value: {x: 20}}, {key: 2, value: {x: 20}}]
| to_entries[] | {i: .value.key, r: (.value.key + 1 - .key)}
```

Position 1 gives 1 + 1 - 0 = 2, and position 2 gives 2 + 1 - 1 = 2.

Step 4, `sort_by(.i) | map(.r)`: the ranks back in row order, which is the result at the top.

### The definition

<!-- definition -->

- `[to_entries | group_by(.value | f)[] | to_entries[] | {...}]`: steps 1 to 3, collected into one array of `{i, r}`.
- `sort_by(.i) | map(.r)`: step 4.
- Grouping once gives every row its count of earlier equal rows. The cost follows the sort inside `group_by`, not the square of the partition.

## dense_rank_by/1, percent_rank_by/1, cume_dist_by/1
<!-- code: 10b8f106 -->

Three more ways to say where a row stands among the rows of its partition, beside `rank_by`. They are SQL's `DENSE_RANK()`, `PERCENT_RANK()` and `CUME_DIST()`. `dense_rank_by` numbers the distinct values 1, 2, 3 with no gaps; `percent_rank_by` puts the rank on a scale from 0 to 1; `cume_dist_by` is the share of rows at or before the row, the cumulative share.

### The example

Seven rows sorted by v, with a tie of two and a tie of three. `rank_by` is shown beside them.

```jq run
[{v: 1}, {v: 2}, {v: 2}, {v: 4}, {v: 4}, {v: 4}, {v: 7}]
| rank_by(.v), dense_rank_by(.v), (percent_rank_by(.v) | map(round_to(3))), (cume_dist_by(.v) | map(round_to(3)))
```

Four arrays, one value per row in each.

| v | `rank_by` | `dense_rank_by` | `percent_rank_by` | `cume_dist_by` |
|---|---|---|---|---|
| 1 | 1 | 1 | 0 | 1/7 |
| 2 | 2 | 2 | 1/6 | 3/7 |
| 2 | 2 | 2 | 1/6 | 3/7 |
| 4 | 4 | 3 | 3/6 | 6/7 |
| 4 | 4 | 3 | 3/6 | 6/7 |
| 4 | 4 | 3 | 3/6 | 6/7 |
| 7 | 7 | 4 | 6/6 | 7/7 |

- The 4s are rank 4 (three rows before them) but dense rank 3 (two smaller values before them). The 7 is dense rank 4: there are four distinct values.
- The percent rank is `(rank - 1) / (rows - 1)`: the first row is 0 and a row alone at the end is 1. The 4s are (4 - 1) / 6.
- The cumulative share counts the row, its peers and everything before: six of the seven rows are at or before each 4. It is never 0, and the last row is 1.

The three are rounded in the example only to keep the output short; the functions return the fractions as they are.

### Inside `window`: the order is the window's

`f` says which rows are peers. The order comes from the partition, so the window is ordered by the same value. For the largest first, negate the order and leave `f` as it is:

```jq run
[{site: "N", host: "web01", x: 20}, {site: "N", host: "db01", x: 10}, {site: "N", host: "app07", x: 20}, {site: "S", host: "web02", x: 5}]
| window(.site; -.x; "top"; dense_rank_by(.x)) | window(.site; .x; "share"; cume_dist_by(.x)) | map([.site, .host, .x, .top, .share])
```

In site N the two hosts at 20 are `top` 1 and db01 is 2. `share` is ordered ascending: one of the three rows is at or below 10, all three at or below 20.

A window ordered by something else gives numbers that follow that other order. Four rows as they stand, not sorted by x:

```jq run
[{x: 30}, {x: 10}, {x: 30}, {x: 20}] | dense_rank_by(.x)
```

The value changed three times, so the "ranks" run 1 to 4; the two 30s do not share one. Nothing reports this, as nothing does for `rank_by`.

### Nulls, and a partition of one row

A null is a value: nulls are peers of each other, and in jq's order they come first, which SQL calls `NULLS FIRST`. With one row there is no `rows - 1` to divide by and the percent rank is 0.

```jq run
([{v: null}, {v: null}, {v: 3}] | dense_rank_by(.v), percent_rank_by(.v)), ([{v: 5}] | percent_rank_by(.v), cume_dist_by(.v))
```

### What happens inside, on the example

`dense_rank_by` is one `foreach`. Its state is `{v, r}`: the value of the row before and the rank so far. The first row starts it at rank 1; a row with the same value leaves it; a row with another value takes the next rank. The rank is emitted after each row.

| row | `$v` | state before | state after |
|---|---|---|---|
| 1 | 1 | null | `{v: 1, r: 1}` |
| 2 | 2 | `{v: 1, r: 1}` | `{v: 2, r: 2}` |
| 3 | 2 | `{v: 2, r: 2}` | the same |
| 4 | 4 | `{v: 2, r: 2}` | `{v: 4, r: 3}` |

`percent_rank_by` takes `rank_by`'s ranks and maps each to `(. - 1) / ($n - 1)`.

`cume_dist_by` needs the position of the last of each row's peers. It gets it from `rank_by` on the partition read from the end, where a row's rank is one more than the number of rows after its peers:

```jq run
[{v: 1}, {v: 2}, {v: 2}, {v: 4}, {v: 4}, {v: 4}, {v: 7}] | reverse | rank_by(.v) | reverse
```

The 4s get 2: one row, the 7, comes after them. So `7 - 2 + 1 = 6` rows are at or before them, and `6 / 7` is the answer.

### Against SQL

`DENSE_RANK() OVER (PARTITION BY k ORDER BY w)`, `PERCENT_RANK()` and `CUME_DIST()` over the same window give the same values on 20 rows of three keys; so do `ORDER BY v NULLS FIRST` on a column with nulls and `ORDER BY w DESC` against a window ordered by `-.w`.

### The definition

<!-- definition -->

- `dense_rank_by`: `foreach .[] as $r (null; ...; .r)` is the loop in the table above. `. == null` is true only before the first row, since the state is an object from then on; a null value of `f` is held inside it as `.v`.
- `percent_rank_by`: `length as $n` is taken before `rank_by` replaces the input; `if $n > 1 ... else 0 end` is the partition of one row.
- `cume_dist_by`: `reverse | rank_by(f) | reverse`, then `($n - . + 1) / $n`. Its cost and `percent_rank_by`'s follow the sort inside `rank_by`; `dense_rank_by` is one pass.

## ntile/1
<!-- code: fef646f3 -->

Splits the rows of a partition, in their order, into `$n` buckets of as equal a size as possible, numbered from 1. It is SQL's `NTILE(n)`: `ntile(4)` is the quartile of each row, `ntile(10)` its decile.

### The example

Seven rows, in three buckets and in four.

```jq run
[{v: 1}, {v: 2}, {v: 2}, {v: 4}, {v: 4}, {v: 4}, {v: 7}] | ntile(3), ntile(4)
```

Seven rows do not divide by three: each bucket gets two rows and the one left over goes to the first bucket, so the sizes are 3, 2, 2. In four buckets each gets one row and the three left over go to the first three: 2, 2, 2, 1.

`ntile` reads positions only; it has no `f`. Two rows with the same value can fall in different buckets (the 2s under `ntile(4)`), as in SQL. Inside `window` the order decides which rows are first:

```jq run
[{host: "a", ms: 40}, {host: "b", ms: 900}, {host: "c", ms: 55}, {host: "d", ms: 120}, {host: "e", ms: 61}]
| window(1; .ms; "half"; ntile(2)) | map([.host, .ms, .half])
```

All rows are one partition (`part` is the constant 1); in order of `ms` the three fastest are half 1.

### Fewer rows than buckets, and what is refused

With fewer rows than buckets every row is alone in its bucket and the last buckets are not used. `$n` must be a positive whole number.

```jq run
([{v: 1}, {v: 2}] | ntile(5)), (try ([{v: 1}] | ntile(0)) catch .), (try ([{v: 1}] | ntile(1.5)) catch .)
```

### What happens inside, on the example

For seven rows and `$n` = 3: `$size` is `floor(7 / 3)` = 2 and `$extra` is `7 % 3` = 1. The first `$extra` buckets hold `$size + 1` rows, so the first `$extra * ($size + 1)` = 3 positions are the large buckets.

| position `$i` | large bucket? | bucket |
|---|---|---|
| 0, 1, 2 | yes, `$i < 3` | `floor($i / 3) + 1` = 1 |
| 3, 4 | no | `1 + floor(($i - 3) / 2) + 1` = 2 |
| 5, 6 | no | `1 + floor(($i - 3) / 2) + 1` = 3 |

### The definition

<!-- definition -->

- The first line refuses a `$n` that is not a number, is below 1, or has a fraction, and names the value given.
- `$size` and `$extra`: the whole rows per bucket and the rows left over.
- `if $i < $extra * ($size + 1) then ...`: a position in the large buckets is divided by their size.
- `else $extra + ... + 1`: a position after them is counted from where the large buckets end and divided by `$size`.
- With fewer rows than buckets `$size` is 0 and `$extra` is the number of rows, so every position is in the first branch, one row per bucket; the division by `$size` in the other branch is never reached.

## running_min/1, running_max/1, running_count/1
<!-- code: cf1aea6f -->

The smallest value, the largest value and the number of values from the start of the partition up to each row. They are SQL's `MIN(x)`, `MAX(x)` and `COUNT(x)` over `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`: "the best time so far", "the high-water mark", "how many readings by now".

### The example

Seven rows in order, two of them with no x.

```jq run
[{x: 5}, {x: null}, {x: 3}, {x: 3}, {x: 9}, {x: null}, {x: 1}] | running_min(.x), running_max(.x), running_count(.x)
```

Three arrays. A row with no x repeats the answer of the row before: the second row's minimum is still 5 and its count still 1. The count is of values, not of rows, so it ends at 5 for seven rows.

Before the first value there is nothing to compare, so the minimum and maximum are null there; the count is 0, as SQL's `COUNT(x)` is:

```jq run
[{x: null}, {x: 4}] | running_min(.x), running_max(.x), running_count(.x)
```

Inside `window`, the high-water mark per site by day:

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: 4}]
| window(.site; .day; "peak"; running_max(.x)) | map([.day, .site, .x, .peak])
```

### What happens inside, on the example

Each is one `foreach` whose state is the answer so far, emitted after every row. For `running_min` the update is `($r | f) as $v | if $v == null then . elif . == null or $v < . then $v else . end`:

| row | `$v` | state before | state after |
|---|---|---|---|
| 1 | 5 | null | 5: the first value |
| 2 | null | 5 | 5: a null leaves the state |
| 3 | 3 | 5 | 3: smaller |
| 5 | 9 | 3 | 3 |
| 7 | 1 | 3 | 1 |

The values are compared with jq's `<`, so strings and dates written as text work as well as numbers.

### The definition

<!-- definition -->

- `running_min`, `running_max`: the loop above, with `<` or `>`. `. == null` is the state before the first value; the test comes after `$v == null`, so a null value never becomes the state.
- `running_count`: the state starts at 0 and goes up by one for each row whose `f` is not null. `false` and `0` are values and are counted.

## first_of/1, last_of/1
<!-- code: 8b284c51 -->

The value of the partition's first row, or of its last row, on every row. They are SQL's `FIRST_VALUE(x)` and `LAST_VALUE(x)` over the whole partition (`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`): "the opening reading of the day beside every reading", "the latest status of the ticket on each of its events".

### The example

Seven rows in order.

```jq run
[{x: 5}, {x: null}, {x: 3}, {x: 3}, {x: 9}, {x: null}, {x: 1}] | first_of(.x), last_of(.x)
```

Every row gets 5 from `first_of` and 1 from `last_of`. The last row's value is on the first row too: the frame is the whole partition, not "up to the current row".

Inside `window`, the change of each reading from its site's first one:

```jq run
[{day: 2, site: "N", x: 5}, {day: 1, site: "N", x: 3}, {day: 1, site: "S", x: 9}, {day: 3, site: "N", x: 4}]
| window(.site; .day; "first"; first_of(.x)) | map([.day, .site, .x, .x - .first])
```

### Nulls and an empty partition

The first row is the first row: if its `f` is null, null is the answer, as `FIRST_VALUE` without `IGNORE NULLS` gives. For "the first known value", fill first (`fill_up`, `fill_down`). An empty partition gives an empty array.

```jq run
([{x: null}, {x: 4}] | first_of(.x), last_of(.x)), ([] | first_of(.x))
```

### The definition

<!-- definition -->

- `(.[0] | f) as $v | map($v)`: `f` is run once, on the first row, and the answer repeated for each row. `last_of` reads `.[-1]`, the last row.
- `if length == 0 then []`: on an empty array `.[0]` is null and `f` would run on null; the empty partition is answered before that.

## lag/2, lead/2
<!-- code: 3538b087 -->

The value from the row `$k` places before the current one (`lag`) or after it (`lead`). They are SQL's `LAG(x, k)` and `LEAD(x, k)`. Where there is no such row the value is null.

### The example

Three rows in order.

```jq run
[{x: 1}, {x: 2}, {x: 3}] | lag(.x; 1), lead(.x; 2)
```

Two arrays, one per call. `lag(.x; 1)` gives each row the x of the row before it, and the first row has none. `lead(.x; 2)` gives each row the x two rows on, which exists only for the first row.

### Reading the call

The first argument, `.x`, is a filter run on the row that is `$k` places away. The second, `$k`, is a value: the distance in rows.

### The definition

<!-- definition -->

- `. as $a`: the partition under a name, so rows can be read by position.
- `[range(length) as $i | ...]`: one value per position `$i`, from 0.
- `lag`: `if $i - $k >= 0 then ($a[$i - $k] | f) else null end`. The test is written out because in jq a negative position counts from the end of the array, so `$a[-1]` would be the last row and not null.
- `lead`: the same with `$i + $k < $n`.

## running_sum/1
<!-- code: 935016c5 -->

The sum of a value from the start of the partition up to each row. It is SQL's `SUM(x) OVER (... ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`, and a spreadsheet's running total column.

### The example

Four rows, two of them with no x.

```jq run
[{x: null}, {x: 2}, {x: null}, {x: 5}] | running_sum(.x)
```

One value per row. The first is null: nothing has been summed yet, and that is not the same as a sum of 0. The second is 2. The third row has no x and repeats the 2. The fourth is 2 + 5.

### What happens inside, on the example

There is one stage. `foreach .[] as $r (null; update; .)` starts with a state of null, runs `update` once per row, and emits the state after each row, so its outputs are the running sums themselves. The update is `($r | f) as $v | if $v == null then . else (. // 0) + $v end`:

| row | `$v` | state before | state after |
|---|---|---|---|
| 1 | null | null | null: a null value leaves the state as it is |
| 2 | 2 | null | `(null // 0) + 2` = 2 |
| 3 | null | 2 | 2 |
| 4 | 5 | 2 | `(2 // 0) + 5` = 7 |

`//` gives its right-hand side when the left is null, so `(. // 0)` reads the state as 0 only at the first value.

### The definition

<!-- definition -->

- `foreach .[] as $r (null; ...; .)`: the loop described above. The final `.` says to emit the state itself.
- `[...]` collects the emitted states into one array, one per row.

## moving_mean/2
<!-- code: 53cece1f -->

The mean of a value over the current row and the `$n - 1` rows before it. It is SQL's `AVG(x) OVER (... ROWS BETWEEN n-1 PRECEDING AND CURRENT ROW)`. Nulls in the window are skipped.

### The example

Four rows, one with no x, and a window of 2 rows.

```jq run
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | moving_mean(.x; 2)
```

One value per row. The first row has no row before it, so its mean is of 2 alone. The second is (2 + 4) / 2 = 3. The third window holds 4 and a null, and the mean of what is left is 4. The fourth holds a null and 8.

### What happens inside, on the example

Step 1: for each position `$i`, the slice `$a[max($i - $n + 1, 0):($i + 1)]` is the window of rows. The four windows:

```jq run
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | . as $a | [range(length) as $i | $a[([$i - 2 + 1, 0] | max):($i + 1)]]
```

Step 2, `[...[] | f]`: the x of each row in each window.

```jq run
[{x: 2}, {x: 4}, {x: null}, {x: 8}] | . as $a | [range(length) as $i | [$a[([$i - 2 + 1, 0] | max):($i + 1)][] | .x]]
```

Step 3, `mean` of each list. It is the library's own `mean` from the math page, so the nulls are skipped, and a window with no values at all gives null.

### The definition

<!-- definition -->

- `[$i - $n + 1, 0] | max`: the window's first position, never below 0, which is why the first rows have shorter windows.
- `$a[first:($i + 1)]`: a slice; the end position is not included, so `$i + 1` makes the current row the last one.
- `[...[] | f] | mean`: steps 2 and 3.
- Each row slices its own window, so the cost is rows times `$n`.

## rolling/4, fill_down/1, fill_down/3, fill_up/1
<!-- code: d522dbc6 -->

Two things the row-count windows above cannot say. `rolling` is a window over a span of time, not a count of rows: "the mean over the last 7 days" for readings that do not arrive evenly. `fill_down` and `fill_up` carry the last (or the next) known value over a gap, as `LAST_VALUE(x IGNORE NULLS)` does in SQL. All four are window functions: `window` hands each the rows of one partition, sorted.

### The example

Readings of one sensor, uneven in time, with gaps:

```jq run
[{t: 0, v: 1}, {t: 5, v: null}, {t: 5, v: 3}, {t: 20, v: 10}, {t: 21, v: null}]
| window(.t >= 0; .t; "mean10"; rolling(.t; 10; .v; mean))
| window(.t >= 0; .t; "n10"; rolling(.t; 10; .v; count_nonnull))
| window(.t >= 0; .t; "down"; fill_down(.v))
| window(.t >= 0; .t; "up"; fill_up(.v))
| map([.t, .v, .mean10, .n10, .down, .up])
```

`rolling(.t; 10; .v; mean)` is, for each row, the mean of `.v` over the rows whose time is in the last 10 seconds, the row itself included: `(t - 10, t]`. The row at 5 sees the rows at 0 and 5 (and the other row at 5, which has the same time and is a peer, as in SQL's `RANGE`): values 1, null and 3, mean 2, since the null is skipped. The row at 21 sees 20 and 21: 10 and null, mean 10. The first row has only itself in its window; nothing is padded. A window that holds no value gives null.

`fill_down(.v)` gives each row the last value that is not null at or before it: 1, 1, 3, 10, 10; `fill_up` the next one: 1, 3, 3, 10, null (nothing after the last row). `false` and `0` are values and are carried, as null is the only gap.

With an age limit, a value is not carried for ever:

```jq run
[{t: 0, v: 1}, {t: 5, v: null}, {t: 20, v: null}, {t: 21, v: 10}, {t: 40, v: null}] | fill_down(.v; 10; .t)
```

The row at 20 is 20 seconds after the value was seen, over the limit of 10, so it stays null; the row at 40 is 19 seconds after 21, also over.

### What is refused

```jq run
(try ([{t: 2}, {t: 1}] | rolling(.t; 3; .t; length)) catch .), (try ([{t: null}] | rolling(.t; 3; .t; length)) catch .)
```

A partition that is not in ascending time order gives wrong windows without a word, so it is an error naming the row: order the window by the same time expression. A row with no time has no window.

### Against SQL

`AVG(v) OVER (PARTITION BY k ORDER BY t RANGE BETWEEN 86399 PRECEDING AND CURRENT ROW)` gives the same values as `rolling(.t; 86400; .v; mean)` on whole-second times: DuckDB's frame is closed on the left, the function's is open, so the SQL span is one second shorter. `last_value(v IGNORE NULLS)` and `first_value(v IGNORE NULLS)` are `fill_down` and `fill_up`. Both are checked on 14 readings of two keys.

### Cost

The left and right ends of the windows only move forward, so the windows are found in one pass; `agg` then reads each window's values, so the cost is the number of rows times the typical window size. A window that holds most of the partition makes it quadratic.

### The definition

<!-- definition -->

- `rolling`: `$t` and `$v` are the times and values of the partition, read once. The `reduce` over `range($n)` checks every row's time first (null or going backwards is the error), then keeps `lo`, the first row inside the window, and `hi`, the first row after the current time, each moved forward by `until`; `$v[lo:hi]` is the window.
- `fill_down(f)`: `foreach` carries the last non-null value; a null leaves it unchanged.
- `fill_down(f; $max_age; time)`: keeps the value and the time it was seen, and gives null when the row's time minus that time is more than `$max_age`.
- `fill_up`: `reverse`, `fill_down`, `reverse`.
