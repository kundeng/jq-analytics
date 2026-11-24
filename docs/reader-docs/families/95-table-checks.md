---
audience: readers of the library's code, and contributors
status: published
written_from:
  - src/jq_analytics/analytics.jq@a6454d2
  - docs/reader-docs/families/notes/table-checks.md@c739eb6
generated_by: tools/readout.py
---

# Table checks

Generated from `src/jq_analytics/analytics.jq` and `docs/reader-docs/families/notes/table-checks.md`. Do not edit.

## Design

### What it is for

Four definitions that state what a table must look like and give the violations as rows. Every other function stops on a value it cannot use, one row at a time; these check the table before the analysis, and say all that is wrong, not the first thing. They answer "does any key repeat", "does every row have a number in `n` between 0 and 100", "which rows have no code or a code that is not on the list", and, in a flow that must not go on with a bad table, "stop here and say what is wrong".

```jq
[{id: 1, n: 5, c: "x"}, {id: 1, n: 250, c: "q"}, {id: 2, n: null}]
| check_unique(.id), check_columns({n: {type: "number", nullable: false, max: 100}, c: {required: true, in: ["x", "y"]}})
```

```json
[{"key":1,"count":2,"rows":[1,2]}]
[{"row":2,"field":"c","rule":"in","value":"q"},{"row":2,"field":"n","rule":"max","value":250},{"row":3,"field":"c","rule":"required","value":null},{"row":3,"field":"n","rule":"nullable","value":null}]
```

The key 1 is on rows 1 and 2. The second row's `n` is over the maximum and its `c` is not on the list; the third row's `n` is null where null is refused and it has no `c`. Each violation is a row `{row, field, rule, value}`, so that a flow can write them to a file and a person can read them; an empty list means the table passes.

```mermaid
flowchart LR
  T[table] --> U["check_unique(key)"]
  T --> C["check_columns(spec)"]
  U --> V[violation rows]
  C --> V
  V --> A["assert_table(checks)"]
  A -->|none| T2[the table, unchanged]
  A -->|any| E[error: the count and the first three]
```

`profile` describes a table (what is present, missing, empty, of which type, per column); `check_columns` judges it against rules you state. The two do not overlap: describe first, then write the rules.

For a rule the seven of `check_columns` cannot state (a marker for "missing" such as `N/A` or `9999`, a rule across two fields), `check_where` and `check_rows` on the [Types](10-types.md) page take any jq filter as the rule and give the same violation rows; `quality_report` there turns violation rows from all of these checks into one line per field and rule.

### The rules it keeps

- **Violations are rows, never an error**, except `assert_table`, whose job is to stop. A check returns everything wrong, in row order and then field-name order (sorted, so that every engine lists them alike).
- **A null value is judged by `nullable` alone, and a missing field by `required` alone.** A field that is absent is not also reported as null, and a null is not also reported as the wrong type. `nullable: false` means a null is a violation; without it a null passes.
- **Values are checked as they are.** The string `"5"` is not a number: `cast_columns` is the function that answers that, and the check says so. `false` and `0` are values.
- **A key that is null is always reported by `check_unique`**, as one group, even when only one row has it: a null key never matches in a join, which is how rows are lost.
- **Unknown rules are refused.** A rule that is not one of `type`, `required`, `nullable`, `min`, `max`, `in`, `pattern`, a type that is not one of the five, and an `in` that is not a list are errors naming the field.
- Keys are compared by their JSON text, as everywhere in the library: `1` and `"1"` are different keys.

### Beside core jq, SQL and pandas

Core jq has `select` and `any`: `map(select(.n > 100))` finds one rule's violations and nothing says which row or field; `group_by(.id) | map(select(length > 1))` finds repeated keys, without row numbers and without the null group. A JSON Schema check is a separate tool (`ajv`, `check-jsonschema`) and its output is a validator's report, not rows.

SQL states these as constraints (`UNIQUE`, `NOT NULL`, `CHECK (n BETWEEN 0 AND 100)`) that refuse the insert or fail the load, one error at a time; `SELECT id, count(*) ... HAVING count(*) > 1` is the nearest query to `check_unique`. pandas has `df.duplicated`, `df.isna` and `Series.between`, each returning a mask per rule; a check across all rules at once is written by hand, or with a package such as pandera, whose schema is a Python object. Here the rules are a JSON object and the answer is a table, the same shape as the data it checks.

### Decisions

- **2026-11-21, spec 105.** Not JSON Schema: no `$ref`, `oneOf` or nested object rules. A flat table with a field-by-field spec covers the questions this library is asked, and JSON Schema's own tools exist. The spec is an object, not a function per rule, so that it can be kept in a file beside the data.
- **2026-11-21.** `check_*` return rows and only `assert_table` raises, so that a flow can write the violations out instead of stopping at the first.
- **2026-11-21.** Cross-table references are not a rule here: a foreign key check is `join_anti`, which already exists.

## The functions

In the order of the file:

| Function | Whose | What it is for |
|---|---|---|
| `check_unique` | Public function | The rows whose key is shared with another row, one result row per key: the key, how many rows have it, and their numbers (1-based, in the table's order) |
| `_check_rules`, `check_columns` | Public functions and internal helpers | A table's violations of the rules given for its fields, as rows `{row, field, rule, value}` |
| `_sorted_text`, `assert_table` | Public functions and internal helpers | The table, unchanged, when no check finds anything; otherwise an error with the count and the first three violations |

---

## check_unique

**Public function** · `check_unique(key)`

The rows whose key is shared with another row, one result row per key: the key, how many rows have it, and their numbers (1-based, in the table's order).

### check_unique: the example

```jq
[{id: 1, host: "a"}, {id: 2, host: "b"}, {id: 1, host: "c"}, {id: null, host: "d"}, {id: 3, host: "A"}]
| check_unique(.id), check_unique(.host | ascii_downcase)
```

```json
[{"key":1,"count":2,"rows":[1,3]},{"key":null,"count":1,"rows":[4]}]
[{"key":"a","count":2,"rows":[1,5]}]
```

The first result lists the key 1 on rows 1 and 3, and the null on row 4, which is reported although only one row has it. The second result takes the key through `ascii_downcase`, so `"a"` on row 1 and `"A"` on row 5 are the same key: the key is a filter, as in the joins.

### check_unique: what is refused

A table that is not an array of rows: `{id: 1} | check_unique(.id)` stops and says to pass the whole table, as every table function does.

### check_unique: the definition

`check_unique/1`, lines 1850 to 1857:

```jq
# check_unique: the rows whose key is shared, as {key, count, rows} per key in order of first
# appearance, rows being 1-based row numbers. Rows with a null key are always reported, as one group
# (key null): a null key never matches in a join, which is how rows get lost. An empty result means
# the keys are unique. The key is a filter run on each row; keys are compared by their JSON text.
def check_unique(key): _table("check_unique"; "the input")
  | [to_entries[] | {n: (.key + 1), k: (.value | key)}]
  | group_by(.k | tojson) | map({key: .[0].k, count: length, rows: map(.n)})
  | map(select(.count > 1 or .key == null)) | sort_by(.rows[0]);
```

Built into jq: `group_by`, `length`, `map`, `select`, `sort_by`, `to_entries`, `tojson`. From this library: `_table`.

- `to_entries[] | {n: (.key + 1), k: (.value | key)}` numbers the rows from 1 and takes each key.
- `group_by(.k | tojson)` groups by the key's JSON text, so `1` and `"1"` are two keys, as in the joins; `map(select(.count > 1 or .key == null))` keeps the repeated keys and the null group.
- `sort_by(.rows[0])` puts the groups in the order their first row appears, the same on every engine (`group_by` sorts by key).

---

## _check_rules, check_columns

**Public functions and internal helpers** · `_check_rules`, `check_columns($spec)`

A table's violations of the rules given for its fields, as rows `{row, field, rule, value}`.

### _check_rules and the others: the example

```jq
[{n: 5, s: "a", c: "x"}, {n: null, s: "b1"}, {n: "7", s: "zz", c: "q"}, {n: 200, s: 3}]
| check_columns({n: {type: "number", nullable: false, max: 100}, s: {type: "string", pattern: "^[a-z]+$"}, c: {required: true, in: ["x", "y"]}})
```

```json
[
  {"row": 2, "field": "c", "rule": "required", "value": null},
  {"row": 2, "field": "n", "rule": "nullable", "value": null},
  {"row": 2, "field": "s", "rule": "pattern", "value": "b1"},
  {"row": 3, "field": "c", "rule": "in", "value": "q"},
  {"row": 3, "field": "n", "rule": "type", "value": "7"},
  {"row": 4, "field": "c", "rule": "required", "value": null},
  {"row": 4, "field": "n", "rule": "max", "value": 200},
  {"row": 4, "field": "s", "rule": "type", "value": 3}
]
```

Row 2 has no `c` (required), a null `n` (not nullable) and an `s` of `"b1"`, which does not match the pattern. Row 3's `n` is the string `"7"`, so its type is wrong and `max` is not looked at (it applies to numbers), and its `c` is not on the list. Row 4 has no `c`, an `n` over the maximum, and an `s` that is a number. Row 1 passes, and `s` of `"zz"` in row 3 passes.

The rules, each optional: `type` (`number`, `string`, `boolean`, `array`, `object`), `required` (the field must be present), `nullable` (`false`: null is a violation), `min` and `max` (for numbers), `in` (a list of allowed values), `pattern` (a regular expression a string must match).

### _check_rules and the others: what is refused

```jq
(try ([{n: 1}] | check_columns({n: {foo: 1}})) catch .), (try ([{n: 1}] | check_columns({n: {type: "int"}})) catch .)
```

```json
"check_columns: field \"n\" has the unknown rule \"foo\"; the rules are type, required, nullable, min, max, in, pattern"
"check_columns: field \"n\" has type \"int\"; use number, string, boolean, array or object"
```

### _check_rules and the others: the definition

`_check_rules/0`, lines 1859 to 1860:

```jq
# the rules check_columns knows, and the types
def _check_rules: ["type", "required", "nullable", "min", "max", "in", "pattern"];
```

`check_columns/1`, lines 1862 to 1892:

```jq
# check_columns: $spec maps a field name to rules, any of: type ("number", "string", "boolean",
# "array", "object"), required (the field must be present), nullable (false: null is a violation),
# min and max (numbers), in (a list of allowed values), pattern (a regular expression a string
# must match). The result is a table of violations {row, field, rule, value}, rows in order and
# fields in name order; empty means the table passes. A null value is judged by nullable only, and
# a missing field by required only. Values are checked as they are: the string "5" is not a number
# (cast_columns first). An unknown rule or type, or an in that is not a list, is an error.
def check_columns($spec): _table("check_columns"; "the input") as $rows
  | ($spec | to_entries | sort_by(.key)) as $fields
  | [$fields[] | .key as $f | .value | keys[] | select(. as $k | _check_rules | index($k) | not)
     | error("check_columns: field \($f | tojson) has the unknown rule \(. | tojson); the rules are \(_check_rules | join(", "))")] as $_
  | [$fields[] | .key as $f | .value | select(has("type")) | .type
     | select(. != "number" and . != "string" and . != "boolean" and . != "array" and . != "object")
     | error("check_columns: field \($f | tojson) has type \(. | tojson); use number, string, boolean, array or object")] as $_
  | [$fields[] | .key as $f | .value | select(has("in") and (.in | type) != "array")
     | error("check_columns: the in rule of field \($f | tojson) is not a list")] as $_
  | [$rows | to_entries[] | .key as $i | .value as $r
     | $fields[] | .key as $f | .value as $s
     | if ($r | type) != "object" then error("check_columns: row \($i + 1) is \($r | _what), not an object")
       elif ($r | has($f) | not) then (if ($s.required // false) then {row: ($i + 1), field: $f, rule: "required", value: null} else empty end)
       else $r[$f] as $v
         | if $v == null then (if $s.nullable == false then {row: ($i + 1), field: $f, rule: "nullable", value: null} else empty end)
           else ({row: ($i + 1), field: $f, value: $v}) as $x
             | (if ($s | has("type")) and ($v | type) != $s.type then $x + {rule: "type"} else empty end),
               (if ($s | has("min")) and ($v | type) == "number" and $v < $s.min then $x + {rule: "min"} else empty end),
               (if ($s | has("max")) and ($v | type) == "number" and $v > $s.max then $x + {rule: "max"} else empty end),
               (if ($s | has("in")) and ($s.in | index([$v]) | not) then $x + {rule: "in"} else empty end),
               (if ($s | has("pattern")) and ($v | type) == "string" and ($v | test($s.pattern) | not) then $x + {rule: "pattern"} else empty end)
           end
       end
     | {row, field, rule, value}];
```

Built into jq: `empty`, `error`, `has`, `index`, `join`, `keys`, `not`, `select`, `sort_by`, `test`, `to_entries`, `tojson`, `type`. From this library: `_check_rules`, `_table`, `_what`.

- The three checks at the top (`as $_` on a collected list) stop on an unknown rule, an unknown type or an `in` that is not a list before any row is read, so a mistake in the spec is not reported once per row.
- Per row and per field, in sorted field order: a missing field is `required`'s alone; a null is `nullable`'s alone; for any other value the rules `type`, `min`, `max`, `in` and `pattern` are tried in that order, each producing a violation row of its own.
- `in` uses `index([$v])`, which compares by value, so `1` is not `"1"`.

---

## _sorted_text, assert_table

**Public functions and internal helpers** · `_sorted_text`, `assert_table(checks)`

The table, unchanged, when no check finds anything; otherwise an error with the count and the first three violations. For a flow that must not go on with a bad table.

### _sorted_text and the others: the example

```jq
[{id: 1}, {id: 2}] | assert_table(check_unique(.id), check_columns({id: {type: "number"}})) | length,
(try ([{id: 1}, {id: 1}] | assert_table(check_unique(.id))) catch .)
```

```json
2
"assert_table: 1 violation; the first: {\"count\":2,\"key\":1,\"rows\":[1,2]}"
```

`checks` is a filter that may give several violation tables (the comma gives two here); all their rows are counted together. A pass returns the table, so `assert_table` can sit in the middle of a pipeline.

### _sorted_text and the others: the definition

`_sorted_text/0`, lines 1894 to 1896:

```jq
# an object as JSON text with its keys sorted, so that a message reads the same on every engine
# (gojq sorts keys, the others keep the written order); a nested object inside it is written as it is
def _sorted_text: if type == "object" then "{" + (to_entries | sort_by(.key) | map("\(.key | tojson):\(.value | tojson)") | join(",")) + "}" else tojson end;
```

Built into jq: `join`, `map`, `sort_by`, `to_entries`, `tojson`, `type`.

`assert_table/1`, lines 1898 to 1905:

```jq
# assert_table: the input table, unchanged, when every violation table that checks gives is empty
# (checks is a filter that may give several: check_unique(.id), check_columns({...})); otherwise an
# error giving how many violations there are and the first three. For a flow that must not go on
# with a bad table.
def assert_table(checks): . as $t
  | [$t | checks | .[]] as $v
  | if ($v | length) == 0 then $t
    else error("assert_table: \($v | length) violation\(if ($v | length) == 1 then "" else "s" end); the first: \($v[:3] | map(_sorted_text) | join("; "))") end;
```

Built into jq: `error`, `join`, `length`, `map`. From this library: `_sorted_text`.

- `_sorted_text` writes a violation as JSON text with its keys sorted, so that the message reads the same on every engine (gojq sorts keys and the others keep the order they were written in); a nested object inside a value is written as it is.
- `[$t | checks | .[]]` runs the checks on the table and collects the violation rows of every table they give.
- With none, the table is returned; with any, `error` gives the count (with "violation" in the singular for one) and the first three as JSON text.
