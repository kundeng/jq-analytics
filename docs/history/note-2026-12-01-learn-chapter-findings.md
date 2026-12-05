# Notes from writing the chapters

Behavior of the library found while writing, each with a program that shows it. Nothing here is changed in the library.

## `window` does not check the length of the list a window function returns (chapter 3)

A window function that drops a value gives a list one short. Every later row gets its neighbor's value and the last gets null, with no error. The comment above `window` states that the list must have the same length; nothing enforces it, and chapter 3 tells the reader. A length check would cost one comparison per partition.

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

## `local_time`, `format_local` and `tz_offset` read null as a moment in 1969 (chapter 7)

The README's rule is "null is unknown", and `time_bucket`, `parse_ts`, `time_between` and `format_duration` give null for null. These three give the zone's wall clock for 0 seconds, with no error, on jq, gojq and jaq: `bsearch(null)` finds a position before the first change, `-2 - $i` becomes -1, and `.o[-1]` is the last offset in the table. The family page says they "expect a number"; a missing opened time reaches them in ordinary use, and chapter 7 warns the reader.

```jq
null | [format_local("America/Detroit"; "%Y-%m-%d %H:%M"), local_time("America/Detroit").date, tz_offset("America/Detroit"), time_bucket("day"; "America/Detroit")]
```

```json
["1969-12-31 19:00", "1969-12-31", -18000, null]
```

## `cast_columns` does not name the column of a bad timestamp (chapter 5)

Its comment says "A value that does not parse is an error naming the column and value", and the family page says it names the column. For `"timestamp"` the message is `parse_ts`' own, with the value and no column; a bad number and a bad boolean do name theirs.

```jq
[{opened: "N/A"}] | (try cast_columns({opened: "timestamp"}) catch .), (try cast_columns({opened: "number"}) catch .)
```

```json
"parse_ts: not a timestamp: \"N/A\""
"cast_columns: opened = \"N/A\" is not a number"
```

## `nodes_from_nested` takes a children field that is nowhere in the tree (chapter 11)

When the second argument names a field that no node has, every node has no children as far as the function can see. The answer is the root alone, with the whole tree still inside it, and no error. A leaf may leave the field out, so a missing field on one node cannot be an error; a field missing on every node could be reported. Given rows that are flat already, it overwrites each row's `parent` with null, also without an error. Chapter 11 tells the reader about the first.

```jq
({id: "P1", reports: [{id: "P2", reports: []}]} | nodes_from_nested(.id; .children)),
([{id: "P1", parent: null}, {id: "P2", parent: "P1"}] | nodes_from_nested(.id; .reports))
```

```json
[
  {"id": "P1", "reports": [{"id": "P2", "reports": []}], "parent": null}
]
[
  {"id": "P1", "parent": null},
  {"id": "P2", "parent": null}
]
```

## `without_filter` accepts a field that is not a filter (chapter 12)

`shift` refuses a field that is not a level of the report. `without_filter` with a misspelled field removes nothing and says nothing, so a share of the total is 1 in every row. It cannot refuse a field that a total row does not filter on, but a field that is in none of the report's levels (not in `.members`) could be refused as `shift` does. Chapter 12 warns the reader.

```jq
[{site: "N"}, {site: "S"}] | rollup(["site"]; {typo: share_of(length; without_filter("Site")), right: share_of(length; without_filter("site"))}), (try rollup(["site"]; {x: measure_with(length; with_filter({Site: "N"}) | shift("Site"; -1))}) catch .)
```

```json
[{"site": "N", "level": "site", "typo": 1, "right": 0.5}, {"site": "S", "level": "site", "typo": 1, "right": 0.5}, {"level": "all", "typo": 1, "right": 1}]
"shift: \"Site\" is not a level of this report; add it to a level or use on_calendar"
```
