---
spec_id: 95-durations-and-time-buckets
status: CLOSED
closed_as: SHIPPED
since: 2026-11-21
until: null
epic: time
features: [time-bucket, parse-duration, format-duration]
supersedes: []
superseded_by: null
depends_on: [65-common-question-gaps]
anchors: [05-shapes, 10-conventions]
---

# 95 Durations and time buckets

## Requirements

### Scope

Two things the library's own worked examples keep writing by hand. Counting events per hour, day, week or month in a zone: the examples cut text (`.opened_at[0:7]` for a month, `local_time(...).date` for a day), which is right only for UTC months and the local day, and has no answer for a local week, quarter or year. And durations: the library measures them in seconds (`hours_between`, state blocks, intervals) and a reader wants "1h 30m"; a caller who has "90m" or "PT1H30M" from a config or an API has no way in. The survey of questions shows people asking for date parsing and zones (GitHub #1409, #1117, #2224, #1053: milliseconds, fractions, offsets), all met by `parse_ts` since 0.15.0; it shows no request for buckets or durations, so this spec rests on the library's own use, not on the survey, and the priority is the author's to change.

### Requirements

- **R1. `time_bucket($unit; $tz)`.** The input is epoch seconds. The output is the epoch second at which the input's bucket starts, in zone `$tz` (a name or `tz($name)`): `$unit` is `"hour"`, `"day"`, `"week"` (starting Monday, as ISO and DuckDB's `date_trunc`), `"month"`, `"quarter"` or `"year"`. Day and larger units start at local midnight, daylight saving included: the day of the spring-forward is 23 hours long and the day of the fall-back 25. A null input gives null; an unknown unit or zone is an error naming it. Equal to DuckDB's `date_trunc(unit, ts)` with the session time zone set, on instants around both switches of 2026.
- **R2. `bucket_label`** is not added: `time_bucket` then `format_local` writes any label (`format_local($tz; "%Y-%m")`).
- **R3. `parse_duration`.** Text to seconds. Accepts a count with a unit, written together or apart, in any order of size and more than once: `1h30m`, `90 s`, `2d 3h`, `1.5h`, `250ms`; units `w d h m s ms` (a week is seven days, a day 86,400 seconds, no calendar); and ISO 8601 durations of days, hours, minutes and seconds (`P1DT2H`, `PT1H30M`, `PT0.5S`; years and months are an error, since their length is not fixed). A bare number is an error: the unit is not guessed. Anything else is an error quoting the text. Null and `""` give null, as `parse_ts` does.
- **R4. `format_duration`.** Seconds to text, `"1h 30m"`, `"2d 3h"`, `"45s"`, `"250ms"`; the two largest non-zero units are shown by default and `format_duration($units)` sets how many (`1` gives `"2d"`, `3` gives `"1h 30m 5s"`); zero is `"0s"`; a negative value has a leading `-`; null gives null. Days are the largest unit (no weeks), so the text reads the same as the seconds divided by 86,400.
- **R5.** Each function: input check where it takes a table (none do), read-out note, README entry, skill row, cases including each error; DuckDB answers for R1; parse and format are inverse on whole seconds (a case checks it over a range).

### Out of scope

Calendar arithmetic (adding a month to a date), fiscal years and business days (spec 110), zones beyond the seven the tables hold (decision 2026-11-21-04), and locale-dependent names of months and days.

## Design

**Where `time_bucket` sits.** `local_time` already turns an instant into wall-clock fields, and `tz_offset` gives the offset at an instant. A bucket start is a wall-clock time (midnight on the first of a month) turned back into an instant, which is the one step the library does not have yet. Hours need no wall clock: every supported zone has whole-hour offsets, so the hour bucket is the UTC hour, and the function says so and refuses a zone whose offset is not a whole number of hours (none of the seven).

**From a wall clock back to an instant.** For a local start `L` (the wall clock read as if UTC, seconds), the instant `t` satisfies `t + offset(t) = L`. Try the offset in force at the input, `t = L - o1`; if `offset(t) = o1` it is the answer. Otherwise try the offset at `t`: `t2 = L - offset(t)`, and accept it if `offset(t2) = offset(t)`. The first start-of-day that does not exist or exists twice is not met by any supported zone (switches happen at 01:00 or 02:00), and the function stops with an error if neither try holds.

```mermaid
flowchart LR
  E[epoch] --> LT[local_time: year, month, day, weekday, local_epoch]
  LT --> S[start of the unit as a local wall clock]
  S --> B[back to an instant: L minus the offset in force, checked]
  B --> O[epoch of the bucket start]
```

**Units.** Day: `local_epoch` floored to a multiple of 86,400. Week: back to Monday by `weekday`. Month, quarter, year: the first day, from the fields; days from a civil date by the standard day-count formula (no `mktime`, which uses the machine's zone). Hour: the UTC hour.

**Worked case.** `1772953200` is 2026-03-08 07:00 UTC, 03:00 EDT in Detroit: the first second after the clocks went forward. `time_bucket("day"; "America/Detroit")` is 2026-03-08 00:00 EST = 05:00 UTC = `1772946000`, two hours earlier, and the next day starts at `1773028800`, 23 hours later. DuckDB gives `1772946000` (checked 2026-11-21).

**`parse_duration` grammar.** After trimming: an ISO form `P…T…` (days, hours, minutes, seconds, fractions of a second), or one or more `number unit` pairs separated by optional spaces. The pairs are read left to right with a regex that must consume the whole text; the units add up; a repeated unit adds (`1h 30m 30m` is 2 h). `m` is minutes and `ms` milliseconds; a month or year unit is refused.

**`format_duration`.** Take the absolute value, split into days, hours, minutes, seconds and milliseconds, drop zero units, keep the first `$units` non-zero ones from the largest. Rounding to the last shown unit is by truncation, not rounding, so 1h 59m 59s with two units reads `1h 59m`, never `2h`.

## Tasks

- [x] 1. `time_bucket` (R1) with DuckDB cases around both 2026 switches and for every unit; errors. Two cases (Detroit, London) compare all six units on 11 instants with DuckDB's `date_trunc` under the session zone; the hour that repeats when clocks go back is held out of the DuckDB comparison, because DuckDB 2.0.0 returns the start of the second occurrence, which can be after the instant (01:30 EDT gives 01:00 EST), and is covered by one hand-worked case; five error and null cases.
- [x] 2. `parse_duration` and `format_duration` (R3, R4) with cases and the round trip. One case of thirteen forms, six error cases, forms and unit counts of `format_duration`, and a round trip of eleven whole-second values (`format_duration(5) | parse_duration`). jaq leaves an optional regex group that did not match out of `match`'s captures where jq and gojq give null, so the ISO form is read with named groups through `capture`.
- [x] 3. Read-out notes, README, skill, feature matrix, design (shapes and conventions mention the time family); version 0.17.0. Two notes on page 15 (eleven definitions there now), README entries with generated examples, two skill rows, a matrix row, a section on `docs/guides/90-reference/10-core-jq.md`, CHANGELOG and version 0.17.0 (committed, not tagged or pushed). The shapes and conventions pages are unchanged: the three functions take and give a single value, which those pages already describe. Not done: the conventions page's time-zone limit still says seven zones; that is decision 2026-11-21-04, question 1.

## Log

- 2026-11-21. Drafted from the library's own examples; the survey shows no demand (see Scope).
- 2026-11-21. Shipped as 0.17.0: 266 cases, equal on jq 1.7.1, gojq, jaq and the Python package (jq 1.8.2). Two worked-case numbers in the Design were wrong when first written (1773039600 is 03:00 EDT on 9 March, not the evening of the 8th) and were corrected against DuckDB before the notes were written.
