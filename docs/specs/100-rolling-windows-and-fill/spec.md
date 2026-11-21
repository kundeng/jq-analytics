---
spec_id: 100-rolling-windows-and-fill
status: DRAFT
closed_as: null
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

To be written when the spec opens: the two-pointer pass over a sorted partition for R1 (each row's window start only moves forward), why `agg` is passed the list and not an accumulator (the library's aggregates are functions of lists and skip nulls by the same rules everywhere), the worked case with a gap in the readings and a 7-day mean from a table of seven rows on uneven days, and the DuckDB queries. Anchors: the window section of `10-conventions.md`.

## Tasks

- [ ] 1. Design section with worked cases; `rolling` (R1) with cases against DuckDB.
- [ ] 2. `fill_down`, `fill_up` and the age limit (R2, R3).
- [ ] 3. Read-out notes, README, skill, matrix; the window limits in the conventions page; version.

## Log

- 2026-11-21. Drafted from the two stated limits in `docs/design/10-conventions.md`.
