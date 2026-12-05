---
spec_id: 100-rolling-windows-and-fill
status: CLOSED
closed_as: SHIPPED
since: 2026-11-21
until: null
epic: windows
features: [rolling-by-time, fill-down, fill-up]
supersedes: []
superseded_by: null
depends_on: [95-durations-and-time-buckets]
anchors: [05-shapes, 10-conventions]
---

# 100 Rolling windows over time, and fill-down

## Requirements

### Scope

The conventions page lists two limits of the window family: frames are ROWS frames only, and fill-down is not included. A moving mean over the last 7 rows (`moving_mean`) is the wrong answer for readings that do not arrive evenly: seven rows may span a day or a month. The question analysts ask is "over the last 7 days". And a table of readings with gaps (a null where a sensor did not report) is filled with the last known value (fill-down, "last observation carried forward") in every spreadsheet and SQL dialect (`LAST_VALUE(x IGNORE NULLS)`); here it takes a `reduce`. The survey asks for neither; they are limits the library states about itself.

### Requirements

- **R1. `rolling(time; $span; f; agg)`**, a window function (the input is one sorted partition, as for `lag`): for each row the rows whose `time` is in `(t - $span, t]` (a trailing window, the row included, seconds), `f` taken on each, then `agg` (a function of a list, such as `mean`, `sum_nonnull`, `max_nonnull`, `count_nonnull`) on that list. Nulls follow the aggregate. The first rows have fewer rows and the window is not padded. `time` null on a row is an error naming the row.
- **R2. `fill_down(f)` and `fill_up(f)`**, window functions: each row gets the value of `f` on the nearest earlier (later) row where it is not null; null where there is none. A value that is `false` or `0` counts as a value.
- **R3.** No limit on how many rows the fill reaches; `fill_down` has an optional second form `fill_down(f; $max_age; time)` that leaves the value null when the last known value is older than `$max_age` seconds, which is the usual reason not to carry a reading forever.
- **R4.** Each function: read-out note, README entry, skill row, cases with DuckDB answers (`AVG(x) OVER (ORDER BY t RANGE BETWEEN INTERVAL ... PRECEDING AND CURRENT ROW)` and `LAST_VALUE(x IGNORE NULLS)`); the cost, measured (a rolling window over a sorted partition is linear with two pointers).

### Out of scope

Centred and forward-looking windows, `RANGE` frames over non-time orderings, and interpolation (a straight line between two known values is a candidate for a later spec).

## Design

**The window.** `window` hands a window function one partition, sorted. `rolling` reads the times and values of the partition once, and keeps two indexes that only move forward: `lo`, the first row whose time is later than `t - $span`, and `hi`, the first row whose time is later than `t`. The rows from `lo` up to `hi` are the window `(t - $span, t]`; rows with the same time as the current row are inside it (SQL's RANGE peers). The aggregate is passed the list of those rows' values, not an accumulator, because the library's aggregates (`mean`, `sum_nonnull`, `count_nonnull`, `max_nonnull`) are functions of lists and share one rule for nulls. So finding the windows is one pass and aggregating them costs the window sizes.

**Worked case.** Rows at times 0, 5, 5, 20, 21 with values 1, null, 3, 10, null, span 10, `mean`: row 0 sees only itself (mean 1); the two rows at 5 see rows 0 to 2 (values 1, null, 3; mean 2); the row at 20 sees only itself, since `(10, 20]` holds no earlier row (10); the row at 21 sees the rows at 20 and 21 (10 and null; mean 10). Result 1, 2, 2, 10, 10. The `count_nonnull` result 1, 2, 2, 1, 1 shows the nulls skipped.

**Open on the left.** The window is `(t - span, t]`. DuckDB's `RANGE BETWEEN n PRECEDING` is closed on the left, so the SQL span for whole-second times is `$span - 1`; the cases use 86,399 against 86,400.

**The check on order.** A partition that is not in ascending order of the time given to `rolling` produces windows that are plausible and wrong, so it is an error naming the row, not a silent result: order `window` by the same expression.

**`fill_down`.** `foreach` carries the last non-null value of `f`; null is the only gap, so `false` and `0` are carried. The age form keeps the time the value was seen and gives null when the row's time minus that time is more than `$max_age`. `fill_up` is the same read from the end.


## Tasks

- [x] 1. Design section with worked cases; `rolling` (R1) with cases against DuckDB. One DuckDB case over 14 readings of two keys (uneven times, nulls, equal times), four hand-worked cases (peers included, the open left end, two errors).
- [x] 2. `fill_down`, `fill_up` and the age limit (R2, R3). One DuckDB case (`last_value` and `first_value` with `IGNORE NULLS`, per key), a case that `false` and `0` are carried, and the age limit.
- [x] 3. Read-out notes, README, skill, matrix; the window limits in the conventions page; version. A note on page 35 (eleven definitions there now), README entry with a generated example, a skill row, a matrix row, a section on `docs/guides/90-reference/10-core-jq.md`, the window limit in the conventions and the README, CHANGELOG, version 0.18.0 (committed, not tagged or pushed). The cost was not measured at scale: the pass is linear and the aggregate is the window size, as the note says.

## Log

- 2026-11-21. Drafted from the two stated limits in `docs/design/10-conventions.md`.
- 2026-11-21. Shipped as 0.18.0: 274 cases, equal on jq 1.7.1, gojq, jaq and the Python package (jq 1.8.2). The spec said "two pointers, linear"; the windows are found in one pass but the aggregate reads each window, so it is the number of rows times the window size; the spec's cost claim is corrected in the note.
