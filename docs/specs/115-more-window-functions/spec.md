---
spec_id: 115-more-window-functions
status: CLOSED
closed_as: SHIPPED
since: 2026-11-23
until: null
epic: windows
features: [dense-rank, percent-rank, cume-dist, ntile, running-extremes, first-last-of-partition]
supersedes: []
superseded_by: null
depends_on: [100-rolling-windows-and-fill]
anchors: [05-shapes, 10-conventions]
---

# 115 The rest of SQL's window functions

## Requirements

### Scope

`window` offers `row_number`, `rank_by`, `lag`, `lead`, `running_sum`, `moving_mean` and, since 0.18.0, `rolling`, `fill_down` and `fill_up`. SQL's window family also has `DENSE_RANK`, `PERCENT_RANK`, `CUME_DIST`, `NTILE`, running `MIN`, `MAX` and `COUNT`, and `FIRST_VALUE` and `LAST_VALUE`; each of them is a question people ask of grouped data ("the decile of each customer", "the cumulative share", "the best value so far", "the first reading of the day"). The survey names top-N per group (`row_number`, which exists) and nothing else of the family, so this spec rests on completeness against SQL and the library's purpose of answering the questions people send to SQL; the priority is the owner's to change. DuckDB has every one, so each is checked against it.

### Requirements

All are window functions: the input is one sorted partition, the output an array of the same length (as `rank_by` and `lag`).

- **R1. `dense_rank_by(f)`**: the rank among distinct values of `f`, ties sharing a rank and no gaps (1, 1, 2, not 1, 1, 3). As `rank_by`, `f` must be the order the window was sorted by; null sorts first, as in jq.
- **R2. `percent_rank_by(f)`**: `(rank - 1) / (n - 1)` with `rank` as `rank_by`; 0 for a partition of one row.
- **R3. `cume_dist_by(f)`**: the number of rows whose `f` is at or before this row's (peers included), divided by `n`.
- **R4. `ntile($n)`**: the partition's rows in order split into `$n` buckets numbered from 1, the first `size mod n` buckets one row larger (SQL's NTILE); `$n` a positive integer, an error otherwise; with fewer rows than buckets the buckets that would be empty are not used.
- **R5. `running_min(f)`, `running_max(f)`, `running_count(f)`**: from the partition's start to the current row, nulls skipped, null until the first non-null (`running_count` is 0 until then, as SQL's `COUNT(x)` is).
- **R6. `first_of(f)`, `last_of(f)`**: `f` of the partition's first (last) row for every row, over the whole partition (a full frame), so the last row's value is also available on the first row.
- **R7.** Each: read-out note, README entry, skill row, cases against DuckDB with ties and nulls where DuckDB's null order can be set (`NULLS FIRST` to match jq), the matrix row.

### Out of scope

Frames other than "from the start" and "the whole partition" (`ROWS BETWEEN 3 PRECEDING AND 1 FOLLOWING`), `NTH_VALUE`, and ordering by anything but the value the rank is of (as `rank_by`).

## Design

**Where they sit.** `window(part; ord; $col; wf)` splits the table by `part`, sorts each partition by `ord` (a stable sort) and hands each sorted partition to `wf`, which returns one value per row. The nine functions are such `wf`s, placed beside `rank_by` in the windows section of `analytics.jq`. None of them sorts: each reads the rows in the order `window` gave them.

```mermaid
flowchart LR
  T[table] --> W["window(part; ord; col; wf)"]
  W --> P[one partition, sorted by ord]
  P --> R["by peers: dense_rank_by, percent_rank_by, cume_dist_by"]
  P --> N["by position: ntile"]
  P --> U["from the start: running_min, running_max, running_count"]
  P --> F["whole partition: first_of, last_of"]
  R --> V[one value per row]
  N --> V
  U --> V
  F --> V
  V --> W
```

**The rule shared with `rank_by`.** The three rank functions take `f`, the value whose equal rows are peers; the order comes from the partition. So the window must be ordered by the same value the rank is of: `window(.site; .x; "r"; dense_rank_by(.x))`, or `window(.site; -.x; "r"; dense_rank_by(.x))` for the largest first. A partition ordered by something else gives numbers that follow that other order: in `[30, 10, 30, 20]` read as it stands, `dense_rank_by` gives 1, 2, 3, 4 (four changes of value) where the ranks by value are 3, 1, 3, 2. Nothing detects this, as nothing does for `rank_by`; the notes and the README state it.

**Worked case: the rank family.** Seven rows already in order, `v` = 1, 2, 2, 4, 4, 4, 7 (a tie of two and a tie of three):

| v | `rank_by(.v)` | `dense_rank_by(.v)` | `percent_rank_by(.v)` | `cume_dist_by(.v)` | `ntile(3)` | `ntile(4)` |
|---|---|---|---|---|---|---|
| 1 | 1 | 1 | 0 | 1/7 | 1 | 1 |
| 2 | 2 | 2 | 1/6 | 3/7 | 1 | 1 |
| 2 | 2 | 2 | 1/6 | 3/7 | 1 | 2 |
| 4 | 4 | 3 | 3/6 | 6/7 | 2 | 2 |
| 4 | 4 | 3 | 3/6 | 6/7 | 2 | 3 |
| 4 | 4 | 3 | 3/6 | 6/7 | 3 | 3 |
| 7 | 7 | 4 | 6/6 | 7/7 | 3 | 4 |

- `dense_rank_by` (R1) walks the rows with `foreach`, keeping the last value of `f` and the rank; the rank goes up by one when `f` differs from the row before. Null is a value like any other, so a run of nulls shares a rank; in jq's order nulls come first, which is `NULLS FIRST` in SQL.
- `percent_rank_by` (R2) is `(rank - 1) / (n - 1)` on `rank_by`'s ranks; with one row the division would be by zero and the answer is 0, as in SQL.
- `cume_dist_by` (R3) needs, for each row, the position of the last of its peers. Read from the end, `rank_by` counts the rows that come after a row's peers, plus one; so `reverse | rank_by(f) | reverse` gives `n - (rows at or before) + 1`, and the function returns `(n - that + 1) / n`. For the 4s: reversed, the partition is 7, 4, 4, 4, 2, 2, 1 and the 4s have rank 2, so 7 - 2 + 1 = 6 rows are at or before them.
- `ntile($n)` (R4) uses positions only. With `len` rows, `size = floor(len / n)` and `extra = len mod n`: the first `extra` buckets hold `size + 1` rows and the rest `size`. Seven rows in three buckets: size 2, extra 1, so 3, 2, 2 rows. Seven in four: size 1, extra 3, so 2, 2, 2, 1. With fewer rows than buckets `size` is 0 and every row is in the first group, one row per bucket, so buckets `len + 1` to `n` are not used. Tied rows can fall in different buckets (the 2s under `ntile(4)`), as in SQL. `$n` that is not a positive whole number is an error that names it.

**Worked case: running values and the ends.** Seven rows in order, `x` = 5, null, 3, 3, 9, null, 1:

| x | `running_min(.x)` | `running_max(.x)` | `running_count(.x)` | `first_of(.x)` | `last_of(.x)` |
|---|---|---|---|---|---|
| 5 | 5 | 5 | 1 | 5 | 1 |
| null | 5 | 5 | 1 | 5 | 1 |
| 3 | 3 | 5 | 2 | 5 | 1 |
| 3 | 3 | 5 | 3 | 5 | 1 |
| 9 | 3 | 9 | 4 | 5 | 1 |
| null | 3 | 9 | 4 | 5 | 1 |
| 1 | 1 | 9 | 5 | 5 | 1 |

- `running_min`, `running_max` and `running_count` (R5) are each one `foreach` whose state is the answer so far; a null `f` leaves the state as it is. The extremes start at null and the count at 0, so rows before the first value read null, null and 0. As `running_sum`, the frame is rows: two rows that tie on the order get their own values.
- `first_of` and `last_of` (R6) read `f` on the first and the last row and repeat it for every row. They do not skip nulls: a null on the first row is the answer, as `FIRST_VALUE` without `IGNORE NULLS` gives (`fill_down` and `fill_up` are the ones that look for a known value). An empty partition gives an empty array.

**The DuckDB queries.** `tests/fixtures/window_rows.json` holds 20 rows of three keys (`a` 12 rows, `b` 7, `c` 1) with an order `t` that has no ties, a value `w` with ties and a value `v` with ties and nulls. Each query numbers the rows with `row_number() OVER ()` and returns its columns as lists in that input order, which is the order `window` returns.

| Query | Window | Compared |
|---|---|---|
| `window_ranks.sql` | `PARTITION BY k ORDER BY w` | `dense_rank`, `percent_rank`, `cume_dist` |
| `window_ranks_nulls.sql` | `PARTITION BY k ORDER BY v NULLS FIRST` | `rank`, `dense_rank`, `percent_rank`, `cume_dist` with nulls as peers |
| `window_ranks_desc.sql` | `PARTITION BY k ORDER BY w DESC` | the same four, the window ordered by `-.w` |
| `window_ntile.sql` | `PARTITION BY k ORDER BY w, rn` | `ntile(3)`, `ntile(4)`; `rn` breaks ties as the stable sort does; key `c` has fewer rows than buckets |
| `window_running.sql` | `PARTITION BY k ORDER BY t`, `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` for the running values and `... AND UNBOUNDED FOLLOWING` for the ends | `min(v)`, `max(v)`, `count(v)`, `first_value(w)`, `last_value(w)` |

The hand-worked cases pin what the fixture cannot: the seven rows above, one row (percent rank 0), an empty partition, more buckets than rows, the two errors of `ntile`.

**Cost.** `dense_rank_by`, `ntile`, the running three and the two ends are one pass. `percent_rank_by` and `cume_dist_by` call `rank_by`, which sorts inside `group_by`; none reads the partition once per row.

## Tasks

- [x] 1. Design section with worked cases; R1 to R3 with DuckDB cases. Three DuckDB cases over 20 rows of three keys (ascending with ties, nulls first, descending) and four hand-worked ones (no gaps, one row, peers counted, an empty partition).
- [x] 2. R4 to R6 with DuckDB cases. Two DuckDB cases (`ntile(3)` and `ntile(4)`; the running three with `first_value` and `last_value`) and six hand-worked ones (the extra rows first, more buckets than rows, an empty partition, the two errors, nulls before the first value, the ends of an empty and a one-row partition).
- [x] 3. Read-out notes (windows page), README, skill, matrix, version. Four notes on page 35 (twenty definitions there now, each example run on jq 1.7.1, jq 1.8.2, gojq and jaq), a README entry with a generated example, a skill row and the rank rule extended to the three new rank functions, a matrix row, a section on `docs/guides/90-reference/10-core-jq.md`, the window limit in the conventions and the README, the release-notes draft's counts, CHANGELOG, version 0.21.0 (committed, not tagged or pushed).

## Log

- 2026-11-21. Drafted for completeness against SQL's window family; nothing in the survey asks for it.
- 2026-11-23. Started. The nine functions and their cases were written on 2026-11-21 and left uncommitted. Two were rewritten before the first commit: `dense_rank_by` and `cume_dist_by` grouped by the value and so ranked ascending whatever the window's order; a window ordered by `-.w` now ranks the largest first, as `rank_by` does, checked against DuckDB's `ORDER BY w DESC`. 319 cases pass on jq 1.7.1, jq 1.8.2, gojq 0.12.20, jaq 3.1.2 and the Python package 1.13.0.
- 2026-11-23. Shipped as 0.21.0: 319 cases (15 call these functions, 5 of them answered by DuckDB), equal on jq 1.7.1, jq 1.8.2, gojq 0.12.20, jaq 3.1.2 and the Python package 1.13.0 (`tests/run_tests.py`); 136 public functions. R1 to R6 each have a DuckDB case: R1 to R3 in `window_ranks.sql`, `window_ranks_nulls.sql` and `window_ranks_desc.sql`, R4 in `window_ntile.sql`, R5 and R6 in `window_running.sql`. Also run and passing: `tools/readout.py`, `tools/reference_examples.py`, `tools/skill_build.py`, `tools/check_core_jq.py`, `tools/check_primer.py` on the primer, the shapes page, the core-jq page and the cookbook recipe, and `tools/engine_differences.py --check`. Not done here: the project board, which the coordinating session updates.
