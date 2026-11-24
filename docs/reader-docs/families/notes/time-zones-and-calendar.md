### What it is for

Fourteen definitions that turn a moment (seconds since 1970 UTC) into a local clock reading, a local text, the start of its hour, day, week, month, quarter or year, the elapsed time to another moment in a unit, or a duration to and from text and into numbers per unit. They answer "was this opened during office hours where the office is", "which local day did this happen on", and "how many hours, days or weeks did it take". The calendar table, one row per day, is on page 75.

```jq run
"2026-08-12 13:05:00" | parse_ts | local_time("America/Detroit") | {date, hour, minute, weekday, offset_s}
```

13:05 UTC in August is 09:05 in Detroit, four hours behind; `weekday` 3 is Wednesday, counting from Sunday as 0.

The functions read the zone tables at the top of the file, `tz_rules`, which a script (`tools/gen_tzdata.py`) generates from the tzdata package. For each zone, `t` is the sorted list of moments at which an offset starts, and `o` is the offset, in seconds east of UTC, that starts there. The first `t` of every zone is a very large negative number, so every moment has an entry at or before it. Seven zones are included (UTC, five US zones and Europe/London), 1970 to 2100; a zone is added by adding it to the script's list and regenerating.

The examples use `parse_ts` from the types page to write a moment as text: `"2026-07-15 12:00:00" | parse_ts` is that UTC time as seconds.

### The rules it keeps

- **No hidden state.** No function here reads the machine's own time zone, the locale or the clock, so a result does not depend on where the program runs (README, rule 5).
- **Daylight saving is in the tables.** The offset is looked up at each moment, so a moment after a clock change gets the new offset. In local time a spring day is 23 hours long and an autumn day 25.
- **Weekday 0 is Sunday**, as in jq's `gmtime` and DuckDB's `dayofweek`.
- **Null in, null out** for `hours_between` and `time_between` when either end is missing; they are never rounded and never an error for an unresolved row. `split_duration` of null is null.
- **A day is 86,400 seconds and a week seven of them** in `time_between`, `split_duration`, `parse_duration` and `format_duration`: elapsed time, with no zone and no calendar. The local day, which is 23 or 25 hours long when the clocks change, is `time_bucket`'s. `local_time` and `tz_offset` expect a number.
- **Refuses** an unknown zone name: `tz: zone not in the zone tables: Mars/Olympus`, the same on every engine.
- **Cost:** `tz_rules` is a large literal that jq builds again each time it is mentioned. Passing a name costs about 0.78 ms per call; binding `tz("America/Detroit") as $det` once and passing `$det` costs about 0.024 ms (README, measured on the Python jq package).

### Beside core jq, SQL and pandas

Core jq has `localtime`, `strflocaltime` and `mktime`, which convert with the zone in the process's `TZ` setting. The zone is then a property of the machine, not of the program: one process converts to one zone, and a program run inside another tool's process gets that process's zone. The label is not reliable either. With `TZ=America/Detroit`, `1786539900 | strflocaltime("%Y-%m-%d %H:%M %Z")` prints `2026-08-12 09:05 EDT` on gojq and jaq, and `2026-08-12 09:05 EST` on jq 1.7.1, the winter name on a summer date. The clock fields are right on all three. `local_time("America/Detroit")` and `format_local("America/Detroit"; ...)` name the zone in the program and give the same answer on every engine.

SQL: DuckDB's `timezone('America/Detroit', to_timestamp(e))`, or `ts AT TIME ZONE 'America/Detroit'`, gives the same wall clock (09:05 for the moment above), and `format_local` matches `strftime` over it; the test suite holds DuckDB's answers. `hours_between` is DuckDB's `date_diff('second', a, b) / 3600.0`, and `time_between(a; b; "d")` is `epoch(b - a) / 86400`: neither is `date_diff('day', a, b)`, which counts midnights crossed.

pandas: `pd.Timestamp(e, unit="s", tz="UTC").tz_convert("America/Detroit")` gives `2026-08-12 09:05:00-04:00`. Its `day_of_week` counts from Monday as 0 (2 for this Wednesday), where `local_time` counts from Sunday.

What the family adds to jq is named zones with their rules inside the library file, so a jq program can say "Detroit" the way SQL and pandas can.

### Decisions

- **0.1.0 (2026-11-17).** The zone rules are generated from the IANA database into a block inside `analytics.jq`, not read from the system, so the library is one file and the answer does not depend on the machine. Only the zones that analyses used were included; adding one is a regeneration.
- **`tz` is its own function** because of the cost above: a program converting many rows binds the zone once.
- **0.15.0 (2026-11-19, spec 65).** `format_local` added, from the survey of common jq questions ("a timestamp as readable local text"). It writes `%z` and `%Z` itself before calling `strftime`, which would otherwise print the machine's zone; checked against DuckDB's `strftime` with a time zone across a daylight-saving change.
- **2026-11-23 (spec 123).** `time_between` and `split_duration` added, from the owner's question whether `hours_between` could give weeks, days and minutes (`docs/decisions/2026-11-23-04-time-between-in-other-units.md`). Both measure elapsed time. A count of calendar days in a zone is a different answer and is not built. `format_duration` keeps its output and does not write weeks; `split_duration` gives weeks as a number.

## tz/1
<!-- code: 8379f498 -->

The rules of one zone, looked up by name. A program that converts many rows calls it once and keeps the result.

A zone's rules are an object with two lists of the same length, read position by position:

| key | what it holds | unit |
|---|---|---|
| `t` | the moments at which the zone's offset changes, sorted | seconds since 1970-01-01 UTC, the same number `parse_ts` gives |
| `o` | the offset in force from the moment at the same position until the next one | seconds; negative is behind UTC, so -18000 is five hours behind |

So position `i` says: "from moment `t[i]` on, local time is UTC plus `o[i]` seconds". To find the offset at any moment, find the last `t` at or before it and take the `o` at that position; that is what `tz_offset` below does.

### The example

The smallest zone is UTC: one entry. Its `t` is -1000000000000000, a moment far before any real date, which stands for "from the beginning", and its `o` is 0.

```jq run
tz("UTC")
```

A zone with daylight saving time gets two entries per year, one for each clock change. The tables cover 1970 to 2100, so `America/Detroit` has 255 entries: the first one, for "from the beginning", then a spring and an autumn change for each year from 1973 to 2099 (the tzdata records no clock change in Detroit for 1970 to 1972). The run picks three of them, positions 106 to 108. The output has three lists: `t` and `o` are taken from the zone's rules; `t_as_date` is not in the rules, it is the same three moments of `t` printed as dates by `todate`, so they can be read:

```jq run
tz("America/Detroit") | {t: .t[106:109], t_as_date: (.t[106:109] | map(todate)), o: .o[106:109]}
```

Read the three lists position by position. Position 106: from 2 November 2025 at 06:00 UTC (2 a.m. local, when the clocks go back) the offset is -18000 seconds, five hours behind UTC (Eastern Standard Time). Position 107: from 8 March 2026 it is -14400, four hours behind (Eastern Daylight Time). Position 108: from 1 November 2026 it is -18000 again.

A name that is not in the tables is an error:

```jq run
try tz("Mars/Olympus") catch .
```

### The definition

<!-- definition -->

- `tz_rules[$name]`: the zone's entry in the tables, or null when the name is not a key.
- `// error(...)`: `//` gives its right-hand side when the left is null or false, so a missing zone becomes the error above.
- It is a separate function because `tz_rules` is a large literal that jq builds again each time it is mentioned. `tz("America/Detroit") as $det` builds it once, and `$det` can then be passed to the two functions below, which accept either a name or this object.

## tz_offset/1
<!-- code: 5a4c7e5a -->

The zone's offset from UTC at one moment, in seconds. Add it to the moment to get the local clock.

### The example

Four moments in one zone: mid January, mid July, and the second before and the moment of the 2026 spring change.

```jq run
["2026-01-15 12:00:00", "2026-07-15 12:00:00", "2026-03-08 06:59:59", "2026-03-08 07:00:00"]
| map({utc: ., offset: (parse_ts | tz_offset("America/Detroit"))})
```

Winter is -18000 seconds, five hours behind UTC, and summer is -14400, four hours behind. The change is at 07:00:00 UTC on 8 March, which is 02:00 local: one second before it the winter offset still holds.

### Reading the call

The input is the moment. The argument `$tz` is a value: a zone name, or the object that `tz($name)` returned.

### What happens inside, on the example

For the July moment. Step 1: the moment as seconds, kept as `$e`.

```jq run
"2026-07-15 12:00:00" | parse_ts
```

Step 2, `$tz | if type == "string" then tz(.) else . end`: the name is looked up, which gives the zone's `{t, o}` object shown under `tz` above. From here on the input is that object.

Step 3, `(.t | bsearch($e)) as $i`: a binary search for the moment in the sorted list `t`. `bsearch` returns the position when the value is in the list. When it is not, it returns `-1 - p`, where `p` is the position at which the value would be inserted. The July moment is not a transition, so the result is negative:

```jq run
tz("America/Detroit") | .t | bsearch(1784116800)
```

Step 4, `if $i >= 0 then $i else -2 - $i end`: the insertion position is `-1 - (-109) = 108`, and the entry before it, `-2 - (-109) = 107`, is the latest transition at or before the moment. Its start and the next one's:

```jq run
tz("America/Detroit") | .t[107:109] | map(todate)
```

15 July lies between 8 March and 1 November, so entry 107 is the one in force.

Step 5, `.o[...]`: the offset at that position.

```jq run
tz("America/Detroit") | .o[107]
```

A moment that is a transition is found exactly, and step 4 uses its own position:

```jq run
tz("America/Detroit") | .t | bsearch(1772953200)
```

### The definition

<!-- definition -->

- `. as $e`: the moment, kept under a name, because the next line replaces the input with the zone's rules.
- `$tz | if type == "string" then tz(.) else . end`: step 2. A name is looked up; an object is taken to be the rules already.
- `(.t | bsearch($e)) as $i`: step 3.
- `.o[if $i >= 0 then $i else -2 - $i end]`: steps 4 and 5. The very large negative first `t` guarantees that the position is never below 0.

## local_time/1
<!-- code: c634bf0d -->

The local clock reading of a moment in a zone, as an object with the date, the clock fields and the weekday. It is SQL's `ts AT TIME ZONE 'zone'` with the parts already taken out.

### The example

```jq run
"2026-08-12 13:05:00.5" | parse_ts | local_time("America/Detroit")
```

13:05 UTC in August is 09:05 in that zone, four hours behind. `weekday` 3 is Wednesday, counting from Sunday as 0. The half second is kept in `second`.

### What happens inside, on the example

Step 1, `tz_offset($tz) as $o`: the offset at that moment. The moment itself is the first value here and the offset the second.

```jq run
"2026-08-12 13:05:00.5" | parse_ts | ., tz_offset("America/Detroit")
```

Step 2, `(. + $o) as $l`: the moment plus the offset. Read as if it were UTC, this number shows the local clock.

```jq run
1786539900.5 + -14400 | ., (floor | todate)
```

Step 3, `$l | floor | gmtime`: jq's own breakdown of a whole number of seconds into year, month (0 to 11), day, hour, minute, second, weekday and day of the year.

```jq run
1786525500.5 | floor | gmtime
```

Step 4: the object is built from that array. The month gets 1 added (7 becomes 8, August), and the fraction that `floor` removed is added back to the seconds.

### The definition

<!-- definition -->

- `tz_offset($tz) as $o | (. + $o) as $l | ($l | floor | gmtime) as $g`: steps 1 to 3. `floor` comes first because the fraction is handled separately.
- `date: ($g | strftime("%Y-%m-%d"))`: the local date as text, for grouping by day.
- `month: ($g[1] + 1)`: 1 to 12.
- `second: ($g[5] + ($l - ($l | floor)))`: the whole seconds plus the fraction.
- `offset_s` and `local_epoch` are kept so that a caller can go back to UTC, or compare two local times as numbers.

## format_local/2
<!-- code: 0e7b273d -->

An instant as readable local text: "2026-03-08 03:00" in Detroit rather than the UTC hour. jq's own `strftime` writes UTC, and `localtime` uses the machine's zone, which on a server is rarely the reader's.

### The example

Four instants around the start of daylight saving in Detroit, 2026-03-08 at 02:00 local:

```jq run
[1772946000, 1772949600, 1772953200, 1773043200] | map(format_local("America/Detroit"; "%Y-%m-%d %H:%M %z"))
```

The local clock jumps from 01:00 to 03:00 between the second and third instants, an hour apart in UTC, and the offset changes from `-0500` to `-0400`. DuckDB's `strftime` on `timezone('America/Detroit', ...)` gives the same times.

### The definition

<!-- definition -->

- `tz_offset($tz)` is the offset in seconds at that instant, from the zone tables.
- `$z` writes it as `+HHMM` or `-HHMM`; `%z` in the format is replaced by it and `%Z` by the zone name (or by `$z` when a zone object was passed), before `strftime` sees the format, since `strftime` would print the machine's zone.
- The instant plus the offset, read as UTC by `gmtime`, is the local wall clock, which `strftime` formats.

## hours_between/2
<!-- code: ecb9b38e -->

The hours from one moment to another, with no rounding; null when either is missing. It is SQL's `DATE_DIFF` in hours, kept as a fraction.

### The example

Two requests, each with the moment it was opened. The first was resolved 90 minutes later. The second is still open.

```jq run
[{id: 1, opened: "2026-08-12 13:00:00", resolved: "2026-08-12 14:30:00"}, {id: 2, opened: "2026-08-12 13:00:00", resolved: null}]
| map({id, hours: hours_between(.opened | parse_ts; .resolved | parse_ts)})
```

90 minutes is 1.5 hours. The open request gets null, not an error and not a negative number.

### Reading the call

Both arguments are filters, run on the current input, which here is one row. `;` separates them: jq uses a semicolon between arguments because a comma already means "emit both values".

### The definition

<!-- definition -->

- `(a) as $a | (b) as $b`: each filter is run once and its result named.
- `if $a == null or $b == null then null else ($b - $a) / 3600 end`: null on either side gives null; otherwise the difference in seconds divided by the 3600 seconds of an hour.

## _days_from_civil/3, time_bucket/2
<!-- code: 0486f95b -->

The start of the hour, day, week, month, quarter or year that an instant falls in, in a zone, as an instant. It is what a count per day or per month needs for its key, and it is DST-correct: the day that the clocks go forward is 23 hours long and the day they go back 25, so cutting the text of a date or dividing by 86,400 is wrong on those two days.

### The example

Four instants around the 2026 switches in Detroit, as the start of their day, and as a readable label of that start:

```jq run
[1772953200, 1773039600, 1793511000, 1793514600]
| map(time_bucket("day"; "America/Detroit") | {start: ., label: format_local("America/Detroit"; "%Y-%m-%d %H:%M")})
```

1772953200 is 03:00 EDT on 8 March, the first second after the clocks went forward from 02:00 EST. Its day began at 00:00 EST, which is 05:00 UTC, two hours earlier; the next day starts at 1773028800, 23 hours after, which is why dividing seconds by 86,400 gives the wrong day on this date. 1773039600 is 24 hours after the first instant, 03:00 EDT on 9 March, and its day starts at 00:00 EDT. 1793511000 is 01:30 EDT on 1 November and 1793514600 is 01:30 EST an hour later: the same wall-clock time twice, and the same day start. `week` starts on Monday, as ISO weeks and DuckDB's `date_trunc` do:

```jq run
1773039600 | [time_bucket("week"; "America/Detroit"), time_bucket("month"; "America/Detroit"), time_bucket("quarter"; "America/Detroit"), time_bucket("year"; "America/Detroit")] | map(format_local("America/Detroit"; "%Y-%m-%d"))
```

### What happens inside, on the example

For a day or larger unit the function takes the local wall clock of the instant (`local_time`), builds the local midnight of the start from the date fields, and turns that wall clock back into an instant. The wall clock read as if it were UTC is `L`; the instant `t` satisfies `t + offset(t) = L`. The offset in force at the input is tried first (`t = L - offset`); it holds when the offset at `t` is the same. If not, the day started under the other offset (the day of a switch), and the offset at the first guess is used and checked in the same way. None of the zones in the tables has a midnight that does not exist or exists twice, so a failing check is an error and not a case.

The days since 1970 of a civil date come from `_days_from_civil`, an exact integer formula, because jq's own `mktime` reads the machine's time zone. The hour is the UTC hour: every zone in the tables has an offset of a whole number of hours, so the local hour begins when the UTC hour does.

### What is refused

An unknown unit, an unknown zone, an input that is not a number are errors naming themselves; a null gives null.

### Beside DuckDB

`date_trunc('day', ts)` with the session's time zone gives the same instants for every unit on the test instants. In the hour that repeats when the clocks go back, DuckDB's `date_trunc('hour', ...)` returns the start of the second occurrence, which can be after the instant itself (checked on DuckDB 2.0.0, 2026-11-21: 01:30 EDT gives 01:00 EST); this function returns the start of the occurrence the instant is in. Cases against DuckDB leave those instants out, and one hand-worked case holds them.

### The definition

<!-- definition -->

- `_days_from_civil`: Howard Hinnant's days-from-civil algorithm: years are counted from March so that the leap day is the last day of the year, in 400-year eras of 146,097 days.
- `time_bucket`: the unit is checked first, then the input; `week` subtracts the weekday counted from Monday (`($l.weekday + 6) % 7`); `quarter` rounds the month down to 1, 4, 7 or 10.

## _unit_seconds/0, parse_duration/0, format_duration/1, format_duration/0
<!-- code: e4de9fae -->

Durations as text, in and out. `parse_duration` turns `"1h30m"`, `"90 s"`, `"2d 3h"`, `"250ms"` or an ISO 8601 `"PT1H30M"` into seconds; `format_duration` turns seconds into `"1h 30m"`.

### The example

```jq run
["1h30m", "90 s", "2d 3h", "1.5h", "250ms", "PT1H30M", "P1DT2H", ""] | map(parse_duration),
([5400, 7199, 0, -90, 0.25, 172800, 90061.5] | map(format_duration)),
([5400, 7199, 90061.5] | map(format_duration(3)))
```

The text is read as a count and a unit, `w d h m s ms`, in any number and any order, with the sum taken; `1.5h` is 5,400 s; a week is 7 days and a day 86,400 seconds, with no calendar in it. `format_duration` shows the two largest non-zero units unless told another number; it cuts, it does not round, so 7,199 s (1 h 59 min 59 s) reads `1h 59m`, never `2h`. Zero is `0s`, a negative value starts with `-`, null stays null.

### What is refused

```jq run
("90", "P1M", "P1Y", "PT", "1x", "1h x") | try parse_duration catch .
```

A bare number is not read: its unit would be a guess. Years and months have no fixed length, so the ISO forms with `Y` or a month `M` before the `T` are errors. Anything that does not consist wholly of counts with units is an error quoting the text.

### The definition

<!-- definition -->

- `parse_duration`: the ISO form is read with one regex whose groups are named, through `capture`, because jaq leaves a group that did not match out of `match`'s captures where jq and gojq give it as null; the other form finds each count-and-unit pair with a global `match`, reads each with `capture`, and checks that removing all of them leaves nothing, which is how trailing text is caught. `ms` is listed before `m` and `s` so that it is read whole.
- `format_duration`: the seconds become whole milliseconds (`round`), split by division and remainder into days, hours, minutes, seconds and milliseconds, the zero parts dropped, the first `$units` kept.

## time_between/3
<!-- code: 67501769 -->

The elapsed time from one moment to another as a fraction of a week, a day, an hour, a minute or a second. It is `hours_between` with the unit as an argument: SQL's `epoch(b - a) / 86400` for days.

### The example

Three requests. The first was opened at 23:00 and resolved at 01:00 the next day; the second took two weeks; the third is still open.

```jq run
[{id: 1, opened: "2026-08-12 23:00:00", resolved: "2026-08-13 01:00:00"}, {id: 2, opened: "2026-01-01 00:00:00", resolved: "2026-01-15 00:00:00"}, {id: 3, opened: "2026-08-12 13:00:00", resolved: null}]
| map((.opened | parse_ts) as $a | (.resolved | parse_ts) as $b
      | {id, minutes: time_between($a; $b; "m"), days: (time_between($a; $b; "d") | if . == null then null else round_to(3) end), weeks: time_between($a; $b; "w")})
```

The first request took 120 minutes, which is 0.083 days: a twelfth of a day, although the date changed in between. The second took 14 days, 2 weeks. The open request gets null in every unit.

### Which "days between" this is

"Days between" has three answers, and for the first request they differ:

| Meaning | DuckDB | Answer for 23:00 to 01:00 |
|---|---|---|
| midnights crossed | `date_diff('day', a, b)` | 1 |
| whole days elapsed | `date_sub('day', a, b)` | 0 |
| elapsed time in days | `epoch(b - a) / 86400` | 0.083 |

`time_between` is the third. A day is 86,400 seconds and a week 604,800, whatever the zone and whatever the clocks did in between, so two moments 48 hours apart are 2 days apart even across the weekend a zone changes its clocks. `floor` of the result gives the second answer. The first depends on a zone, since the midnight is a local one; the library has no function for it, and `time_bucket("day"; $tz)` of both moments shows whether they fall on the same local day.

### What is refused

```jq run
(try time_between(0; 60; "ms") catch .), (try time_between(0; 60; "days") catch .), (try time_between("2026-08-12 13:00:00"; 60; "h") catch .)
```

The unit is one of `"w"`, `"d"`, `"h"`, `"m"`, `"s"`, the letters `parse_duration` reads; milliseconds are the `"s"` answer times 1,000. An end that is text has not been through `parse_ts` yet, and the message says which end it is. The unit is checked before the ends, so a wrong unit is an error on a row with a missing end too.

### The definition

<!-- definition -->

- `(a) as $a | (b) as $b`: each filter is run once on the current input and its result named, as in `hours_between`.
- The unit is looked for in the list of five; `index` gives null when it is not there.
- A null end gives null; an end of any other type than a number is an error naming the end and what it is.
- `($b - $a) / _unit_seconds[$unit]`: the difference in seconds divided by the seconds of the unit, from the table `parse_duration` uses.

## split_duration/1, split_duration/0
<!-- code: 6959bf50 -->

A number of seconds as numbers per unit: weeks, days, hours, minutes and seconds, or only the units named. It is the breakdown `format_duration` writes as text, as an object a program can compute with.

### The example

694,861.5 seconds, a negative duration, and the same first value in days, hours and minutes only:

```jq run
(694861.5, -90 | split_duration), (694861.5 | split_duration(["d", "h", "m"]))
```

694,861.5 s is 1 week, 1 day, 1 hour, 1 minute and 1.5 seconds. Every unit is a whole number except the smallest one listed, which keeps what is left as a fraction, so nothing of the input is lost: the fields times their seconds add up to it. With `["d", "h", "m"]` the week goes into the days (8) and the 1.5 seconds become 0.025 of a minute. A negative input gives each part negative or zero: -90 s is -1 minute and -30 seconds, never -2 minutes and +30 seconds.

### What happens inside, on the example

For 694,861.5 with the five units: `floor(694861.5 / 604800)` is 1 week, leaving 90,061.5; 1 day leaves 3,661.5; 1 hour leaves 61.5; 1 minute leaves 1.5; seconds are the last unit, so they take the 1.5 whole. With `["d", "h", "m"]`: 8 days leave 3,661.5, 1 hour leaves 61.5, and minutes, the last, are `61.5 / 60 = 1.025`.

The units are taken largest first whatever the order of the list, and a unit listed twice counts once. A list of one unit is a plain division: `split_duration(["d"])` of 7,200 is `{d: 0.083…}`, the number `time_between(0; 7200; "d")` gives.

### Beside format_duration

```jq run
[5400, 7199, 90061.5, 694861] | map({text: format_duration(4), parts: split_duration(["d", "h", "m", "s"])})
```

The two agree unit by unit on whole seconds. They differ in three ways: `format_duration` drops the zero units and shows the largest two unless told otherwise, where `split_duration` gives every listed unit; `format_duration` writes milliseconds as their own unit, where the fraction stays in the seconds here; and `format_duration` has no weeks, where `split_duration` has them unless the list leaves them out.

### What is refused

```jq run
(try ("1h30m" | split_duration) catch .), (try (90 | split_duration(["d", "ms"])) catch .), (try (90 | split_duration([])) catch .), (null | split_duration)
```

Text is not read: `parse_duration` turns `"1h30m"` into seconds first. The units are the five letters; an empty list, or a value that is not a list, is an error. Null gives null.

### The definition

<!-- definition -->

- The two checks of `$units` come first, then the input: null gives null, anything else that is not a number is an error.
- `$us` is the five units in order of size, keeping those in `$units`; `$us[-1]` is the smallest one listed.
- The `reduce` carries `left`, the seconds not yet given to a unit, starting from the absolute value. For each unit `$n` is `left / $size`, floored unless the unit is the last; the field gets `$n`, negated for a negative input (a zero stays `0`, since `-0` would print as `-0`); `left` loses `$n * $size`.
- The remainder is a subtraction and not `%`, because jq's `%` cuts both sides to whole numbers first and would lose a fraction of a second.
- `split_duration` with no argument passes the five units.
