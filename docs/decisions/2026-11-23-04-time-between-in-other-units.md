# Time between two moments in weeks, days, hours or minutes

Status: decided by the agent at the owner's word ("you decide", 2026-11-23); the owner may reverse. Raised 2026-11-23 from the owner's comment on `hours_between` (Time zones page): "do we want to be more flexible to give me weeks/days/hours/minutes?"

## What exists

- `hours_between(a; b)`: `(b - a) / 3600`, a fraction, null when either end is null. Hours only.
- `format_duration($units)` (spec 95): seconds as text in days, hours, minutes, seconds and milliseconds, the `$units` largest non-zero units, cut not rounded. 8 days 2 hours 30 minutes is `"8d 2h"` with the default 2, `"8d 2h 30m"` with 3. It never writes weeks, although `parse_duration` reads them.
- `business_days_between($from; $to; $cal)` (spec 110): working days on a calendar.

So a number in another unit is a division the user writes (`($b - $a) / 86400`), and a breakdown is text only.

## What "days between" can mean

Run on DuckDB 2.0.0, for 23:00 on 12 August to 01:00 on 13 August, two hours apart:

| Meaning | DuckDB | Answer |
|---|---|---|
| day boundaries crossed | `date_diff('day', a, b)` | 1 |
| whole days elapsed | `date_sub('day', a, b)` | 0 |
| elapsed time in days | `epoch(b - a) / 86400` | 0.083 |

`hours_between` is the third kind. A function in other units has to say which it is; the first two also depend on the zone (the boundary is local midnight) and, across a daylight-saving change, a local day is 23 or 25 hours.

## Options

| Option | What it is | Cost |
|---|---|---|
| **A. `time_between(a; b; $unit)`**, `$unit` one of `"w"`, `"d"`, `"h"`, `"m"`, `"s"` (the units `parse_duration` reads) | elapsed time as a fraction in that unit, a week being 7 × 86,400 s and a day 86,400 s, no calendar; `hours_between(a; b)` stays as `time_between(a; b; "h")` | one function, cases against DuckDB's `epoch(b - a) / <seconds>` |
| B. A, plus a breakdown: `split_duration` gives `{w, d, h, m, s}` and `format_duration` learns weeks | the "8 days 2 hours 30 minutes" answer as numbers to compute with, not only text | two more changes |
| C. Calendar counts in a zone: `days_between(a; b; $tz)` counting local midnights crossed, as `date_diff` | the "how many calendar days" answer, right across daylight saving | zone-aware; `time_bucket` already finds local midnights, so it builds on that |

Recommendation: **A now**, **B** if a report needs the breakdown as numbers. **C** only on a real question that needs calendar days; it is a different answer, not a more flexible form of the same one.

## Decided

A and B, as spec 123 (`docs/specs/123-time-between/`), before the alpha. C is left out until a question needs calendar days. `format_duration` keeps its output: making it write weeks would change answers programs already rely on; `split_duration` gives weeks as a number instead.
