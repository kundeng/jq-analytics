---
spec_id: 135-ranks-and-interpolation
status: DRAFT
closed_as: null
since: 2026-11-21
until: null
epic: statistics
features: [average-ranks, rank-correlation, linear-interpolation]
supersedes: []
superseded_by: null
depends_on: [115-more-window-functions]
anchors: [05-shapes, 10-conventions]
---

# 135 Average ranks, rank correlation and linear interpolation

## Requirements

### Scope

Two items the library lists as "not included": rank correlation (`corr` is Pearson only) and, from spec 100's out of scope, interpolation between known values. Rank correlation is the answer when a relationship is monotonic and not linear or the values have outliers; interpolation is the answer to a reading missing between two known ones, where carrying the last value over (`fill_down`) is the wrong estimate. Both are in DuckDB's reach (ranks by window, `corr` over ranks, `last_value` and `first_value` with `IGNORE NULLS`), so both are checked against it.

### Requirements

- **R1. `ranks`**: the input is a list of numbers; the output is the list of their ranks in the same order, ties given the average of the ranks they span (1, 2.5, 2.5, 4), as spreadsheets' `RANK.AVG` and as Spearman's correlation needs. Nulls are an error naming the position (a rank of an unknown value has no meaning); a list of one gives `[1]`.
- **R2. `corr_spearman($other)`**: the input is a list of numbers, `$other` a list of the same length: the Pearson correlation of their average ranks. An empty list, lists of different length, or a list in which every value is equal (zero variance) give null, as `corr` does; nulls are skipped pairwise, as `corr` skips them (the pair is dropped before ranking).
- **R3. `interpolate(time; f)`**, a window function: for each row where `f` is null, the straight line between the nearest earlier and later rows where it is not, at the row's `time`; null where there is no earlier or no later known row (no extrapolation); a known value is unchanged. `time` must be ascending (an error as in `rolling`), and rows with the same time as a known neighbour take its value.
- **R4.** Each: input check, read-out note, README entry, skill row, cases against DuckDB (average ranks via `rank()` and the tie count; `corr` over them; the linear formula with `last_value`/`first_value ... IGNORE NULLS`), and an independent Python implementation (scipy-free) on generated data.

### Out of scope

Kendall's tau, spline or polynomial interpolation, extrapolation, and confidence intervals.

## Design

To be written when the spec opens: why average ranks (any other tie rule makes Spearman depend on the order of tied rows), the formula `r_i = rank_min_i + (ties_i - 1) / 2`, the worked case with ties in both lists, and the line from the two known neighbours with the time as the abscissa.

## Tasks

- [ ] 1. Design section with worked cases; `ranks` and `corr_spearman` (R1, R2) with cases.
- [ ] 2. `interpolate` (R3) with cases.
- [ ] 3. Read-out notes, README, skill, matrix, version; remove rank correlation and interpolation from the "not included" lists.

## Log

- 2026-11-21. Drafted from the conventions' "not included" list and spec 100's out of scope.
- 2026-11-23. Renumbered from 120 to 135, after the alpha (125) and the announcement (130), by the owner's word: the alpha does not wait for it (`docs/decisions/2026-11-23-01-alpha-after-the-feature-specs.md`, "Later the same day").
