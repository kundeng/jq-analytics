---
spec_id: 115-more-window-functions
status: DRAFT
closed_as: null
since: 2026-11-21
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

To be written when the spec opens, with a worked case of seven rows with two ties for each function, the DuckDB queries, and the rule shared with `rank_by` (the window must be sorted by the same expression the rank is of; a mismatch gives ranks that are positions by something else).

## Tasks

- [ ] 1. Design section with worked cases; R1 to R3 with DuckDB cases.
- [ ] 2. R4 to R6 with DuckDB cases.
- [ ] 3. Read-out notes (windows page), README, skill, matrix, version.

## Log

- 2026-11-21. Drafted for completeness against SQL's window family; nothing in the survey asks for it.
