---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - src/jq_analytics/analytics.jq@22d1c30
  - docs/design/05-shapes.md@22d1c30
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@22d1c30
checked_by: tools/check_primer.py --library
---

# Case 1: a paged REST reply to a median per group

A REST API of the ServiceNow kind returns a table a page at a time, each page an object with the rows under `result`. This page takes three such pages to an answer, one stage at a time, and shows the table after every stage. The data is made up. Every output below is written by a run of the program above it on three jq engines (`tools/check_primer.py`); nothing is typed in.

## The question

**How long does an incident take to close, typically, in each assignment group, in days; and which incidents were left out of that number, and why?**

"Typically" is the median here: half the incidents closed sooner, half later. One slow incident moves a mean a long way and does not move a median.

## The reply, as returned

The caller asked for the incident table four rows at a time, newest first, and kept each reply. The three replies in one array, in the order they came back:

```jq
# input: tests/fixtures/cases/paged_rest_first_fetch.json
.
```

```json
[
  {
    "result": [
      {"sys_id": "a09", "opened_at": "2026-03-09 08:00:00", "closed_at": "", "priority": "2", "assignment_group": "network", "assigned_to": ""},
      {"sys_id": "a08", "opened_at": "2026-03-06 16:00:00", "closed_at": "2026-03-05 16:00:00", "priority": 2, "assignment_group": "database", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u4", "value": "u4"}},
      {"sys_id": "a07", "opened_at": "2026-03-06 09:00:00", "closed_at": "2026-03-09 09:00:00", "priority": 3, "assignment_group": "desktop", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u3", "value": "u3"}},
      {"sys_id": "a06", "opened_at": "2026-03-05 11:00:00", "closed_at": "2026-03-15 11:00:00", "priority": "1", "assignment_group": "network", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u1", "value": "u1"}}
    ]
  },
  {
    "result": [
      {"sys_id": "a06", "opened_at": "2026-03-05 11:00:00", "closed_at": "2026-03-15 11:00:00", "priority": "1", "assignment_group": "network", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u1", "value": "u1"}},
      {"sys_id": "a05", "opened_at": "2026-03-04 09:00:00", "closed_at": "2026-03-04 21:00:00", "priority": 2, "assignment_group": "database", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u4", "value": "u4"}},
      {"sys_id": "a04", "opened_at": "2026-03-03 14:00:00", "closed_at": "N/A", "priority": "3 - Moderate", "assignment_group": "desktop", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u3", "value": "u3"}},
      {"sys_id": "a03", "opened_at": "2026-03-03 08:00:00", "closed_at": "2026-03-07 08:00:00", "priority": 1, "assignment_group": "network", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u2", "value": "u2"}}
    ]
  },
  {
    "result": [
      {"sys_id": "a02", "opened_at": "2026-03-02 10:30:00", "closed_at": "2026-03-03 10:30:00", "priority": "3", "assignment_group": "desktop", "assigned_to": ""},
      {"sys_id": "a01", "opened_at": "2026-03-02 09:00:00", "closed_at": "2026-03-04 09:00:00", "priority": 2, "assignment_group": "network", "assigned_to": {"link": "https://desk.example/api/now/table/sys_user/u1", "value": "u1"}}
    ]
  }
]
```

Four things in it are ordinary for a reply and wrong for arithmetic:

- `closed_at` is `""` for an incident that is still open, and `"N/A"` in one row that somebody edited by hand.
- `priority` is a number in some rows and text in others, and one of the texts is a display label, `"3 - Moderate"`.
- `assigned_to` is a reference to another record, an object with a link, or `""` when nobody is assigned.
- One row, `a08`, has a close time a day before its open time.

A fifth is easy to miss: `a06` is the last row of page 1 and the first row of page 2.

## Look before unwrapping

`type_outline` replaces every value with its type and merges all the rows of an array into one description, so the mixed fields show up without reading every row:

```jq
# input: tests/fixtures/cases/paged_rest_first_fetch.json
type_outline
```

```json
[
  {"result": [{"assigned_to": {"one of": ["string", {"link": "string", "value": "string"}]}, "assignment_group": "string", "closed_at": "string", "opened_at": "string", "priority": "number|string", "sys_id": "string"}]}
]
```

`priority` is `number|string`. `assigned_to` is `one of` a string or an object. Both times are strings. Nothing in the outline says the pages overlap; the unwrap finds that.

## The answer this page builds toward

<!-- output: whole -->
```json
{
  "by_group": [
    {"group": "network", "incidents": 4, "measured": 3, "median_days": 4},
    {"group": "desktop", "incidents": 4, "measured": 2, "median_days": 2},
    {"group": "database", "incidents": 2, "measured": 1, "median_days": 0.5}
  ],
  "left_out": [
    {"rule": "closed before opened", "count": 1, "rows": [8]},
    {"rule": "no close time", "count": 3, "rows": [4, 9, 10]}
  ]
}
```

`by_group` has one row per group: how many incidents it has, how many of them have a usable time to close, and the median of those in days. `left_out` says which rows have no usable time and why, by row number in the unwrapped table: three have no close time, one closed before it opened. 3 + 1 is the 4 that separate `incidents` from `measured` across the groups.

## A hand check

The ten incidents, with the days from open to close worked out on paper (a09 and a10 are still open, a04 has the marker `N/A`, a08 is the bad row):

| sys_id | group | opened | closed | days |
|---|---|---|---|---|
| a01 | network | 03-02 09:00 | 03-04 09:00 | 2 |
| a02 | desktop | 03-02 10:30 | 03-03 10:30 | 1 |
| a03 | network | 03-03 08:00 | 03-07 08:00 | 4 |
| a04 | desktop | 03-03 14:00 | N/A | none |
| a05 | database | 03-04 09:00 | 03-04 21:00 | 0.5 |
| a06 | network | 03-05 11:00 | 03-15 11:00 | 10 |
| a07 | desktop | 03-06 09:00 | 03-09 09:00 | 3 |
| a08 | database | 03-06 16:00 | 03-05 16:00 | -1, not usable |
| a09 | network | 03-09 08:00 | (open) | none |
| a10 | desktop | 03-16 10:02 | (open) | none |

- network: 2, 4, 10. The middle value is 4.
- desktop: 1, 3. Two values, so the median is halfway between them: 2.
- database: 0.5 alone. The median is 0.5.

The reply above holds only nine of these ten. Stage 2 explains where a10 was.

## The program, stage by stage

```mermaid
flowchart LR
  A["3 page replies"] --> B["2. unwrap<br/>rows_from_pages"]
  B --> C["3. check<br/>check_where, check_rows,<br/>quality_report"]
  B --> D["4. replace<br/>replace_where"]
  D --> E["5. type<br/>cast_columns"]
  E --> F["6. measure<br/>time_between"]
  F --> G["7. answer<br/>group_agg, median"]
  C --> H["left out, and why"]
  G --> I["the answer"]
  H --> I
```

Stage 1 was the outline. The check (stage 3) reads the table and changes nothing; its report becomes the second half of the answer.

### Stage 2: unwrap the pages into one table

`rows_from_pages(rows; key)` takes the array of page replies. `rows` says where one page keeps its rows, `key` what makes a row the same row. On the reply above it stops:

```jq
# input: tests/fixtures/cases/paged_rest_first_fetch.json
try rows_from_pages(.result; .sys_id) catch .
```

```json
"rows_from_pages: the key \"a06\" is on page 1 and again on page 2; the pages overlap, or a row moved between the calls"
```

The error is the useful result. Offset paging asks for "rows 5 to 8 of whatever the table holds now". A new incident, a10, was created between the first call and the second; it went to the top of the newest-first list and pushed every other row down one place. So a06, the last row of page 1, is also the first row of page 2, and a10 is on no page at all. Counting shows the first half of that and cannot show the second:

```jq
# input: tests/fixtures/cases/paged_rest_first_fetch.json
[.[].result[].sys_id] | {rows: length, distinct: (unique | length)}
```

```json
{"rows": 10, "distinct": 9}
```

Dropping the repeat would leave nine incidents and hide that one is missing. The repair is in the fetch, which is the caller's: ask again in an order that new rows cannot disturb (here, by `sys_id`), and compare the row count with the total the API reports. The second fetch is `tests/fixtures/cases/paged_rest.json`, and the rest of the page reads it. It unwraps without complaint, and has ten rows:

```jq
# input: tests/fixtures/cases/paged_rest.json
# name: unwrap
rows_from_pages(.result; .sys_id)
| map({sys_id, opened_at, closed_at, priority, group: .assignment_group})
```

```json
[
  {"sys_id": "a01", "opened_at": "2026-03-02 09:00:00", "closed_at": "2026-03-04 09:00:00", "priority": 2, "group": "network"},
  {"sys_id": "a02", "opened_at": "2026-03-02 10:30:00", "closed_at": "2026-03-03 10:30:00", "priority": "3", "group": "desktop"},
  {"sys_id": "a03", "opened_at": "2026-03-03 08:00:00", "closed_at": "2026-03-07 08:00:00", "priority": 1, "group": "network"},
  {"sys_id": "a04", "opened_at": "2026-03-03 14:00:00", "closed_at": "N/A", "priority": "3 - Moderate", "group": "desktop"},
  {"sys_id": "a05", "opened_at": "2026-03-04 09:00:00", "closed_at": "2026-03-04 21:00:00", "priority": 2, "group": "database"},
  {"sys_id": "a06", "opened_at": "2026-03-05 11:00:00", "closed_at": "2026-03-15 11:00:00", "priority": "1", "group": "network"},
  {"sys_id": "a07", "opened_at": "2026-03-06 09:00:00", "closed_at": "2026-03-09 09:00:00", "priority": 3, "group": "desktop"},
  {"sys_id": "a08", "opened_at": "2026-03-06 16:00:00", "closed_at": "2026-03-05 16:00:00", "priority": 2, "group": "database"},
  {"sys_id": "a09", "opened_at": "2026-03-09 08:00:00", "closed_at": "", "priority": "2", "group": "network"},
  {"sys_id": "a10", "opened_at": "2026-03-16 10:02:11", "closed_at": "", "priority": 4, "group": "desktop"}
]
```

- `rows_from_pages(.result; .sys_id)`: the rows of every page, in page order, each `sys_id` seen once.
- `map({...})`: plain jq, keeping the five fields the question needs. `assigned_to` is not one of them, so its two forms never have to be reconciled.

### Stage 3: check, before changing anything

A check lists the cells a rule picks and leaves the table as it was. Three rules, one per thing the outline and the reply suggested:

```jq
# after: unwrap
check_where("closed_at"; one_of(["N/A", ""]); "no close time")
+ check_where("priority"; type != "number"; "priority is text")
+ check_rows((.closed_at | one_of(["N/A", ""]) | not) and .closed_at < .opened_at; "closed before opened")
| quality_report
```

```json
[
  {"field": null, "rule": "closed before opened", "count": 1, "distinct": 1, "values": [{"sys_id": "a08", "opened_at": "2026-03-06 16:00:00", "closed_at": "2026-03-05 16:00:00", "priority": 2, "group": "database"}], "rows": [8]},
  {"field": "closed_at", "rule": "no close time", "count": 3, "distinct": 2, "values": ["", "N/A"], "rows": [4, 9, 10]},
  {"field": "priority", "rule": "priority is text", "count": 4, "distinct": 4, "values": ["1", "2", "3 - Moderate", "3"], "rows": [2, 4, 6, 9]}
]
```

- `check_where(field; predicate; rule)`: the predicate runs on each cell of the field; the cells it picks come back as rows `{row, field, rule, value}`. `one_of(["N/A", ""])` is true for exactly those two values.
- `check_rows(predicate; rule)`: the same for a rule that needs two fields of a row. Both times are text in one format, year first, so text order is time order and `<` compares them correctly before they are parsed.
- `+` joins the three lists; `quality_report` groups them into one row per field and rule, with the count, the distinct values and the row numbers.

Read the report as a list of decisions to make. `closed_at`: two markers mean "no close time", in rows 4, 9 and 10. `priority`: four cells are text, and one of the four values, `"3 - Moderate"`, will not parse as a number. Row 8 closed before it opened, and no rule can say which of its two times is wrong.

### Stage 4: replace the markers

```jq
# after: unwrap
# name: replaced
replace_where("closed_at"; one_of(["N/A", ""]); null)
| replace_where("priority"; type == "string"; split(" ")[0])
```

```json
[
  {"sys_id": "a01", "opened_at": "2026-03-02 09:00:00", "closed_at": "2026-03-04 09:00:00", "priority": 2, "group": "network"},
  {"sys_id": "a02", "opened_at": "2026-03-02 10:30:00", "closed_at": "2026-03-03 10:30:00", "priority": "3", "group": "desktop"},
  {"sys_id": "a03", "opened_at": "2026-03-03 08:00:00", "closed_at": "2026-03-07 08:00:00", "priority": 1, "group": "network"},
  {"sys_id": "a04", "opened_at": "2026-03-03 14:00:00", "closed_at": null, "priority": "3", "group": "desktop"},
  {"sys_id": "a05", "opened_at": "2026-03-04 09:00:00", "closed_at": "2026-03-04 21:00:00", "priority": 2, "group": "database"},
  {"sys_id": "a06", "opened_at": "2026-03-05 11:00:00", "closed_at": "2026-03-15 11:00:00", "priority": "1", "group": "network"},
  {"sys_id": "a07", "opened_at": "2026-03-06 09:00:00", "closed_at": "2026-03-09 09:00:00", "priority": 3, "group": "desktop"},
  {"sys_id": "a08", "opened_at": "2026-03-06 16:00:00", "closed_at": "2026-03-05 16:00:00", "priority": 2, "group": "database"},
  {"sys_id": "a09", "opened_at": "2026-03-09 08:00:00", "closed_at": null, "priority": "2", "group": "network"},
  {"sys_id": "a10", "opened_at": "2026-03-16 10:02:11", "closed_at": null, "priority": 4, "group": "desktop"}
]
```

- First line: the cells of `closed_at` that the predicate picks become `null`. The predicate is the one the check used, so the report above is the list of what this changes.
- Second line: the third argument can compute from the old value. `split(" ")[0]` keeps the text before the first space, so `"3 - Moderate"` becomes `"3"` and `"1"` stays `"1"`.

Nothing else moved: the same ten rows in the same order.

### Stage 5: give the columns their types

```jq
# after: replaced
# name: typed
cast_columns({opened_at: "timestamp", closed_at: "timestamp", priority: "number"})
```

```json
[
  {"sys_id": "a01", "opened_at": 1772442000, "closed_at": 1772614800, "priority": 2, "group": "network"},
  {"sys_id": "a02", "opened_at": 1772447400, "closed_at": 1772533800, "priority": 3, "group": "desktop"},
  {"sys_id": "a03", "opened_at": 1772524800, "closed_at": 1772870400, "priority": 1, "group": "network"},
  {"sys_id": "a04", "opened_at": 1772546400, "closed_at": null, "priority": 3, "group": "desktop"},
  {"sys_id": "a05", "opened_at": 1772614800, "closed_at": 1772658000, "priority": 2, "group": "database"},
  {"sys_id": "a06", "opened_at": 1772708400, "closed_at": 1773572400, "priority": 1, "group": "network"},
  {"sys_id": "a07", "opened_at": 1772787600, "closed_at": 1773046800, "priority": 3, "group": "desktop"},
  {"sys_id": "a08", "opened_at": 1772812800, "closed_at": 1772726400, "priority": 2, "group": "database"},
  {"sys_id": "a09", "opened_at": 1773043200, "closed_at": null, "priority": 2, "group": "network"},
  {"sys_id": "a10", "opened_at": 1773655331, "closed_at": null, "priority": 4, "group": "desktop"}
]
```

A timestamp becomes seconds since 1970-01-01 UTC, which is what subtraction needs; text with no offset is read as UTC. `priority` is a number in every row. `null` stays `null`.

`cast_columns` refuses a value it cannot parse instead of turning it into `null`. Run on the table of stage 2, before the replace, it names the cell:

```jq
# after: unwrap
try cast_columns({opened_at: "timestamp", closed_at: "timestamp", priority: "number"}) catch .
```

```json
"parse_ts: not a timestamp: \"N/A\""
```

That refusal is why stage 4 exists as a written step: the program says which values mean "missing", and a marker nobody listed stops the run.

### Stage 6: measure

```jq
# after: typed
# name: measured
map(.days = time_between(.opened_at; .closed_at; "d"))
| replace_where("days"; . != null and . < 0; null)
```

```json
[
  {"sys_id": "a01", "opened_at": 1772442000, "closed_at": 1772614800, "priority": 2, "group": "network", "days": 2},
  {"sys_id": "a02", "opened_at": 1772447400, "closed_at": 1772533800, "priority": 3, "group": "desktop", "days": 1},
  {"sys_id": "a03", "opened_at": 1772524800, "closed_at": 1772870400, "priority": 1, "group": "network", "days": 4},
  {"sys_id": "a04", "opened_at": 1772546400, "closed_at": null, "priority": 3, "group": "desktop", "days": null},
  {"sys_id": "a05", "opened_at": 1772614800, "closed_at": 1772658000, "priority": 2, "group": "database", "days": 0.5},
  {"sys_id": "a06", "opened_at": 1772708400, "closed_at": 1773572400, "priority": 1, "group": "network", "days": 10},
  {"sys_id": "a07", "opened_at": 1772787600, "closed_at": 1773046800, "priority": 3, "group": "desktop", "days": 3},
  {"sys_id": "a08", "opened_at": 1772812800, "closed_at": 1772726400, "priority": 2, "group": "database", "days": null},
  {"sys_id": "a09", "opened_at": 1773043200, "closed_at": null, "priority": 2, "group": "network", "days": null},
  {"sys_id": "a10", "opened_at": 1773655331, "closed_at": null, "priority": 4, "group": "desktop", "days": null}
]
```

- `time_between(a; b; "d")`: the elapsed time from `a` to `b` in days of 86,400 seconds, as a fraction, and `null` when either end is `null`. An open incident gets `null`, not zero.
- `replace_where("days"; ...)`: a08's -1 becomes `null`. The row stays in the table and is counted as an incident; it has no usable duration, and stage 3 has already recorded why.

### Stage 7: the answer per group

```jq
# after: measured
group_agg({group};
  (map(.days)) as $days
  | {incidents: length, measured: ($days | count_nonnull), median_days: ($days | median)})
```

```json
[
  {"group": "network", "incidents": 4, "measured": 3, "median_days": 4},
  {"group": "desktop", "incidents": 4, "measured": 2, "median_days": 2},
  {"group": "database", "incidents": 2, "measured": 1, "median_days": 0.5}
]
```

- `group_agg(key; aggregate)`: one output row per distinct key, in order of first appearance. The key `{group}` is an object, so its field is merged into the output row.
- Inside the aggregate the input is one group's rows. `map(.days)` is that group's list of durations, nulls included.
- `length` counts rows; `count_nonnull` counts the durations that exist; `median` skips nulls and takes the value halfway between the two middle ones when the count is even.

The three medians are the ones from the hand check: 4, 2 and 0.5.

## What plain jq does with this reply

The program most people write first flattens the pages, drops the rows whose close time does not look like a date, and averages:

```jq
# input: tests/fixtures/cases/paged_rest_first_fetch.json
def epoch: sub(" "; "T") + "Z" | fromdate;
[.[].result[]]
| map(select(.closed_at | test("^[0-9]")))
| group_by(.assignment_group)
| map({group: .[0].assignment_group, typical_days: (map(((.closed_at | epoch) - (.opened_at | epoch)) / 86400) | add / length)})
```

```json
[
  {"group": "database", "typical_days": -0.25},
  {"group": "desktop", "typical_days": 2},
  {"group": "network", "typical_days": 6.5}
]
```

It runs and prints three numbers, and each is wrong in a way the output does not show:

| Group | Printed | Right | What happened |
|---|---|---|---|
| network | 6.5 | 4 | a06, the 10-day incident, is on two pages and counted twice; and the mean of 2, 4, 10, 10 is pulled up by it |
| desktop | 2 | 2 | right by luck: the mean and the median of two values are the same number |
| database | -0.25 | 0.5 | a08's -1 day went into the mean |

It also says nothing about the four incidents with no usable time, and never knew about a10.

A second mistake waits in `priority`. jq orders every number before every string, so a comparison with a number is false for text, silently. Counting the incidents of priority 1 or 2 on the untyped table and on the typed one:

```jq
# after: unwrap
map(select(.priority <= 2)) | length
```

```json
4
```

```jq
# after: typed
map(select(.priority <= 2)) | length
```

```json
6
```

The two that went missing are a06 (`"1"`) and a09 (`"2"`).

## The whole program

```jq
# input: tests/fixtures/cases/paged_rest.json
# name: whole
rows_from_pages(.result; .sys_id)
| map({sys_id, opened_at, closed_at, priority, group: .assignment_group}) as $rows
| ($rows
   | check_where("closed_at"; one_of(["N/A", ""]); "no close time")
     + check_rows((.closed_at | one_of(["N/A", ""]) | not) and .closed_at < .opened_at; "closed before opened")
   | quality_report) as $report
| $rows
| replace_where("closed_at"; one_of(["N/A", ""]); null)
| replace_where("priority"; type == "string"; split(" ")[0])
| cast_columns({opened_at: "timestamp", closed_at: "timestamp", priority: "number"})
| map(.days = time_between(.opened_at; .closed_at; "d"))
| replace_where("days"; . != null and . < 0; null)
| {by_group: group_agg({group};
     (map(.days)) as $days
     | {incidents: length, measured: ($days | count_nonnull), median_days: ($days | median)}),
   left_out: ($report | map({rule, count, rows}))}
```

```json
{
  "by_group": [
    {"group": "network", "incidents": 4, "measured": 3, "median_days": 4},
    {"group": "desktop", "incidents": 4, "measured": 2, "median_days": 2},
    {"group": "database", "incidents": 2, "measured": 1, "median_days": 0.5}
  ],
  "left_out": [
    {"rule": "closed before opened", "count": 1, "rows": [8]},
    {"rule": "no close time", "count": 3, "rows": [4, 9, 10]}
  ]
}
```

To run it yourself, from the repository root: `jq -L src/jq_analytics 'include "analytics"; <the program>' tests/fixtures/cases/paged_rest.json`.

The same answer is computed in SQL by `tests/sql/case_paged_rest.sql`, and the test run compares the two on five engines (case `case_paged_rest` in `tests/cases.json`).

## What this page does not cover

- **Making the calls.** Following the next-page link, the order to ask in, retries and the API's own row total are the caller's. The library starts from the replies.
- **Which time of a08 is wrong.** The check reports the row; a person or the source system decides.
- **Time zones.** The times here have no offset and are read as UTC, which is how this kind of API stores them. A question about local working hours needs `tz` and `local_time` (chapter 7 of the tutorial).

## The functions used

| Function | What it did here | How it is written | Tutorial chapter |
|---|---|---|---|
| `type_outline` | showed the mixed types before any unwrap | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_outline-type_outline) | 2 |
| `rows_from_pages` | one table from three pages; refused the overlapping fetch | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#rows_from_pages) | 2 |
| `check_where`, `check_rows` | listed the cells and rows each rule picks | [types](../90-reference/05-families/10-types.md#check_where), [types](../90-reference/05-families/10-types.md#check_rows) | 1 |
| `one_of` | the predicate "is one of these values" | [types](../90-reference/05-families/10-types.md#one_of) | 1 |
| `quality_report` | one row per field and rule | [types](../90-reference/05-families/10-types.md#_json_text-quality_report) | 1 |
| `replace_where` | markers to `null`, a label to its number, a negative duration to `null` | [types](../90-reference/05-families/10-types.md#replace_where) | 1 |
| `cast_columns` | text to timestamps and numbers; refused `N/A` | [types](../90-reference/05-families/10-types.md#cast_columns) | 1 |
| `time_between` | days from open to close | [time zones and calendar](../90-reference/05-families/15-time-zones-and-calendar.md#time_between) | 1 |
| `group_agg` | one row per group | [grouping](../90-reference/05-families/20-grouping.md#group_agg) | 4 |
| `count_nonnull`, `median` | the durations that exist, and their middle | [math](../90-reference/05-families/05-math.md#nonnull-count_nonnull-sum_nonnull-mean), [math](../90-reference/05-families/05-math.md#quantile_disc-quantile_cont-median-quantiles_disc-quantiles_cont) | 1, 4 |

The chapters are those of the [tutorial outline](../../steering/tutorial-outline.md). The other cases are listed in the [index](index.md).
