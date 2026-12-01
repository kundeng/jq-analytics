# Notes from writing the chapters

Behavior of the library found while writing, each with a program that shows it. Nothing here is changed in the library.

## `window` does not check the length of the list a window function returns (chapter 6)

A window function that drops a value gives a list one short. Every later row gets its neighbor's value and the last gets null, with no error. The comment above `window` states that the list must have the same length; nothing enforces it, and chapter 6 tells the reader. A length check would cost one comparison per partition.

```jq
[{id: "a", at: 1, hours: 2}, {id: "b", at: 2, hours: null}, {id: "c", at: 3, hours: 5}]
| window(null; .at; "x"; map(.hours) | nonnull) | map([.id, .hours, .x])
```

```json
[
  ["a", 2, 2],
  ["b", null, 5],
  ["c", 5, null]
]
```

`b` shows 5, which is `c`'s value, and `c` shows null.

## `local_time`, `format_local` and `tz_offset` read null as a moment in 1969 (chapter 3)

The README's rule is "null is unknown", and `time_bucket`, `parse_ts`, `time_between` and `format_duration` give null for null. These three give the zone's wall clock for 0 seconds, with no error, on jq, gojq and jaq: `bsearch(null)` finds a position before the first change, `-2 - $i` becomes -1, and `.o[-1]` is the last offset in the table. The family page says they "expect a number"; a missing opened time reaches them in ordinary use, and chapter 3 warns the reader.

```jq
null | [format_local("America/Detroit"; "%Y-%m-%d %H:%M"), local_time("America/Detroit").date, tz_offset("America/Detroit"), time_bucket("day"; "America/Detroit")]
```

```json
["1969-12-31 19:00", "1969-12-31", -18000, null]
```

## `cast_columns` does not name the column of a bad timestamp (chapter 1)

Its comment says "A value that does not parse is an error naming the column and value", and the family page says it names the column. For `"timestamp"` the message is `parse_ts`' own, with the value and no column; a bad number and a bad boolean do name theirs.

```jq
[{opened: "N/A"}] | (try cast_columns({opened: "timestamp"}) catch .), (try cast_columns({opened: "number"}) catch .)
```

```json
"parse_ts: not a timestamp: \"N/A\""
"cast_columns: opened = \"N/A\" is not a number"
```
