---
spec_id: 110-business-calendar
status: DRAFT
closed_as: null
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

- **R1. `calendar($from; $to; $opts)`**: the existing function with an options object: `fiscal_start` (month number 1 to 12, default 1) adds `fiscal_year`, `fiscal_quarter` and `fiscal_month` to each row; `holidays` (a list of dates `"YYYY-MM-DD"`) and `weekend` (list of weekday numbers, default `[0, 6]`) add `is_business_day`. Without options the output is what it is today.
- **R2. `business_days_between($from; $to; $calendar)`**: the number of business days from one date up to, not including, another, from a calendar table; negative when reversed.
- **R3. `add_business_days($date; $n; $calendar)`**: the date `$n` business days later (earlier when negative); a date beyond the table is an error.
- **R4.** Holidays are data the caller supplies; the library ships none (they differ by country, institution and year). Each function: read-out note, README entry, skill row, cases against DuckDB (a generated series with a holiday table).

### Out of scope

Holiday rules (the fourth Thursday of November), lunar calendars, half days, and office hours inside a day (the README case builds that from `local_time`).

## Design

To be written when the spec opens. The one open point is the shape of `$opts`: adding an argument to `calendar` changes a released signature, so the choice between a new function and an overload is made against the compatibility rule in the README (names never change meaning).

## Tasks

- [ ] 1. Design section; fiscal fields (R1).
- [ ] 2. Business days (R1 weekend and holidays, R2, R3) with cases.
- [ ] 3. Read-out notes, README, skill, matrix; version.

## Log

- 2026-11-21. Drafted from the conventions page's list of what is not included.
