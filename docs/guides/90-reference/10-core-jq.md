# Core jq beside the library

Where core jq answers a question well, the library does not add a function; where a function exists, this page shows the nearest core idiom next to it, run on the same data, and says what the function adds. Every block below was run on jq 1.7.1, gojq 0.12.20 and jaq 3.1.2 (`python tools/check_primer.py --library docs/guides/90-reference/10-core-jq.md jq gojq jaq`); the output is the same on all three. Each family's own page (`docs/guides/90-reference/05-families/`) has a section "Beside core jq, SQL and pandas" with more of these.

Each program gives a list of results: first the core idiom (more than one where there are several), then the library's.

## Counting and extremes that skip nulls

Functions: `count_nonnull`, `min_nonnull`.

Core jq: core jq's `length` and `min` count and compare a null as a value; filter the nulls out first and they agree.

```jq
[3, null, 1] | [(map(select(. != null)) | length), count_nonnull, min, min_nonnull]
```

```json
[2,2,null,1]
```

What the library adds: the first and second are equal; core `min` gives null, the library's 1; one name for the null-skipping form.

## Mean and median

Functions: `mean`, `median`.

Core jq: `add / length` after filtering nulls is the mean; a median is a sort and an index, which picks one of the middle two values on an even count.

```jq
[1, 2, 3, 4] | [(sort | .[length / 2 | floor]), median, ((map(select(. != null)) | add) / (map(select(. != null)) | length)), mean]
```

```json
[3,2.5,2.5,2.5]
```

What the library adds: `median` interpolates (2.5); the index idiom gives 3. The mean's two forms are equal.

## Grouping

Functions: `group_agg`.

Core jq: `group_by` then `map`; groups come out sorted by key and each group's key has to be pulled out of its first row.

```jq
[{k: "b", v: 1}, {k: "a", v: 2}, {k: "b", v: 3}] | [(group_by(.k) | map({k: .[0].k, n: length})), group_agg({k}; {n: length})]
```

```json
[[{"k":"a","n":1},{"k":"b","n":2}],[{"k":"b","n":2},{"k":"a","n":1}]]
```

What the library adds: the idiom lists a before b; the library lists groups in order of first appearance, b first, the same on every engine.

## Left join on a key

Functions: `join_left`, `lookup`.

Core jq: an index built with `from_entries` and a lookup per row; a row with no match keeps its fields only, and a repeated key in the index silently keeps the last.

```jq
[{h: "a"}, {h: "z"}] as $l | [{h: "a", site: "N"}] as $r | ($r | map({key: .h, value: .}) | from_entries) as $ix | [($l | map(. + ($ix[.h] // {}))), ($l | join_left($r; .h; .h))]
```

```json
[[{"h":"a","site":"N"},{"h":"z"}],[{"h":"a","site":"N"},{"h":"z"}]]
```

What the library adds: equal here; the library refuses nothing different, but rows match on the key's JSON text, a null key never matches, and a repeated right key multiplies the row (or `lookup` refuses it).

## Keeping rows whose key is in another table

Functions: `join_semi`, `join_anti`.

Core jq: `any` over the other table for each row, which scans it once per row (`IN` does the same and is not defined in jaq).

```jq
[{h: "a"}, {h: "b"}] as $l | [{h: "a"}, {h: "c"}] as $r | [($l | map(. as $x | select($r | any(.h == $x.h)))), ($l | join_semi($r; .h; .h))]
```

```json
[[{"h":"a"}],[{"h":"a"}]]
```

What the library adds: equal; the library builds an index once, so it costs the sum of the sizes, not the product (0.05 s against 4.7 s for 20,000 rows against 2,000 keys).

## One row per array element

Functions: `unnest`.

Core jq: `. as $r | .tags[] | $r + {tag: .}` per row; a row with an empty array drops out, as in `unnest`.

```jq
[{id: 1, tags: ["a", "b"]}, {id: 2, tags: []}] | [(map(. as $r | .tags[] | $r + {tag: .})), unnest(.tags; "tag")]
```

```json
[[{"id":1,"tags":["a","b"],"tag":"a"},{"id":1,"tags":["a","b"],"tag":"b"}],[{"id":1,"tags":["a","b"],"tag":"a"},{"id":1,"tags":["a","b"],"tag":"b"}]]
```

What the library adds: equal; the library also refuses a field that is neither an array nor null and offers `unnest_outer`, which keeps the empty row.

## An object keyed by id as rows

Functions: `rows_from_map`.

Core jq: `to_entries | map({host: .key} + .value)`; the row order is the order the engine keeps the keys in (sorted on gojq, written order on jq and jaq).

```jq
{a: {x: 1}, b: {x: 2}} | [(to_entries | map({host: .key} + .value)), rows_from_map("host")]
```

```json
[[{"host":"a","x":1},{"host":"b","x":2}],[{"host":"a","x":1},{"host":"b","x":2}]]
```

What the library adds: equal for keys written in sorted order; the library sorts, so the order is the same on every engine, and refuses a value that already has the key field.

## CSV out

Functions: `to_csv`, `to_tsv`.

Core jq: `@csv` on an array of cells; the column list is yours to build and a nested cell stops the engine.

```jq
[{a: 1, b: "x"}, {a: 2, b: "y"}] | [(map([.a, .b] | @csv)), [to_csv(["a", "b"])], [to_csv(null)]]
```

```json
[["1,\"x\"","2,\"y\""],["\"a\",\"b\"","1,\"x\"","2,\"y\""],["\"a\",\"b\"","1,\"x\"","2,\"y\""]]
```

What the library adds: `to_csv` writes the header and, with `null`, infers the columns (sorted) and writes nested values as JSON text.

## CSV in

Functions: `from_csv`, `rows_from_arrays`.

Core jq: `split(",")` splits inside quotes.

```jq
"a,b\n1,\"x,y\"\n" | [(split("\n")[1] | split(",")), (from_csv | .[0].b)]
```

```json
[["1","\"x","y\""],"x,y"]
```

What the library adds: the idiom cuts the quoted cell into three; `from_csv` follows RFC 4180 and gives `x,y`.

## Flatten to path names

Functions: `flatten_paths`, `unflatten_fields`.

Core jq: `[paths(scalars)]` joined into names; it drops an empty array, so the result does not round-trip.

```jq
[{a: {b: 1}, c: [2], d: []}] | .[0] as $r | [([$r | paths(scalars) | map(tostring) | join(".")]), (flatten_paths(".") | .[0] | keys)]
```

```json
[["a.b","c.0"],["a.b","c.0","d"]]
```

What the library adds: the library keeps `d` (an empty container is a leaf) and unflattens back to the same rows.

## Drop nulls and empties

Functions: `drop_empty`.

Core jq: `del(.. | nulls)` is the right tool for nulls alone; it leaves `""`, `[]`, `{}` and the containers it emptied.

```jq
{a: null, b: "", c: [], d: {e: null}} | [del(.. | nulls), drop_empty]
```

```json
[{"b":"","c":[],"d":{}},{}]
```

What the library adds: `drop_empty` removes the empty values and the containers they empty.

## Top N per group

Functions: `window` with `row_number`.

Core jq: `group_by` then sort and slice each group; the group order is sorted by key and the rank is not kept.

```jq
[{g: "a", v: 1}, {g: "a", v: 5}, {g: "b", v: 2}] | [(group_by(.g) | map(sort_by(-.v) | .[0])), (window(.g; -.v; "rn"; row_number) | map(select(.rn == 1)))]
```

```json
[[{"g":"a","v":5},{"g":"b","v":2}],[{"g":"a","v":5,"rn":1},{"g":"b","v":2,"rn":1}]]
```

What the library adds: the same rows; the library keeps the rank column and the input order, and `rank_by` handles ties.

## Merging documents

Functions: `merge_docs`.

Core jq: `*` merges objects deeply and replaces an array whole.

```jq
{o: ["a"]} | [(. * {o: ["b"]}), merge_docs({o: ["b"]}; "union")]
```

```json
[{"o":["b"]},{"o":["a","b"]}]
```

What the library adds: `union` (or `concat`) combines the arrays; `replace` is `*`.

## The structure of a document

Functions: `type_outline`.

Core jq: `[.[] | type] | unique` on one level; no recursion and no presence of fields.

```jq
[{a: 1}, {a: "x", b: null}] | [(map(.a | type) | unique), type_outline]
```

```json
[["number","string"],[{"a":"number|string","b?":"null"}]]
```

What the library adds: the outline is recursive, merges the items of arrays and marks fields only some rows have.

## Rows from paged replies

Functions: `rows_from_pages`.

Core jq: `map(.r[])` concatenates the pages and says nothing of a row that appears on two.

```jq
[{r: [{id: 1}, {id: 2}]}, {r: [{id: 2}]}] | [(map(.r[]) | length), (try (rows_from_pages(.r; .id) | length) catch "error: a key on two pages")]
```

```json
[3,"error: a key on two pages"]
```

What the library adds: three rows by the idiom; the library refuses the repeated key, which a moved page boundary produces.

## The day in a zone, and a duration as text

Functions: `time_bucket`.

Core jq: `todate`, `strftime` and `gmtime` work in UTC; `strflocaltime` and `localtime` use the zone of the process, which is a server's, and `strflocaltime` printed the wrong offset on jq 1.7.1 on the first second of daylight saving time (`docs/guides/90-reference/15-engines.md`). The date of an instant in a named zone is not a one-liner.

```jq
1773023400 | [todate[0:10], (time_bucket("day"; "America/Detroit") | format_local("America/Detroit"; "%Y-%m-%d"))]
```

```json
["2026-03-09","2026-03-08"]
```

What the library adds: the first is the UTC date, the second the date in Detroit, where it is still 8 March at 22:30; `time_bucket` also gives the start of the week, month, quarter and year, correct on the days the clocks change.

## Seconds as a duration

Functions: `parse_duration`, `format_duration`.

Core jq: `strftime("%Hh %Mm")` on a number of seconds reads it as a time of day, so it wraps at 24 hours and has no way to read `"1h30m"` back; nothing in core jq reads a duration.

```jq
[5400, 90061] | map([strftime("%Hh %Mm"), format_duration])
```

```json
[["01h 30m","1h 30m"],["01h 01m","1d 1h"]]
```

What the library adds: 90,061 seconds is 1 day 1 hour 1 minute; the idiom prints `01h 01m`. `parse_duration` is the inverse and refuses a bare number, a month or a year.

## Time between two moments in a unit, and a duration as numbers

Functions: `time_between`, `split_duration`.

Core jq: `($b - $a) / 86400` is the elapsed time in days, and it stops with an error on a row whose end is null, as an open request's is. Splitting seconds into days, hours and minutes is a chain of `floor` and `%`, and `%` cuts both sides to whole numbers on jq and gojq, so the half second of 90,061.5 is lost there and kept on jaq.

```jq
[null, 7200] | map([(try ((. - 0) / 86400) catch "error"), time_between(0; .; "d")]), (90061.5 | split_duration(["d", "h", "m", "s"]))
```

```json
[["error",null],[0.08333333333333333,0.08333333333333333]]
{"d":1,"h":1,"m":1,"s":1.5}
```

What the library adds: null for a missing end, the unit by its letter (`"w"`, `"d"`, `"h"`, `"m"`, `"s"`) with an error for any other, and a breakdown that keeps the fraction and is the same on every engine. Both measure elapsed time: a day is 86,400 seconds, so 23:00 to 01:00 is 0.083 days, not one calendar day.

## A trailing window over time, and carrying a value over a gap

Functions: `rolling`, `fill_down`, `fill_up`.

Core jq: no window functions; a trailing window by hand is a filter over the earlier rows for each row (quadratic, and it has to remember to skip the nulls and to include rows with the same time), and carrying a value is a `foreach`.

```jq
[{t: 0, v: 1}, {t: 5, v: null}, {t: 20, v: 10}] | . as $a | [(to_entries | map(.key as $i | [$a[:$i + 1][] | select(.t > $a[$i].t - 10) | .v] | map(select(. != null)) | if length == 0 then null else add / length end)), (window(.t >= 0; .t; "m"; rolling(.t; 10; .v; mean)) | map(.m))]
```

```json
[[1,1,10],[1,1,10]]
```

What the library adds: the same answer without the hand-written filter, the same rules as SQL's `RANGE` frame (peers included, nulls skipped), a refusal of a partition that is not in time order, and `fill_down` with an age limit.

## Checks on a table

Functions: `check_unique`, `check_columns`, `assert_table`.

Core jq: `group_by` and `select` find one rule's violations at a time, with no row numbers and no field.

```jq
[{id: 1, n: 250}, {id: 1, n: 5}] | [(group_by(.id) | map(select(length > 1) | .[0].id)), (map(select(.n > 100))), (check_unique(.id) | map(.key)), (check_columns({n: {max: 100}}) | map({row, rule}))]
```

```json
[[1],[{"id":1,"n":250}],[1],[{"row":1,"rule":"max"}]]
```

What the library adds: the row and the field and the rule of every violation, from one object of rules, in rows a flow can write out; the null key reported; and `assert_table` to stop a flow with a count.

## Cells picked by a predicate: found, reported, replaced

Functions: `check_where`, `check_rows`, `quality_report`, `replace_where`, `one_of`.

Core jq: `select` finds the rows and `|=` replaces the cells, with no row number, field or rule name in the answer; `IN` tests membership and is missing from jaq.

```jq
[{t: "21.5"}, {t: "N/A"}, {}] | [(map(select(.t == "N/A"))), (map(.t |= if . == "N/A" then null else . end)), (check_where("t"; one_of(["N/A"]); "marker")), (replace_where("t"; one_of(["N/A"]); null))]
```

```json
[[{"t":"N/A"}],[{"t":"21.5"},{"t":null},{"t":null}],[{"row":2,"field":"t","rule":"marker","value":"N/A"}],[{"t":"21.5"},{"t":null},{}]]
```

What the library adds: the row, the field and a rule name for every cell found, in rows that `quality_report` groups into one line per field and rule; a replace that leaves a row without the field as it was (the `|=` above gave the third row a `t`); and an error inside the predicate that names the field and the row.

## Business days and the fiscal year

Functions: `business_calendar`, `business_days_between`, `add_business_days`.

Core jq: `strptime`, `mktime` and `gmtime` give the weekday of a date, so a weekend test is a line; the holidays, the count between two dates and "n business days later" are each a loop written by hand, and the fiscal year of a date is arithmetic on the month. The idiom below finds the weekdays of the first nine days of October 2026 and leaves out nothing for the holiday:

```jq
business_calendar("2026-10-01"; "2026-10-09"; {holidays: ["2026-10-05"]}) as $c | [("2026-10-05" | strptime("%Y-%m-%d") | mktime | gmtime | .[6]), ($c | map(select(.is_business_day) | .date)), ([range(1; 10)] | map("2026-10-0\(.)") | map(select((. | strptime("%Y-%m-%d") | mktime | gmtime | .[6]) as $w | $w != 0 and $w != 6)) )]
```

```json
[1,["2026-10-01","2026-10-02","2026-10-06","2026-10-07","2026-10-08","2026-10-09"],["2026-10-01","2026-10-02","2026-10-05","2026-10-06","2026-10-07","2026-10-08","2026-10-09"]]
```

What the library adds: the holiday list is applied (the 5th is gone from the second list and still in the third, the idiom's), the fiscal year, quarter and month come with each day, and counting and moving by business days are functions that refuse a date outside the calendar.

## A rank without gaps, a share so far, buckets, and running extremes

Functions: `dense_rank_by`, `percent_rank_by`, `cume_dist_by`, `ntile`, `running_min`, `running_max`, `running_count`, `first_of`, `last_of`.

Core jq: no window functions. A dense rank by hand is, per group, the number of distinct values at or below the row's; the rows come out grouped and sorted, not in the order they came in. A running maximum is a `foreach` that has to remember to skip nulls.

```jq
[{g: "a", v: 4}, {g: "a", v: 2}, {g: "a", v: 4}, {g: "a", v: 7}] | [(group_by(.g) | map((map(.v) | unique) as $u | sort_by(.v) | map(.v as $v | . + {dr: ([$u[] | select(. <= $v)] | length)})) | add | map([.v, .dr])), (window(.g; .v; "dr"; dense_rank_by(.v)) | map([.v, .dr]))]
```

```json
[[[2,1],[4,2],[4,2],[7,3]],[[4,2],[2,1],[4,2],[7,3]]]
```

What the library adds: the same ranks with the rows left in input order; the largest first by ordering the window with `-.v`; and the other eight with SQL's rules for ties, nulls and buckets that do not divide evenly, each checked against DuckDB.

## Kept on purpose: `flatten_paths` and `unflatten_fields`

Core jq has `[paths(scalars)]`, and for flattening to path names it is most of the answer. It was kept because it does not round-trip: the idiom drops an empty array or object (`d: []` above is missing from its names) and has no inverse, and an AI or a script that flattens to write a CSV and reads it back loses data without an error. The library's pair gives the same rows back (read-out page 65). This decision, asked for in the spec, is recorded in `docs/specs/75-core-jq-and-engines/spec.md`.

## Functions with no one-line core idiom

For these the library is the first answer: core jq has no equivalent, or the equivalent is a program, not a line. The nearest idioms that exist are on each family's page. The list is checked against `src/jq_analytics/analytics.jq`: a public function missing from this page and from the sections above fails `python tools/check_core_jq.py`.

| Family | Public functions |
|---|---|
| math: arrays of numbers | `nonnull`, `sum_nonnull`, `max_nonnull`, `min_by_nonnull`, `max_by_nonnull`, `var_samp`, `var_pop`, `stddev_samp`, `stddev_pop`, `quantile_disc`, `quantile_cont`, `quantiles_disc`, `quantiles_cont`, `round_to` |
| types | `parse_ts`, `cast_columns` |
| time zones and calendar | `tz`, `tz_offset`, `local_time`, `format_local`, `hours_between` |
| several tables at once | `split_by`, `keep_tables`, `shape` |
| joins | `join_on`, `join_inner`, `join_full`, `join_nest`, `join_overlap`, `join_asof` |
| windows | `rank_by`, `lag`, `lead`, `running_sum`, `moving_mean` |
| reshape | `unpivot`, `pivot`, `rename_fields`, `prefix_fields` |
| state machines over time | `state_blocks`, `transitions`, `sessions`, `runs` |
| hierarchies | `tree_paths`, `tree_rollup` |
| graphs | `reachable`, `hops`, `shortest_path`, `topo_order`, `components` |
| measures in a context | `rollup_levels`, `rollup`, `measure`, `measure_with`, `share_of`, `without_filter`, `only_filters`, `with_filter`, `shift`, `on_calendar`, `to_date` |
| shapes in and out | `unnest_outer`, `flatten_fields`, `nodes_from_nested`, `fill_grid`, `to_map`, `nested_from_nodes`, `node_link`, `to_table`, `rows_from_connection`, `resolve_refs`, `rows_from_buckets`, `rows_from_calls` |
| intervals | `intervals_from_events`, `join_within`, `merge_intervals`, `concurrency` |
| calendar | `calendar` |
| event paths: funnels, cohorts, retention | `funnel_steps`, `funnel`, `cohorts`, `retention` |
| distributions, profiles, diffs | `mode`, `value_counts`, `bin_edges`, `histogram`, `corr`, `profile`, `diff_tables`, `diff_docs` |
| approximate matching | `similarity`, `join_fuzzy` |
