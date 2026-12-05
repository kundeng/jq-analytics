---
spec_id: 110-business-calendar
status: CLOSED
closed_as: SHIPPED
since: 2026-11-21
until: null
epic: time
features: [fiscal-calendar, business-days]
supersedes: []
superseded_by: null
depends_on: [95-durations-and-time-buckets]
anchors: [05-shapes, 10-conventions]
---

# 110 Fiscal years and business days

## Requirements

### Scope

The conventions page lists "fiscal calendars and holidays" as not included. `calendar` (0.4.0) gives one row per day with calendar year, quarter, month and week; a report by fiscal year or in working days has to be built from that by hand. Service-desk analysis, the library's first customer, measures in business days and office hours (the README's traced question is office hours in Detroit). No survey item asks for it; the evidence is the library's own scope.

### Requirements

- **R1. `business_calendar($from; $to; $opts)`** (decided 2026-11-21: a new function, not an overload, because `calendar`'s released third argument is a zone name): `calendar`'s rows and, from an options object: `fiscal_start` (month number 1 to 12, default 1) adds `fiscal_year`, `fiscal_quarter` and `fiscal_month` to each row; `holidays` (a list of dates `"YYYY-MM-DD"`) and `weekend` (list of weekday numbers, default `[0, 6]`) add `is_holiday` and `is_business_day`; `zone` is the zone of the day's `start` and `end`. `calendar` is unchanged.
- **R2. `business_days_between($from; $to; $calendar)`**: the number of business days from one date up to, not including, another, from a calendar table; negative when reversed.
- **R3. `add_business_days($date; $n; $calendar)`**: the date `$n` business days later (earlier when negative); a date beyond the table is an error.
- **R4.** Holidays are data the caller supplies; the library ships none (they differ by country, institution and year). Each function: read-out note, README entry, skill row, cases against DuckDB (a generated series with a holiday table).

### Out of scope

Holiday rules (the fourth Thursday of November), lunar calendars, half days, and office hours inside a day (the README case builds that from `local_time`).

## Design

**Why a new function.** `calendar($from; $to; $zone)` is released, with a zone name as its third argument; an options object in the same place would mean two meanings for one name and arity, which the README's rule against changing a name's meaning forbids. `business_calendar` is `calendar` plus the new fields, with the zone as one option.

**Fiscal year naming.** A fiscal year is named by the calendar year in which it ends (US federal fiscal 2027 starts on 1 October 2026), as most companies and the US government do; with a start in January it is the calendar year. A project that names it by the start year can subtract one. The fiscal month is `((month - start + 12) mod 12) + 1`, the quarter `ceil(month / 3)` of that.

**Business days.** A day is a business day when its weekday is not in `weekend` (0 is Sunday) and its date is not in `holidays`. The library ships no holidays: they differ by country, institution and year. A holiday on a weekend is still a holiday (`is_holiday` is true, `is_business_day` false).

**Counting and moving.** Both work from a calendar the caller made with `business_calendar`, so the range the answer is valid for is the table's: a date or a result outside it is an error. `business_days_between($from; $to; $cal)` is the number of business days with `from <= date < to`, negative when reversed. `add_business_days($date; $n; $cal)` is the n-th business day strictly after (or before) the date, and the date itself for zero, as spreadsheets' `WORKDAY` does.

**Worked case.** From 29 September to 6 October 2026 with a holiday on Monday 5 October: business days are the 29th, 30th, 1st and 2nd (the 3rd and 4th are the weekend, the 5th the holiday), so the count is 4 and the reverse is -4. One business day after Friday 2 October is Tuesday 6 October; two before the 6th is the 1st. With an October fiscal start, the 30th is fiscal 2026 month 12 of quarter 4 and 1 October is fiscal 2027 month 1 of quarter 1.


## Tasks

- [x] 1. Design section; fiscal fields (R1). Four years of days (2024 to 2027) with a July fiscal start compared with DuckDB: year, quarter, month.
- [x] 2. Business days (R1 weekend and holidays, R2, R3) with cases. A Friday-Saturday weekend and three holidays against DuckDB over the four years; counts and moves around Christmas, New Year and a May holiday against a DuckDB table of days; the default equal to `calendar`; the zone's 23-hour day; zero and negative moves; eight error cases.
- [x] 3. Read-out notes, README, skill, matrix; version. Two notes on page 75 (twelve definitions there now), README entry with a generated example, a skill row, a matrix row, a section on `docs/guides/90-reference/10-core-jq.md`, the conventions and README limits (no fiscal calendars and holidays, now: holiday lists are the caller's), CHANGELOG, version 0.20.0 (committed, not tagged or pushed).

## Log

- 2026-11-21. Drafted from the conventions page's list of what is not included.
- 2026-11-21. Shipped as 0.20.0: 304 cases, equal on jq 1.7.1, gojq, jaq and the Python package (jq 1.8.2). R1 as drafted would have changed the meaning of `calendar($from; $to; $zone)`; it is a new function, `business_calendar`, and the spec's R1 text is changed to say so.
