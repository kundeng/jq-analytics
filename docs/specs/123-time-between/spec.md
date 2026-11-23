---
spec_id: 123-time-between
status: DRAFT
closed_as: null
since: 2026-11-23
until: null
epic: time
features: [time-between, split-duration]
supersedes: []
superseded_by: null
depends_on: [95-durations-and-time-buckets]
anchors: [05-shapes, 10-conventions]
---

# 123 Time between two moments in any unit, and a duration as numbers

## Requirements

### Scope

`hours_between` gives elapsed time in hours only, and `format_duration` gives a breakdown only as text. The owner asked for weeks, days, hours and minutes (comment on `hours_between`, 2026-11-23); `docs/decisions/2026-11-23-04-time-between-in-other-units.md` holds the options, and the owner left the choice to the agent: options A and B, before the alpha.

### Requirements

- **R1. `time_between(a; b; $unit)`**: `(b - a)` divided by the unit's seconds, a fraction, for `$unit` one of `"w"`, `"d"`, `"h"`, `"m"`, `"s"`, the units `parse_duration` reads (a week 604,800 s, a day 86,400 s: elapsed time, no calendar). Null when either end is null; an unknown unit is an error naming it. `hours_between(a; b)` stays and equals `time_between(a; b; "h")`.
- **R2. `split_duration`**: seconds to `{w, d, h, m, s}`, whole numbers except `s`, which keeps the fraction; every key present; a negative input gives every part negative or zero; null gives null. `split_duration(["d", "h", "m"])` uses only the listed units, the last one keeping the remainder as a fraction.
- **R3.** Cases against DuckDB (`epoch(b - a) / <seconds>`; the parts by integer division), read-out notes on the Time zones page, README, skill and matrix rows.

### Out of scope

Calendar days in a zone (local midnights crossed, DuckDB's `date_diff`): a different answer, built only on a real question that needs it (option C of the decision). `format_duration` keeps its output; it does not start writing weeks.

## Design

To be written when the spec opens, with the three meanings of "days between" from the decision file as the worked case (23:00 to 01:00: 1 midnight crossed, 0 whole days, 0.083 days elapsed) and `time_between` placed as the third.

## Tasks

- [ ] 1. `time_between` with cases (R1).
- [ ] 2. `split_duration` with cases (R2).
- [ ] 3. Read-out notes, README, skill, matrix (R3).

## Log

- 2026-11-23: drafted after the owner left the choice to the agent; options A and B taken, C left out; placed before the alpha.
