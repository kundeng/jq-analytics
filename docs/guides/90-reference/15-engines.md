# Where jq engines differ

The library is tested on jq 1.7.1, jq 1.8.2 (inside the Python `jq` 1.13.0 package), gojq 0.12.20 and jaq 3.1.2, and passes the same cases on all of them (`docs/design/10-conventions.md`). Its functions work around the differences below, so a function answers the same everywhere. A program written by hand meets them directly: this page lists each difference with the program, what every engine printed and what the library does about it.

Every row was run by `tools/engine_differences.py` on 2026-11-21 (macOS; the daylight-saving rows with `TZ=America/Detroit`); `--check docs/guides/90-reference/15-engines.md` repeats the run and compares it with the table. `error` means the engine stopped with an error. An engine's output is compact JSON on one line; several values are separated by a space.

## The table

<!-- table -->
| Case | jq-1.7.1-apple | gojq 0.12.20 | jaq 3.1.2 | jq 1.8.2 (Python package 1.13.0) |
|---|---|---|---|---|
| object key order | `{"b":1,"a":2}` | `{"a":2,"b":1}` | `{"b":1,"a":2}` | `{"b":1,"a":2}` |
| setpath creates an array from null | `["x"]` | `["x"]` | `error` | `["x"]` |
| setpath past the end of an array | `[1,null,null,"x"]` | `[1,null,null,"x"]` | `error` | `[1,null,null,"x"]` |
| `reduce` as an unparenthesised object value | `error` | `{"a":3}` | `{"a":3}` | `{"a":3}` |
| `.a = .b // "none"` | `{"a":null}` | `{"a":null}` | `{"a":"none"}` | `{"a":null}` |
| `IN` defined | `true` | `true` | `error` | `true` |
| `{a: 1} \| .[0]` | `error` | `error` | `null` | `error` |
| `del(.. \| select(...))` with the emptiness test, on emptied containers | `{"a":{},"c":1,"d":[]}` | `{"a":{},"c":1,"d":[]}` | `{"c":1}` | `{"a":{},"c":1,"d":[]}` |
| key order after `del` (jaq #436) | `{"a":1,"c":3,"d":4}` | `{"a":1,"c":3,"d":4}` | `{"a":1,"d":4,"c":3}` | `{"a":1,"c":3,"d":4}` |
| `from_entries` with Name, Key, Value (jaq #478) | `{"a":1,"b":2,"c":3}` | `{"a":1,"b":2,"c":3}` | `{null:null}` | `{"a":1,"b":2,"c":3}` |
| `isnan` of a string (gojq #327) | `[false,false,false,false]` | `[false,false,false,false]` | `[false,false,false,false]` | `[false,false,false,false]` |
| `--slurp` with two files (jaq #377) | `[[1,2],[3]]` | `[[1,2],[3]]` | `[[1,2]] [[3]]` | `[[[1,2],[3]]]` |
| `fromstream` without the closing marker (jq #3479) | `[{"a":1}] []` | `[{"a":1}] []` | `error` | `[{"a":1}] []` |
| `INDEX` defined | `["1"]` | `["1"]` | `error` | `["1"]` |
| `INDEX` on a null key | `{"null":{"id":null}}` | `{"null":{"id":null}}` | `error` | `{"null":{"id":null}}` |
| `fromdateiso8601` with fractional seconds | `error` | `error` | `1772359200.5` | `error` |
| `fromdateiso8601` with a +05:30 offset | `error` | `1772339400` | `1772339400` | `error` |
| `fromdateiso8601` of 30 February | `"2026-03-02T00:00:00Z"` | `"2026-03-02T00:00:00Z"` | `error` | `"2026-03-02T00:00:00Z"` |
| `" 12" \| tonumber` | `12` | `error` | `12` | `error` |
| `strflocaltime` the first second of daylight saving time (TZ=America/Detroit) | `"03:00 -0500 EST"` | `"03:00 -0400 EDT"` | `"03:00 -0400 EDT"` | `"03:00 -0400 EDT"` |
| `strflocaltime("%Z")` in August (TZ=America/Detroit) | `"EST"` | `"EDT"` | `"EDT"` | `"EDT"` |
| `leaf_paths` defined | `error` | `error` | `error` | `error` |
<!-- /table -->

## What each difference means

| Difference | Who differs | Matters when | What the library does |
|---|---|---|---|
| Object keys come out sorted | gojq | the order of fields in an output row, or of keys in an object, is read | no function promises a row's field order; where an order decides a result (`rows_from_map`, the column list `to_csv(null)` infers, `merge_docs`'s added fields) the library sorts, so it is the same everywhere (README, "Rules that hold everywhere") |
| `setpath` will not create an array from null or assign past an array's end | jaq | building nested values from paths | `unflatten_fields` uses its own `_setp`, which makes the array and pads it with nulls |
| `reduce` as an unparenthesised object value is a syntax error | jq 1.7.1 | writing `{a: reduce ...}` | the library writes `{a: (reduce ...)}` everywhere |
| `.a = .b // "none"` assigns null, since `=` binds looser than `//` | jq 1.7.1, jq 1.8.2, gojq (jaq assigns `"none"`) | defaults in assignments | the library parenthesises: `.a = (.b // "none")` |
| `IN`, `INDEX` and `JOIN` are not defined | jaq | membership and keyed lookups | the library defines its own: `join_semi`, `lookup`, `to_map` |
| `INDEX` of a null key | jq, gojq: a key `"null"` (the row is kept under it); jaq: undefined | keying by a field that may be null | joins never match a null key (README rule 3) |
| `{a: 1} \| .[0]` | error on jq, gojq; null on jaq | a typo or a wrong shape | the input checks stop on the wrong shape with a message naming the function |
| `del(.. \| select(...))` with the emptiness test leaves the containers it emptied | jq 1.7.1, jq 1.8.2, gojq (jaq removes them) | cleaning nulls and empties out of nested data | `drop_empty` removes a container it emptied, the same on every engine; for nulls only, `del(.. \| nulls)` is right |
| Key order after `del` | jaq: moves the last key into the removed one's place | the order of fields after a `del` | no function promises field order; the same values come out |
| `from_entries` reads `key` and `value` only | jaq (jq, gojq also read `name`, `Name`, `Key`, `Value`) | entries written with those names | the library always builds entries as `{key, value}` |
| `isnan` of a non-number | all four print `false` in this run (gojq 0.12.19 raised an error: gojq #327) | testing a value of unknown type | the library does not call `isnan` |
| `--slurp` with several files | jaq 3.1.2 prints one array per file; jq and gojq one array of all values (the Python package column of the table is not comparable: the harness passes it the values, not files) | reading several files into one table | not in the library; the README says to read one file or `[inputs]` |
| `fromstream` with and without the closing marker | jq, gojq: the object with the marker, nothing without it; jaq: error on both | streaming parsers | not used |
| `fromdateiso8601` | fractional seconds: jaq only; a `+05:30` offset: gojq and jaq only; 30 February: jq, gojq roll over to 2 March, jaq errors | parsing timestamps | `parse_ts` reads fractions and offsets itself and refuses an impossible date; cases `parse_ts_fraction_and_offsets_equal_on_every_engine` and `hardening_parse_ts_impossible_date` |
| `" 12" \| tonumber` | gojq and the Python package (jq 1.8.2) refuse it; jq 1.7.1 and jaq accept it | text numbers with a space | `cast_columns` checks the text against a number pattern first and refuses it on every engine; case `cast_number_with_a_space_refused_on_every_engine` |
| `strflocaltime` on the first second of daylight saving | jq 1.7.1 prints the winter offset (`03:00 -0500 EST`) | local time of an instant | the library does not use `strflocaltime`: `local_time` and `format_local` read their own zone tables |
| `strflocaltime("%Z")` in August | jq 1.7.1 prints `EST` | the zone's abbreviation | the same |
| `leaf_paths` | undefined on all four | listing leaf paths | `flatten_paths` |

## What the table does not show

- **One difference changed since the first check.** The reduce form that the library's header described as failing on jq 1.7.1 is an object value, not a function argument (the first row of that kind: `{a: reduce ...}`); a reduce as a function argument works.
- **Versions.** jq 1.7.1 is Apple's build. jq 1.8.2 is the one in the Python package; the command-line jq 1.8.2 was not run. gojq is 0.12.20, jaq 3.1.2.
- **Reported, not run again.** jq #3479 (`fromstream` needs end-of-object markers) is documentation, not an engine difference; the row shows the behaviour. gojq #327, jaq #377, #436 and #478 were reported against earlier versions; each row shows what the version here prints.
