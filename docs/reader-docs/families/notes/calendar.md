### What it is for

Twelve definitions; six are small helpers of `calendar`, which makes one row per day, and four turn that table into a fiscal and business calendar. It answers "which ISO week, quarter or month is this day in", "how do I put each event in its local day", and "which periods exist, rows or not". A day row carries the day's calendar fields (year, quarter, month, ISO week, US week) and the moments its local day starts and ends in a named zone, so a day is an interval and `join_within` can put an event in its day.

Three events placed in their local day in Detroit, through the day rows as intervals:

```jq run
calendar("2026-03-07"; "2026-03-09"; "America/Detroit") | map({zone: "x", date, start, end}) as $days
| [{id: 1, at: "2026-03-08 04:30:00"}, {id: 2, at: "2026-03-08 05:30:00"}, {id: 3, at: "2026-03-09 03:59:59"}]
| map(.t = (.at | parse_ts) | .zone = "x")
| join_within($days; .zone; .zone; .t; .start; .end) | map({id, at, date})
```

Event 2, at 05:30 UTC on 8 March, is 00:30 in Detroit on the 8th; event 1, an hour earlier, is still the 7th there. The constant key `"x"` makes every day a candidate for every event. The definitions below show the week columns, which a New Year makes interesting: Friday 1 January 2021 is in ISO week 53 of 2020 and US week 1 of 2021.

```mermaid
flowchart LR
  D[_cal_date: text to midnight UTC, refusing impossible dates] --> C[calendar]
  W[_cal_p, _cal_iso_weeks: does this year have 53 ISO weeks] --> C
  M[_cal_midnight: local midnight in the zone] --> C
  P[_cal_pad2: 3 to 03] --> C
  C --> R[one row per day]
```

Times are epoch seconds: the number of seconds since 1970-01-01 00:00 UTC. A day is 86,400 of them in UTC; in a zone with daylight saving, one day a year is 23 hours long and one is 25.

Its other use is the period list. `calendar(...) | map(.year_month) | unique` is every month in a range, including months with no rows, and `on_calendar` hands it to a report so that "the previous month" is the previous calendar month (page 60).

### The rules it keeps

- **Both week systems, as separate columns.** `iso_year` and `iso_week` (weeks start Monday; week 1 holds the year's first Thursday, so a day near New Year can belong to the neighbouring ISO year), `iso_year_week` as `"2026-W09"`; and `us_week` (weeks start Sunday; week 1 holds 1 January), a spreadsheet's `WEEKNUM(d, 1)`.
- **Weekday 0 is Sunday**, as everywhere in the library.
- **A day is `[start, end)`**, the epoch seconds of local midnight in the zone and of the next local midnight, so the days of a range tile time with no gap. The zone decides `start` and `end` only; the calendar fields are those of the date.
- **The input is ignored.** Call it with `jq -n` or bind it with `as`.
- **Both ends are included**, and rows come in date order.
- **Refuses** text that is not `YYYY-MM-DD`, a date that does not exist (30 February), `$from` after `$to`, and a zone the tables do not have, each naming `calendar` and quoting the value.

### Beside core jq, SQL and pandas

Core jq can make the dates and the ISO week: `fromdateiso8601` for the first day, `range` for the day numbers, and `gmtime | strftime("%G-W%V")`. On 31 December 2020 to 4 January 2021 that gives the same ISO weeks as `calendar` on jq 1.7.1, gojq and jaq. The US week is where it falls short: `strftime("%U")` counts weeks from the first Sunday, so it gives `52` for 31 December 2020 and `00` for 1 January 2021, where `us_week` gives 53 and 1. Local day boundaries need the zone rules, which core jq reads only from the process's `TZ` (page 15).

SQL: a date dimension is `generate_series` over dates with `year`, `quarter`, `dayofweek`, `dayofyear`, `isoyear`, `weekofyear` and `AT TIME ZONE` for the local midnights. The test suite compares `calendar` with DuckDB's values for every day of 2026 and around three New Years.

pandas: `pd.date_range("2020-12-31", "2021-01-04").isocalendar()` gives the same ISO years and weeks (2020-53 four times, then 2021-1), with Monday as day 1 where `calendar` has Sunday as 0. With `tz="America/Detroit"` the dates carry their local midnights (`-05:00` on 7 and 8 March 2026, `-04:00` on the 9th), which is what `start` and `end` hold as epoch seconds.

What the family adds: a date table in jq with both week systems and local day boundaries, without the machine's zone.

### Decisions

- **2026-11-18, spec 20, version 0.4.0.** The calendar carries both ISO and US weeks, as separate columns. No fiscal calendars (4-4-5 included), no holidays and no business hours; filling a report with rows for periods that have no data is a left join of the report to the period list, not a feature of the calendar. `on_calendar` came in the same version, so a report's previous period can be one without rows.
- **Impossible dates are refused by printing the parsed date back** and comparing, because some engines read `2026-02-30` as 2 March. `parse_ts` took the same check in 0.9.0.
- **A day's start is found by guessing and correcting**: local midnight is `$m` minus the zone's offset, and the offset is looked up again at the guess, which keeps the answer right for a zone whose clocks change near midnight.

## _cal_bad/1, _cal_date/1
<!-- code: 7ae2c44b -->

`_cal_date` turns the text `"YYYY-MM-DD"` into the epoch seconds of that day's midnight UTC, and refuses anything that is not a real date. `_cal_bad` is its one error message, with the caller's name in front.

### The example

A good date, an impossible one, the wrong format, and a number:

```jq run
["2026-03-08", "2026-02-30", "08/03/2026", 20260308] | map(try _cal_date("calendar") catch .)
```

The first is midnight UTC of 8 March 2026. The other three are refused with the same message, each quoting its input.

### What happens inside, on the example

Step 1, the pattern test: the input must be a string of four digits, a dash, two digits, a dash, two digits. `"08/03/2026"` and the number stop here.

Step 2: `T00:00:00Z` is appended and jq's `fromdateiso8601` parses it. For the good date:

```jq run
"2026-03-08" + "T00:00:00Z" | fromdateiso8601
```

Step 3, the round trip: the number is printed back as a date and compared with the input. `"2026-02-30"` passes the pattern, and some engines also accept it in step 2 and carry it over to 2 March. Printed back it no longer equals the input, so it is refused. The check, written out for the good date:

```jq run
1772928000 | gmtime | strftime("%Y-%m-%d")
```

### The definition

<!-- definition -->

- `type != "string" or (test(...) | not)` is step 1.
- `try (...) catch null`: an engine that refuses an impossible date in `fromdateiso8601` gives null here; the others give a number. `$e == null or (... != $s)` treats both the same way, which makes the result equal on every engine.
- `($s | _cal_bad($who))`: `_cal_bad` builds its message from its input with `tojson`, so a string is quoted and a number is not.

## _cal_p/0, _cal_iso_weeks/0
<!-- code: b58a7a68 -->

Input: a year. `_cal_iso_weeks` gives the number of ISO weeks in it, 52 or 53. `_cal_p` is the helper it is built from: the weekday of 31 December of the year, with 0 for Sunday.

### The example

```jq run
[2015, 2020, 2021, 2026] | map({year: ., dec31_weekday: _cal_p, iso_weeks: _cal_iso_weeks})
```

2015, 2020 and 2026 end on a Thursday (4) and have 53 weeks. 2021 ends on a Friday (5) and did not start on a Thursday, so it has 52.

### The definition

<!-- definition -->

- `_cal_p` is `(y + y/4 - y/100 + y/400) mod 7`, each division rounded down. One weekday step per year, and one more per leap year.
- An ISO week runs Monday to Sunday and belongs to the year that holds its Thursday. A year has 53 of them when it ends on a Thursday (`_cal_p == 4`) or starts on one, which is the same as the year before ending on a Wednesday (`(. - 1) | _cal_p == 3`).

## _cal_pad2/0
<!-- code: 53704638 -->

A number as text of at least two digits, for `2026-03` and `2026-W09`.

### The example

```jq run
[3, 12] | map(_cal_pad2)
```

### The definition

<!-- definition -->

`"0\(.)"` is string interpolation: the text `0` followed by the input. A number of 10 or more goes through `tostring`.

## _cal_midnight/1
<!-- code: d5b40dfe -->

Input: `$m`, midnight UTC of some date. Output: the moment at which clocks in zone `$z` read that same date at 00:00. `calendar` uses it for a day's `start` and `end`.

### The example

Three days around a clock change. In the zone `America/Detroit`, clocks go forward one hour on 8 March 2026. For each date the run shows when the local day starts, in UTC, and how long it is.

```jq run
tz("America/Detroit") as $z
| ["2026-03-07", "2026-03-08", "2026-03-09"]
| map(_cal_date("x") as $m
      | {date: ., starts_utc: ($m | _cal_midnight($z) | todate),
         hours_long: ((($m + 86400 | _cal_midnight($z)) - ($m | _cal_midnight($z))) / 3600)})
```

8 March starts at 05:00 UTC, on winter time, five hours behind UTC. The next day starts at 04:00 UTC, on summer time. So 8 March is 23 hours long.

### What happens inside, on the example

Local midnight is `$m` minus the zone's offset from UTC. The offset depends on the moment, and the moment is what is being looked for, so the function guesses and then corrects. For 8 March:

```jq run
tz("America/Detroit") as $z | ("2026-03-08" | _cal_date("x")) as $m
| ($m | tz_offset($z)) as $o1 | ($m - $o1) as $guess | ($guess | tz_offset($z)) as $o2
| {m: $m, offset_at_m: $o1, guess: $guess, offset_at_guess: $o2, result: ($m - $o2)}
```

Step 1: the offset in force at `$m` is -18000 seconds (five hours behind), so the guess is `$m` plus 18000. Step 2: the offset in force at the guess is the same, so the result equals the guess.

### The definition

<!-- definition -->

- `($m - ($m | tz_offset($z))) as $e` is the guess. `$m - ($e | tz_offset($z))` is the answer, using the offset at the guess.
- The second step changes the answer only when a clock change falls between `$m` and the guess. In the example the change is at 2 in the morning local time, after local midnight, so the guess is already right. The step keeps the function right for a zone that changes closer to midnight.

## calendar/3, calendar/2
<!-- code: e4ea1195 -->

A date table: one row per day from `$from` to `$to`, both included. It ignores its input. A report joins events to it to get weeks, quarters and day boundaries, the way a SQL warehouse uses a date dimension. The two-argument form is the same in UTC.

### The example

One day in full:

```jq run
calendar("2021-01-01"; "2021-01-01") | .[0]
```

1 January 2021 is a Friday (`weekday` 5, with 0 for Sunday). `iso_year` and `iso_week` say 2020 and 53: ISO weeks run Monday to Sunday, and this week's Thursday is 31 December 2020. `us_week` is 1: US weeks start on Sunday and week 1 is the one that holds 1 January. `start` and `end` are the day's first moment and the next day's, so the day is the interval `[start, end)`.

Five days across that New Year, with the week columns picked out:

```jq run
calendar("2020-12-31"; "2021-01-04") | map({date, weekday, iso_year_week, us_week, year_quarter})
```

Hand check. Friday 1 to Sunday 3 January still belong to 2020-W53; Monday 4 January starts 2021-W01. In US weeks, Sunday 3 January starts week 2.

With a zone, `start` and `end` are local midnights:

```jq run
calendar("2026-03-07"; "2026-03-09"; "America/Detroit") | map({date, start, end, hours: ((.end - .start) / 3600)})
```

Each day ends where the next starts, and 8 March is 23 hours long.

Refused: a `$from` after `$to`, a zone the tables do not have, and anything `_cal_date` refuses.

```jq run
(try calendar("2026-03-09"; "2026-03-07") catch .),
(try calendar("2026-03-07"; "2026-03-09"; "Mars/Base") catch .)
```

### Reading the call

All three arguments are values.

| Argument | In the example | Meaning |
|---|---|---|
| `$from` | `"2026-03-07"` | the first day, as "YYYY-MM-DD" |
| `$to` | `"2026-03-09"` | the last day, included |
| `$zone` | `"America/Detroit"` | a zone name, or the result of `tz(name)`; decides `start` and `end` only |

### What happens inside, on the example

Step 1: both dates go through `_cal_date`, giving `$d0` and `$d1`, and `range` numbers the days from 0. Day `$i` has midnight UTC `$m = $d0 + 86400 * $i`, which is exact because UTC has no clock changes.

Step 2: `$m | gmtime` breaks the moment into year, month, weekday and day of year, and the week numbers are worked out from those. The run shows the intermediate values for three of the five days: `wd` the weekday with Sunday 0, `doy` the day of the year, `dow` the weekday with Monday 1 to Sunday 7, `w` the first ISO week number, `weeks_in_y` from `_cal_iso_weeks`, and `jan1` the weekday of 1 January.

```jq run
["2020-12-31", "2021-01-01", "2021-01-04"]
| map(. as $d | (_cal_date("x") | gmtime) as $g
      | ($g[0] | round) as $y | ($g[6] | round) as $wd | (($g[7] | round) + 1) as $doy
      | (if $wd == 0 then 7 else $wd end) as $dow
      | {date: $d, y: $y, wd: $wd, doy: $doy, dow: $dow, w: ((($doy - $dow + 10) / 7) | floor),
         weeks_in_y: ($y | _cal_iso_weeks), jan1: ((($wd - ($doy - 1)) % 7 + 7) % 7)})
```

Step 3, the ISO week from `w`. For 1 January 2021, `w` is floor((1 - 5 + 10) / 7) = 0. A `w` below 1 means the day belongs to the last week of the year before, and 2020 has 53 weeks: 2020-W53. For 31 December 2020, `w` is floor((366 - 4 + 10) / 7) = 53, which 2020 has, so it stays. A `w` above the year's week count would mean week 1 of the next year.

Step 4, the US week: floor((doy + jan1 - 1) / 7) + 1. For 4 January 2021, floor((4 + 5 - 1) / 7) + 1 = 2.

Step 5: `start` is `_cal_midnight` of `$m` and `end` is `_cal_midnight` of `$m + 86400`.

### The definition

<!-- definition -->

- `$zone | if type == "string" then tz(.) else . end` resolves the zone once, and is where an unknown zone stops.
- `range(0; (($d1 - $d0) / 86400 | round) + 1) as $i` emits the day numbers; one row is built per number.
- The `round`s on the `gmtime` fields are there because some engines return them as floats, and a float would print as `2026.0` inside `"\($y)-..."`. `gmtime` counts months and days of the year from 0, hence the `+ 1`.
- `$w = floor(($doy - $dow + 10) / 7)` is the standard ISO week formula. The `if` after it is step 3.
- `$jan1`: the weekday of 1 January, worked back from this day's weekday and day of year. The double `% 7 + 7) % 7` keeps it from going negative.
- `$q = floor(($mo - 1) / 3) + 1` is the quarter.
- `def calendar($from; $to): calendar($from; $to; "UTC");` is the two-argument form.

## business_calendar/3
<!-- code: 29efc913 -->

`calendar` with a fiscal year and business days. The options are an object, because `calendar`'s own third argument is a zone and a released signature keeps its meaning.

### The example

Seven days across the end of a fiscal year that starts in October, with one holiday (Monday 5 October) and the default weekend (Saturday and Sunday):

```jq run
business_calendar("2026-09-29"; "2026-10-06"; {fiscal_start: 10, holidays: ["2026-10-05"]})
| map([.date, .weekday, .fiscal_year, .fiscal_quarter, .fiscal_month, .is_holiday, .is_business_day])
```

30 September is the last day of fiscal 2026 (month 12 of its fourth quarter); 1 October starts fiscal 2027, month 1 of quarter 1. A fiscal year is named by the calendar year in which it ends, as most companies and the US government do; with `fiscal_start` 1 (the default) it is the calendar year. Saturday 3 and Sunday 4 October are weekend; Monday 5 is a holiday; the rest are business days. Every other field is `calendar`'s: with no options and a zone other than UTC, the rows are the same as `calendar($from; $to; $zone)` plus the five new fields.

Options, all optional: `zone` (a name, default `"UTC"`; the days' `start` and `end` are local midnights), `fiscal_start` (1 to 12), `weekend` (weekday numbers, 0 is Sunday, default `[0, 6]`; a Friday-Saturday weekend is `[5, 6]`) and `holidays` (a list of `"YYYY-MM-DD"`). The library ships no holidays: they differ by country, institution and year, and a table the caller owns can be wrong in ways the library could not know.

### What is refused

```jq run
(try business_calendar("2026-01-01"; "2026-01-02"; {foo: 1}) catch .),
(try business_calendar("2026-01-01"; "2026-01-02"; {fiscal_start: 13}) catch .),
(try business_calendar("2026-01-01"; "2026-01-02"; {holidays: ["2026-02-30"]}) catch .)
```

An unknown option, a start month outside 1 to 12, a weekend that is not weekday numbers, a holiday that is not a real date.

### The definition

<!-- definition -->

- The options are checked first, so that a mistake is not found halfway through the table.
- `$hset` holds the holidays as an object keyed by date, read through `_cal_date`, which refuses an impossible date; a holiday on a weekend stays a holiday.
- The fiscal month is `((month - start + 12) % 12) + 1`; the fiscal year is the calendar year, plus one from the start month on when the start is not January.

## _bc_check/2, business_days_between/3, add_business_days/3
<!-- code: 63c17040 -->

Counting and moving by business days in a calendar made by `business_calendar`.

### The example

```jq run
business_calendar("2026-09-29"; "2026-10-09"; {holidays: ["2026-10-05"]}) as $c
| business_days_between("2026-09-29"; "2026-10-06"; $c),
  business_days_between("2026-10-06"; "2026-09-29"; $c),
  add_business_days("2026-10-02"; 1; $c),
  add_business_days("2026-10-06"; -2; $c),
  add_business_days("2026-10-03"; 0; $c)
```

From 29 September up to, not including, 6 October there are four business days: the 29th, the 30th, 1 and 2 October; the weekend and the holiday are not. Reversed, the count is negative. One business day after Friday 2 October is Tuesday 6 October, since the 3rd and 4th are the weekend and the 5th a holiday. Two business days before the 6th is the 1st. Zero gives the date itself, as the `WORKDAY` function of spreadsheets does, whether or not it is a business day.

### What is refused

```jq run
business_calendar("2026-01-01"; "2026-01-10"; {}) as $c
| (try business_days_between("2026-01-01"; "2026-02-01"; $c) catch .),
  (try add_business_days("2026-01-09"; 5; $c) catch .),
  (try (calendar("2026-01-01"; "2026-01-10") | add_business_days("2026-01-02"; 1; .)) catch .)
```

A date outside the table, a move that runs off its end or start, and a table that was not made by `business_calendar` are errors, each saying what is wrong; the calendar's range is part of the call, so a result is never silently short.

### Beside DuckDB

A table of days with the same rules (`dayofweek` not in the weekend, date not in the holiday list) gives the same counts and dates: the cases compare 4 years of fiscal fields and business-day flags, and counts and moves around Christmas, New Year and a May holiday, with DuckDB.

### The definition

<!-- definition -->

- `_bc_check` takes the calendar, refuses an empty one or one with no `is_business_day`, and checks that the date lies inside it.
- `business_days_between` counts the business days with `from <= date < to`, or the negative of the count the other way; both dates are checked.
- `add_business_days` takes the business days after (or before) the date, in order, and picks the n-th; running out of calendar is the error.
