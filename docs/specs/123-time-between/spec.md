---
spec_id: 123-time-between
status: ACTIVE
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

### Where the two functions sit

Both are single-value functions of the time family, beside `hours_between` and `format_duration` in `analytics.jq`, and both read the unit table `_unit_seconds` that `parse_duration` already uses, so a week and a day mean the same number of seconds in all four.

```mermaid
flowchart LR
  A["two instants a, b<br/>(epoch seconds)"] --> TB["time_between(a; b; $unit)"]
  TB --> F["a fraction of the unit<br/>0.083 days"]
  S["seconds<br/>(a difference, a state block's duration)"] --> SD["split_duration($units)"]
  S --> FD["format_duration($units)"]
  SD --> N["numbers per unit<br/>{d: 8, h: 2, m: 30}"]
  FD --> T["text<br/>8d 2h 30m"]
  U["_unit_seconds<br/>w d h m s"] -.-> TB
  U -.-> SD
  T --> PD["parse_duration"] --> S
```

### Which "days between" this is

For 23:00 on 12 August to 01:00 on 13 August, two hours apart (DuckDB 2.0.0, run again 2026-11-23):

| Meaning | DuckDB | Answer | In the library |
|---|---|---|---|
| day boundaries crossed | `date_diff('day', a, b)` | 1 | not built (option C of the decision); needs a zone |
| whole days elapsed | `date_sub('day', a, b)` | 0 | `split_duration(["d"])` cut to a whole number, or `time_between(a; b; "d") \| floor` |
| elapsed time in days | `epoch(b - a) / 86400` | 0.083 | `time_between(a; b; "d")` |

`time_between` is the third: a division of elapsed seconds, with no zone and no calendar in it. The case `time_between_days_are_elapsed_not_calendar` holds this pair.

### Interfaces

| Function | Input | Arguments | Output | Errors |
|---|---|---|---|---|
| `time_between(a; b; $unit)` | anything (the two filters run on it) | `a`, `b`: filters giving epoch seconds or null; `$unit`: `"w"`, `"d"`, `"h"`, `"m"` or `"s"` | `(b - a) / seconds of the unit`, a number; null when either end is null | `time_between: unit … is not w, d, h, m or s` (checked before the ends, so a wrong unit never hides behind a null); `time_between: the first end is …, not epoch seconds`, and the same for the second |
| `split_duration($units)` | seconds, or null | `$units`: a list of units from `w d h m s`, at least one, in any order, a repeat counting once | an object with one field per listed unit, largest first; every unit a whole number except the smallest listed, which keeps the remainder as a fraction; null for null | `$units` not a list or empty; a unit not among the five; an input that is not a number |
| `split_duration` | the same | | `split_duration(["w", "d", "h", "m", "s"])` | the same |

`"ms"` is not a unit of either: the spec names five, and the fraction of the smallest unit already carries what is below a second.

### The procedures

```text
time_between(a; b; $unit):
  $unit not one of w d h m s      -> error naming it
  a or b is null                  -> null
  a or b is not a number          -> error naming which end
  otherwise                       -> (b - a) / _unit_seconds[$unit]

split_duration($units):
  $units not a list, or empty     -> error
  a unit not one of w d h m s     -> error naming the first such unit
  input null                      -> null
  input not a number              -> error
  us   = [w, d, h, m, s] keeping those listed          (largest first)
  left = |input|
  for u in us:
     size = _unit_seconds[u]
     n    = left / size            if u is the last of us
            floor(left / size)     otherwise
     out[u] = -n if the input is negative and n is not 0, else n
     left   = left - n * size
  -> out
```

The remainder is taken by subtraction, not `%`: jq's `%` cuts both sides to whole numbers first, which would lose the half second of 90,061.5. `left - n * size` is exact for a number of seconds with a binary fraction (both are multiples of the same smallest step and the result is smaller than `left`). A zero part of a negative input is written as `0`, never `-0`.

Worked example: 694,861.5 s. Weeks: `floor(694861.5 / 604800) = 1`, left 90,061.5. Days: 1, left 3,661.5. Hours: 1, left 61.5. Minutes: 1, left 1.5. Seconds, the last: 1.5. With `["d", "h", "m"]`: days `floor(694861.5 / 86400) = 8`, left 3,661.5; hours 1, left 61.5; minutes, the last: `61.5 / 60 = 1.025`.

### `hours_between`

Its definition is left as it was: `(b - a) / 3600` is the same division `time_between(a; b; "h")` makes, and the case `time_between_hours_equals_hours_between` holds the two equal on every pair of the fixture. It keeps its own behaviour on an end that is not a number (the engine's own error), which `time_between` replaces with a message of its own.

### Change map

| File | Change |
|---|---|
| `src/jq_analytics/analytics.jq` | `time_between/3`, `split_duration/1`, `split_duration/0`, one block after `format_duration` |
| `tests/cases.json` | 21 cases, one block at the end |
| `tests/fixtures/time_between_pairs.json`, `tests/fixtures/durations_seconds.json` | 11 pairs of instants; 21 numbers of seconds |
| `tests/sql/time_between.sql`, `split_duration.sql`, `split_duration_days_hours_minutes.sql` | DuckDB's answers |
| `docs/reader-docs/families/notes/time-zones-and-calendar.md`, the page built from it | two notes |
| `README.md`, `tools/reference_examples.py`, `skills/jq-analytics/`, `CHANGELOG.md`, `docs/design/feature-matrix.md` | entries |

### Verification

`uv run --no-project --python 3.13 --with jq==1.13.0 --with duckdb==2.0.0 python -I tests/run_tests.py /usr/bin/jq /opt/homebrew/bin/jq /opt/homebrew/bin/gojq /opt/homebrew/bin/jaq`: three cases compare with DuckDB (`epoch(b - a) / <seconds>` for the five units on 11 pairs; the five parts and the three parts on 21 durations, negative ones included), the rest are properties (parts add up to the input, negative parts never positive, the parts agree with `format_duration`'s text, one unit equals `time_between`) and each error. `python tools/readout.py --family=time-zones-and-calendar <engines>` runs the notes' examples on every engine.

## Tasks

- [ ] 1. `time_between` with cases (R1).
- [ ] 2. `split_duration` with cases (R2).
- [ ] 3. Read-out notes, README, skill, matrix (R3).

## Log

- 2026-11-23: drafted after the owner left the choice to the agent; options A and B taken, C left out; placed before the alpha.
- 2026-11-23: ACTIVE. Runs on its own branch (`claude/spec-123-time-between-fb1c0c`, its own worktree) beside spec 122 by the owner's word on 2026-11-23: owner exception. The branches are merged into `main` after specs 115 and 120, and spec 125 verifies them together. Design written.
