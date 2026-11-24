---
audience: readers of the library's code, and contributors
status: published
written_from:
  - src/jq_analytics/analytics.jq@a6454d2
  - docs/reader-docs/families/notes/types.md@c739eb6
generated_by: tools/readout.py
---

# Types

Generated from `src/jq_analytics/analytics.jq` and `docs/reader-docs/families/notes/types.md`. Do not edit.

**Used in** the tutorial's cases: [case 1, a paged REST reply to a median per group](../teaching/cases/01-paged-rest.md) (`one_of`, `check_where`, `check_rows`, `quality_report`, `replace_where`, `cast_columns`); [case 2, a GraphQL connection, with a connection inside it, to a time to first review](../teaching/cases/02-graphql-connection.md) (`cast_columns`).

## Design

### What it is for

The stage that takes a table of raw text to a typed table. Data from a CSV file, a log export or a ticketing system arrives with every value a string. Some cells are empty, some hold a marker the source uses for "missing" (`N/A`, `NA`, `9999`), and some are broken (a date that does not exist, a number with a leading space, a value out of range). Nothing can be added, compared by size or put on a clock until it is typed, and a marker that reaches the arithmetic as a number (a temperature of 9999) spoils every later mean.

The stage is four steps, each its own function, run in this order:

| Step | Functions | What it gives | Does it change the table |
|---|---|---|---|
| Check | `check_where`, `check_rows`, with `one_of` for membership tests | violation rows `{row, field, rule, value}`: the cells (or rows) a predicate picks, under a rule name the program chooses | no |
| Report | `quality_report` | one row per field and rule: how many cells, which values, which rows | no |
| Replace | `replace_where` | the table with the cells a predicate picks set to a new value | only those cells |
| Cast | `cast_columns`, `parse_ts` | the table with the named columns typed; a value that does not read stops the program | the named columns |

```mermaid
flowchart LR
  R["raw rows<br/>(all text)"] --> C["check_where, check_rows<br/>(table unchanged)"]
  C --> V["violation rows<br/>{row, field, rule, value}"]
  CC["check_columns, check_unique<br/>(Table checks page)"] --> V
  V --> Q["quality_report"]
  R --> P["replace_where<br/>(the program's choice)"]
  P --> K["cast_columns"]
  K --> T["typed table"]
```

A predicate is any jq filter. For a cell check it runs on the cell's value; for a row check, on the row. The library does not guess what a marker is: the program names it.

One table is used through this page, five rows as a CSV file gives them:

| id | temp | opened | what is in the row |
|---|---|---|---|
| 1 | `"21.5"` | `"2026-08-12 13:05:00"` | nothing wrong |
| 2 | `"N/A"` | `"2026-02-30 00:00:00"` | a marker; a date that does not exist |
| 3 | `"9999"` | `""` | a marker that is a well-formed number; an empty cell |
| 4 | `" 12"` | `"NA"` | a number with a leading space; a marker |
| 5 | `"-80"` | `"2026-08-13 09:00:00"` | a temperature out of range |

**Check and report.** Three checks, each with its own rule name, joined with `+` and read as a report:

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}]
| (check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "missing marker")
   + check_where("temp"; type == "string" and . != "" and (one_of(["N/A", "9999"]) | not)
                         and (test("^-?[0-9]+(\\.[0-9]+)?$") | not); "not a number")
   + check_where("temp"; (tonumber? // null) as $n | $n != null and $n != 9999 and ($n < -60 or $n > 60); "out of range"))
| quality_report
```

```json
[
  {"field": "opened", "rule": "missing marker", "count": 1, "distinct": 1, "values": ["NA"], "rows": [4]},
  {"field": "temp", "rule": "missing marker", "count": 2, "distinct": 2, "values": ["9999", "N/A"], "rows": [2, 3]},
  {"field": "temp", "rule": "not a number", "count": 1, "distinct": 1, "values": [" 12"], "rows": [4]},
  {"field": "temp", "rule": "out of range", "count": 1, "distinct": 1, "values": ["-80"], "rows": [5]}
]
```

Hand check: the markers are `"N/A"` in row 2 and `"9999"` in row 3 of `temp`, and `"NA"` in row 4 of `opened`. The only `temp` that is neither empty, nor a marker, nor shaped like a number is `" 12"` in row 4. The only number outside -60 to 60, 9999 left out, is -80 in row 5. The report says the same, and it tells a marker from a defect, because each check has its own rule name. The 30 February in row 2 is in no line: no predicate here asks about dates, and whether a date exists is what the cast answers.

**Replace, then cast.** The program now decides. Here it turns the markers into null and leaves the rest:

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}]
| replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null)
| try cast_columns({opened: "timestamp", temp: "number"}) catch .
```

```json
"parse_ts: not a timestamp: \"2026-02-30 00:00:00\""
```

The cast still stops, at row 2's 30 February. That is the cast doing its job: the date is a defect no marker rule covers, and so is row 4's `" 12"`. Once the program has said what to do with those two as well, the cast goes through:

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}]
| replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null)
| replace_where("temp"; type == "string" and startswith(" "); ltrimstr(" "))
| replace_where("opened"; . == "2026-02-30 00:00:00"; null)
| cast_columns({opened: "timestamp", temp: "number"})
```

```json
[
  {"id": 1, "temp": 21.5, "opened": 1786539900},
  {"id": 2, "temp": null, "opened": null},
  {"id": 3, "temp": null, "opened": null},
  {"id": 4, "temp": 12, "opened": null},
  {"id": 5, "temp": -80, "opened": 1786611600}
]
```

Every null in this table is one the program asked for by name, or an empty cell. Row 5's -80 is still there: the check reported it, and the program chose to keep it.

`parse_ts` takes one string and gives seconds since 1970-01-01 UTC, the number every time function in the library reads. `cast_columns` takes a table and a schema (column name to `"number"`, `"timestamp"`, `"string"` or `"boolean"`) and gives the table back with those columns converted; other columns are untouched.

### The rules it keeps

- **A check never changes the table.** A marker stays in the data until a `replace_where` the program wrote removes it.
- **Nothing becomes null unless the program says so.** Missing is `""` or null, and the cast turns those two into null. Every other null comes from a `replace_where`.
- **A predicate picks a cell when any of its outputs is neither false nor null.** A predicate that gives no output picks nothing. An error inside a predicate stops the function and names the field and the row.
- **Violations are rows of one shape,** `{row, field, rule, value}`, with `row` counted from 1 and `value` the cell as it is. `check_columns` gives the same shape, so its rows can be joined to these with `+` and reported together.
- **The report is a table too:** one row per field and rule, in field then rule order, with at most 10 distinct values listed and all of them counted.
- **Values are compared as JSON values.** `"9999"` and `9999` are different, so a marker is matched in the type it has in the data.
- **What a replace changed is the check with the same arguments, run first.** `replace_where` has no second output.
- **The cast refuses what it cannot read.** Neither `parse_ts` nor `cast_columns` returns a quiet null for a bad value: a timestamp in another layout, a date that does not exist (30 February), a number with a leading space, a boolean written `"yes"`, a type name that is not one of the four. The error quotes the value, and `cast_columns` names the column.
- **No zone means UTC.** `parse_ts` reads `YYYY-MM-DD HH:MM:SS` or the same with `T`, an optional fraction of a second, and an optional `Z`, `±HH:MM` or `±HHMM`. A clock with an offset is converted to UTC; a clock without one is taken as UTC, which is how ticketing systems and log exports usually write wall-clock text. A fraction is kept.
- **A number must look like a JSON number** before it is converted, so the answer is the same on every engine.
- **A schema column that a row lacks is added as null** by the cast, so every row comes out with the same columns. `replace_where` does the opposite: a row without the field is left without it.
- **Order:** rows keep their order, and each row keeps its fields.

### Beside core jq, SQL and pandas

Core jq has `fromdateiso8601` and `tonumber`. Both read less than `parse_ts` and `cast_columns` and, worse, read it differently on each engine (jq 1.7.1, gojq 0.12, jaq 3.1):

| Input | jq 1.7.1 | gojq | jaq |
|---|---|---|---|
| `"2026-08-12 13:05:00" \| fromdateiso8601` (a space, no `Z`) | error | error | error |
| `"2026-08-12T13:05:00.250Z" \| fromdateiso8601` | error | error | 1786539900.25 |
| `"2026-08-12T18:35:00+05:30" \| fromdateiso8601` | error | 1786539900 | 1786539900 |
| `"2026-02-30T00:00:00Z" \| fromdateiso8601` | 1772409600 (2 March) | 1772409600 (2 March) | error |
| `" 12" \| tonumber` | 12 | error | 12 |

`parse_ts` gives one answer for all of these on every engine: the space form, the fraction and the offset are read, 30 February is an error. It still calls `fromdateiso8601` inside, on a text it has rebuilt into the one form every engine reads, and prints the result back with `todate` to catch the engines that roll an impossible date into the next month.

SQL's `CAST(s AS TIMESTAMP)` and `CAST(s AS DOUBLE)` are the model: DuckDB refuses `'2026-02-30 00:00:00'` with `Conversion Error: timestamp field value out of range`, and `parse_ts` matches DuckDB's `ts::TIMESTAMPTZ` with the session zone set to UTC. DuckDB is more lenient about numbers: `CAST(' 12' AS DOUBLE)` is 12. Its `TRY_CAST` turns a failure into NULL, which the library deliberately does not offer.

pandas' `pd.to_datetime` refuses 30 February by default (`DateParseError: day is out of range for month`), but the common `errors="coerce"` turns it, and `""`, into `NaT` with no trace of which was which. `cast_columns` is the one-call form of pandas' `astype` with a dict, or Power Query's "Changed Type" step, with the rule that a failure stops the program.

For the check and the replace, core jq has `select` and `|=`. `map(select(.temp == "N/A"))` finds the rows of one rule and says nothing of which row number or field; `map(.temp |= if . == "N/A" then null else . end)` replaces, and creates the field in rows that lack it. jq's `IN` is the membership test and is missing from jaq, which is why `one_of` exists.

SQL finds the cells with `WHERE temp IN ('N/A', '9999')` and replaces them with `NULLIF(temp, 'N/A')` or `CASE WHEN ... THEN NULL ELSE temp END`; a report is `GROUP BY field, rule` over the violations. DuckDB's `read_csv(..., nullstr = ['N/A', 'NA'])` names markers while loading, and `store_rejects = true` keeps the rows it could not read in a table of their own. R has `na_if` and `replace_na`, and Power Query has `Table.ReplaceValue` with a replacer function: `replace_where` is that step with a predicate. pandas has `df.replace` and `df.mask`; its `na_values` argument to `read_csv` turns markers into `NaN` while loading, after which a marker and an empty cell can no longer be told apart.

### Decisions

- **0.1.1 (2026-11-17).** A faster `parse_ts`: a 19-character timestamp takes a short path without the regular expression, which was the larger part of its cost on a big table.
- **0.9.0 (2026-11-18, spec 55).** `parse_ts` refuses a date that does not exist (review finding 3): before, jq and gojq read `"2026-02-30 00:00:00"` as 2 March and jaq raised its own error. The fix prints the parsed moment back and compares, as `calendar` does. The cost of that check on the short path was measured at 200,000 rows and accepted. The same sprint stated, and pinned with a test, that `cast` adds a missing schema column as null (finding 4).
- **0.10.0 (2026-11-18, spec 57).** `cast` was renamed `cast_columns`, because the old name did not say what it acts on. The old name is gone; there is no alias.
- **Errors, not nulls, for bad values** follows the README's rule 4: a value silently turned into null is a row silently dropped from every later count.
- **Spec 122 (2026-11-23, decision `docs/decisions/2026-11-23-03-error-values-beside-raising.md`).** The owner's frame: a quality check exists to produce a quality report, so its output is structured; the check takes predicate filters, and so does the replace; the cast comes after. Markers stay in the data until the program replaces them. The checks sit on this page, before `parse_ts`, so that the page reads in program order; `check_columns` and `check_unique` stay on the [Table checks](95-table-checks.md) page.
- **Spec 122.** A `check_unique` row `{key, count, rows}` in the input of `quality_report` is read as one violation per row number, with field null and rule `"unique"`, so that all four kinds of check can go into one report.
- **Spec 122.** The report sorts values by their JSON text with the keys of objects sorted. gojq writes an object's keys sorted and the other engines write them in the order given, so plain `tojson` would order rows differently from one engine to the next.

## The functions

In the order of the file:

| Function | Whose | What it is for |
|---|---|---|
| `one_of` | Public function | True when the input equals one of the listed values |
| `_fields`, `_rule`, `_picked` | Internal helpers, not for callers | Three helpers the checks and the replace share: two read an argument, the third runs a predicate |
| `check_where` | Public function | The cells that a predicate picks, as violation rows |
| `check_rows` | Public function | The rows a predicate picks, for a rule that needs more than one field of the row |
| `_json_text`, `quality_report` | Public functions and internal helpers | `quality_report` turns violation rows into the report a person reads: one line per field and rule, with how many cells, how many distinct values, the values, and the row numbers |
| `replace_where` | Public function | The table with the cells a predicate picks set to a new value |
| `_ts_exact`, `parse_ts` | Public functions and internal helpers | `parse_ts` turns a timestamp string into seconds since 1970-01-01 UTC, the number that every time function in the library takes |
| `cast_columns` | Public function | Gives the named columns of a table their types: text to number, timestamp or boolean, and anything to string |

---

## one_of

**Public function** · `one_of($values)`

True when the input equals one of the listed values. It is SQL's `x IN (...)` and jq's `IN`, which jaq does not have. Most predicates given to the checks and to the replace are membership tests, so it is defined here.

### one_of: the example

```jq
["N/A", "9999", 9999, "21.5", null] | map(one_of(["N/A", "NA", "9999"]))
```

```json
[true,true,false,false,false]
```

The string `"9999"` is on the list and the number 9999 is not: values are compared as JSON values, so a marker is matched in the type it has in the data. A CSV file gives strings; an API may give the number.

### one_of: what is refused

The argument must be a list. One value given bare is an error that shows what to write:

```jq
"NA" | try one_of("NA") catch .
```

```json
"one_of: the values are a string, not a list. Write one_of([\"N/A\", \"NA\"])."
```

### one_of: the definition

`one_of/1`, lines 112 to 116:

```jq
# true when the input equals one of $values, compared as JSON values: "9999" and 9999 differ.
# For the predicates of the checks below; jq's IN does the same and is missing from jaq.
def one_of($values):
  if ($values | type) != "array" then error("one_of: the values are \($values | _what), not a list. Write one_of([\"N/A\", \"NA\"]).")
  else . as $x | any($values[]; . == $x) end;
```

Built into jq: `any`, `error`, `type`. From this library: `_what`.

- `($values | type) != "array"`: the input check.
- `. as $x | any($values[]; . == $x)`: the input under a name, then true as soon as one listed value equals it. `any` with two arguments stops at the first match. `==` compares whole JSON values, so a list or an object can be on the list too.

---

## _fields, _rule, _picked

**Internal helpers, not for callers** · `_fields($who; $field)`, `_rule($who; $rule)`, `_picked($who; where; pred)`

Three helpers the checks and the replace share: two read an argument, the third runs a predicate.

### _fields and the others: the example

`_fields` gives the field argument as a list of names, whether one name or a list was written. `_rule` gives the rule name back when it is a string.

```jq
_fields("check_where"; "temp"), _fields("check_where"; ["temp", "opened"]), _rule("check_where"; "missing marker")
```

```json
["temp"]
["temp","opened"]
"missing marker"
```

`_picked` runs the predicate on its input and says whether the predicate picked it. A predicate may give several outputs or none. The input is picked when any output is neither false nor null.

```jq
"N/A" | [_picked("demo"; "row 1"; . == "N/A"), _picked("demo"; "row 1"; false, null), _picked("demo"; "row 1"; empty), _picked("demo"; "row 1"; false, 0)]
```

```json
[true,false,false,true]
```

The fourth is true because 0 is a value, as it is to jq's own `select`.

### _fields and the others: what is refused

A field argument that is neither a string nor a list of strings, a rule name that is not a string, and an error inside the predicate. The last is raised again with the caller's name and the place, so the message says which cell stopped the check.

```jq
(try _fields("check_where"; 7) catch .), (try _rule("check_where"; 7) catch .),
("x" | try _picked("check_where"; "field \"temp\", row 3"; error("no")) catch .)
```

```json
"check_where: the field is 7, not a field name or a list of field names"
"check_where: the rule name is 7, not a string"
"check_where: the predicate failed on field \"temp\", row 3: no"
```

### _fields and the others: the definition

`_fields/2`, lines 118 to 122:

```jq
# the $field argument of check_where and replace_where as a list of names: one name, or a list of names
def _fields($who; $field):
  if ($field | type) == "string" then [$field]
  elif ($field | type) == "array" and all($field[]; type == "string") then $field
  else error("\($who): the field is \($field | tojson), not a field name or a list of field names") end;
```

Built into jq: `all`, `error`, `tojson`, `type`.

`_rule/2`, lines 124 to 126:

```jq
# the $rule argument of the checks: a string
def _rule($who; $rule):
  if ($rule | type) == "string" then $rule else error("\($who): the rule name is \($rule | tojson), not a string") end;
```

Built into jq: `error`, `tojson`, `type`.

`_picked/3`, lines 128 to 132:

```jq
# whether pred picks the input. An error inside pred is raised again with the place it happened;
# where is a filter so that the place is only written out when there is an error.
def _picked($who; where; pred):
  (try [pred] catch error("\($who): the predicate failed on \(where): \(if type == "string" then . else tojson end)"))
  | any(.[]; . != null and . != false);
```

Built into jq: `any`, `error`, `tojson`, `type`.

- `_fields`: `all($field[]; type == "string")` is true for an empty list too, and an empty list checks nothing.
- `_picked($who; where; pred)`: `where` is a filter, not a `$` value. A `$` argument is worked out before the function runs, which would build the text "field ..., row ..." for every cell of the table; a filter argument is run only where it is used, here inside the `catch`.
- `try [pred] catch error(...)`: all outputs of the predicate collected into a list. When the predicate raises an error, the `catch` raises a new one. Inside `catch`, `.` is the first error's message: a string is used as it is, and anything else is written as JSON.
- `any(.[]; . != null and . != false)`: the truth rule of `select`, spelled out.

---

## check_where

**Public function** · `check_where($field; pred; $rule)`

The cells that a predicate picks, as violation rows. It is the `WHERE` of SQL turned into a list of findings: which row, which field, under which rule, holding which value. The table is not changed.

### check_where: the example

The markers in two columns of the page's table:

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}]
| check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "missing marker")
```

```json
[
  {"row": 2, "field": "temp", "rule": "missing marker", "value": "N/A"},
  {"row": 3, "field": "temp", "rule": "missing marker", "value": "9999"},
  {"row": 4, "field": "opened", "rule": "missing marker", "value": "NA"}
]
```

Three cells. Row 2's `temp`, row 3's `temp` and row 4's `opened` hold a marker. The rows are in row order; within a row, in the order the fields were listed.

### check_where: reading the call

`check_where($field; pred; $rule)`:

- `$field` is a field name, or a list of names, each checked in turn.
- `pred` is a filter run on the cell's value, so `.` inside it is the value: `. == ""`, `one_of([...])`, `type == "string" and test("^ ")`.
- `$rule` is the name that goes into each violation row. It is yours to choose, and it is what `quality_report` groups by.

### check_where: a field the row lacks

The predicate is given null, as everywhere in jq, so "no value" can be checked for a missing field and a null one together:

```jq
[{id: 1, temp: "20"}, {id: 2}, {id: 3, temp: null}] | check_where("temp"; . == null; "no value")
```

```json
[
  {"row": 2, "field": "temp", "rule": "no value", "value": null},
  {"row": 3, "field": "temp", "rule": "no value", "value": null}
]
```

### check_where: what is refused

An input that is not a table, a row that is not an object, a field that is not a name or a list of names, a rule name that is not a string. An error inside the predicate stops the check and names the field and the row. Here the predicate compares only numbers and raises an error of its own on anything else:

```jq
[{temp: 70}, {temp: 21}, {temp: "N/A"}]
| try check_where("temp"; if type == "number" then . > 60 else error("not a number yet") end; "hot") catch .
```

```json
"check_where: the predicate failed on field \"temp\", row 3: not a number yet"
```

A predicate that calls `test` on a number, or `tonumber` on `"N/A"`, stops the same way with the engine's own message after the place. Guard the type first (`type == "string" and test(...)`), or use `tonumber? // null`, as the out-of-range check at the top of the page does.

### check_where: what happens inside, on the example

Step 1, `to_entries`: each row with its position, counted from 0. The row number in a violation is the position plus 1.

```jq
[{temp: "21.5"}, {temp: "N/A"}] | to_entries
```

```json
[
  {"key": 0, "value": {"temp": "21.5"}},
  {"key": 1, "value": {"temp": "N/A"}}
]
```

Step 2: for each row, each field name in turn; the cell is `$r[$f]`. The pairs for row 2 of the example:

```jq
{id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"} as $r | ["temp", "opened"] | map([., $r[.]])
```

```json
[
  ["temp", "N/A"],
  ["opened", "2026-02-30 00:00:00"]
]
```

Step 3: `select` keeps the pairs whose value the predicate picks, and each becomes a violation row. Of the two cells above, only `temp` holds a marker:

```jq
["N/A", "2026-02-30 00:00:00"] | map(one_of(["N/A", "NA", "9999"]))
```

```json
[true,false]
```

### check_where: the definition

`check_where/3`, lines 134 to 145:

```jq
# check_where: the cells of $field (one name, or a list of names) that pred picks, as violation rows
# {row, field, rule, value}: row counts from 1, rule is the name the caller gives, value is the cell
# as it is. The same row shape as check_columns, so both can be listed together. Rows come out in
# row order, then in the order of $field. A row without the field is passed null. An error inside
# pred stops the check, naming the field and the row.
def check_where($field; pred; $rule): _table("check_where"; "the input") as $rows
  | _fields("check_where"; $field) as $fs | _rule("check_where"; $rule) as $_
  | [$rows | to_entries[] | .key as $i | .value as $r
     | if ($r | type) != "object" then error("check_where: row \($i + 1) is \($r | _what), not an object") else . end
     | $fs[] as $f | $r[$f] as $v
     | select($v | _picked("check_where"; "field \($f | tojson), row \($i + 1)"; pred))
     | {row: ($i + 1), field: $f, rule: $rule, value: $v}];
```

Built into jq: `error`, `select`, `to_entries`, `tojson`, `type`. From this library: `_fields`, `_picked`, `_rule`, `_table`, `_what`.

- `_table(...) as $rows`, `_fields(...) as $fs`, `_rule(...) as $_`: the input checks. `$_` is a name for a result that is not used; the call is made for its error.
- `[$rows | to_entries[] | .key as $i | .value as $r | ...]`: step 1, with the position as `$i` and the row as `$r`.
- `if ($r | type) != "object" then error(...)`: a row that is a number or a list is named by its row number.
- `$fs[] as $f | $r[$f] as $v`: step 2. `$fs[] as $f` runs what follows once per field name.
- `select($v | _picked(...; pred))`: step 3. The second argument of `_picked` is the place, written out only when the predicate raises an error.
- `{row: ($i + 1), field: $f, rule: $rule, value: $v}`: the violation row.

---

## check_rows

**Public function** · `check_rows(pred; $rule)`

The rows a predicate picks, for a rule that needs more than one field of the row. The violation's `field` is null and its `value` is the whole row.

### check_rows: the example

Tickets that were closed before they were opened:

```jq
[{id: 1, opened: "2026-08-12 09:00:00", closed: "2026-08-12 11:30:00"}, {id: 2, opened: "2026-08-12 10:00:00", closed: "2026-08-12 09:45:00"}, {id: 3, opened: "2026-08-13 08:00:00", closed: null}]
| check_rows(.closed != null and .closed < .opened; "closed before opened")
```

```json
[
  {"row": 2, "field": null, "rule": "closed before opened", "value": {"id": 2, "opened": "2026-08-12 10:00:00", "closed": "2026-08-12 09:45:00"}}
]
```

Row 2 only. Row 3 is still open; the predicate lets a null `closed` pass, because null sorts below every string in jq and `.closed < .opened` alone would pick it. Timestamps in this layout compare correctly as text.

### check_rows: reading the call

`check_rows(pred; $rule)`: `pred` runs on the row, so `.` inside it is the row and `.closed` is a field of it. `$rule` is the rule name, as in `check_where`.

### check_rows: what is refused

The same as `check_where`, without the field: an input that is not a table, a row that is not an object, a rule name that is not a string, and an error inside the predicate, which names the row.

```jq
[{a: 1}, {a: 2}] | try check_rows(if .a == 2 then error("stop") else false end; "r") catch .
```

```json
"check_rows: the predicate failed on row 2: stop"
```

### check_rows: the definition

`check_rows/2`, lines 147 to 154:

```jq
# check_rows: the rows pred picks, for a rule across fields (a close time before the open time),
# as violation rows {row, field: null, rule, value: the row}.
def check_rows(pred; $rule): _table("check_rows"; "the input") as $rows
  | _rule("check_rows"; $rule) as $_
  | [$rows | to_entries[] | .key as $i | .value as $r
     | if ($r | type) != "object" then error("check_rows: row \($i + 1) is \($r | _what), not an object") else . end
     | select($r | _picked("check_rows"; "row \($i + 1)"; pred))
     | {row: ($i + 1), field: null, rule: $rule, value: $r}];
```

Built into jq: `error`, `select`, `to_entries`, `type`. From this library: `_picked`, `_rule`, `_table`, `_what`.

The same three steps as `check_where` with one cell per row, the row itself: `select($r | _picked("check_rows"; "row \($i + 1)"; pred))`, then `{row: ($i + 1), field: null, rule: $rule, value: $r}`.

---

## _json_text, quality_report

**Public functions and internal helpers** · `_json_text`, `quality_report`

`quality_report` turns violation rows into the report a person reads: one line per field and rule, with how many cells, how many distinct values, the values, and the row numbers. It is SQL's `GROUP BY field, rule` over the violations. `_json_text` is its helper: a value as JSON text that reads the same on every engine.

### _json_text and the others: the example

Violations of four kinds on one small table, joined with `+`: `check_columns` rules, a `check_where` rule, and `check_unique`.

| id | n |
|---|---|
| 1 | 5 |
| 2 | 250 |
| 2 | -3 |
| 3 | null |
| 4 | 1000 |

```jq
[{id: 1, n: 5}, {id: 2, n: 250}, {id: 2, n: -3}, {id: 3, n: null}, {id: 4, n: 1000}]
| (check_columns({n: {max: 100, nullable: false}}) + check_where("n"; . != null and . < 0; "negative") + check_unique(.id))
| quality_report
```

```json
[
  {"field": null, "rule": "unique", "count": 2, "distinct": 1, "values": [2], "rows": [2, 3]},
  {"field": "n", "rule": "max", "count": 2, "distinct": 2, "values": [1000, 250], "rows": [2, 5]},
  {"field": "n", "rule": "negative", "count": 1, "distinct": 1, "values": [-3], "rows": [3]},
  {"field": "n", "rule": "nullable", "count": 1, "distinct": 1, "values": [null], "rows": [4]}
]
```

Reading the lines: the id 2 is on rows 2 and 3 (field null, because a key is a filter and not one field); `n` is over 100 on rows 2 and 5; negative on row 3; null on row 4. Under `max`, `values` reads `[1000, 250]`: values are sorted by their JSON text, and the text `1000` sorts before `250`.

### _json_text and the others: what a report row holds

| Field | What it is |
|---|---|
| `field`, `rule` | the group. Rows come in field order, then rule order; a null field sorts first |
| `count` | how many violations |
| `distinct` | how many different values they hold |
| `values` | the distinct values sorted by JSON text, at most 10 of them |
| `rows` | every row number, in the order the violations were given |

The cap of 10 keeps the report readable when a rule picks thousands of different values; `distinct` still says how many there were. Thirty cells holding 25 different values:

```jq
[range(0; 30) | {v: "m\(. % 25)"}] | check_where("v"; true; "all") | quality_report | map({count, distinct, values})
```

```json
[
  {"count": 30, "distinct": 25, "values": ["m0", "m1", "m10", "m11", "m12", "m13", "m14", "m15", "m16", "m17"]}
]
```

An empty list of violations gives an empty report:

```jq
[] | quality_report
```

```json
[]
```

### _json_text and the others: what is refused

An item that is neither a violation row (an object with `row`, `field` and `rule`) nor a `check_unique` row. The usual cause is passing the table itself:

```jq
[{id: 1, temp: "N/A"}] | try quality_report catch .
```

```json
"quality_report: item 1 is {\"id\":1,\"temp\":\"N/A\"}, not a violation row {row, field, rule, value}"
```

### _json_text and the others: what happens inside, on the example

Step 1: every item is brought to the one shape `{row, field, rule, value}`. A `check_unique` row covers several table rows, so it becomes one violation per row number:

```jq
{key: 2, count: 2, rows: [2, 3]} | .key as $k | [.rows[] | {row: ., field: null, rule: "unique", value: $k}]
```

```json
[
  {"row": 2, "field": null, "rule": "unique", "value": 2},
  {"row": 3, "field": null, "rule": "unique", "value": 2}
]
```

Step 2, `group_by([.field, .rule])`: one group per field and rule, sorted by the pair. The group keys of the example:

```jq
[{id: 1, n: 5}, {id: 2, n: 250}, {id: 2, n: -3}, {id: 3, n: null}, {id: 4, n: 1000}]
| (check_columns({n: {max: 100, nullable: false}}) + check_where("n"; . != null and . < 0; "negative"))
| group_by([.field, .rule]) | map([.[0].field, .[0].rule, length])
```

```json
[
  ["n", "max", 2],
  ["n", "negative", 1],
  ["n", "nullable", 1]
]
```

Step 3, per group: `map(.value) | unique` leaves one of each value, and `sort_by(_json_text)` orders them by their text. `_json_text` writes an object with its keys sorted, at every depth:

```jq
({b: 1, a: {d: 2, c: 3}} | _json_text), ([250, 1000, 250] | unique | sort_by(_json_text))
```

```json
"{\"a\":{\"c\":3,\"d\":2},\"b\":1}"
[1000,250]
```

### _json_text and the others: the definition

`_json_text/0`, lines 156 to 161:

```jq
# a value as JSON text with the keys of every object sorted, so the text is the same on every engine
# (gojq sorts keys, the others keep the written order)
def _json_text:
  if type == "object" then "{" + (to_entries | sort_by(.key) | map("\(.key | tojson):\(.value | _json_text)") | join(",")) + "}"
  elif type == "array" then "[" + (map(_json_text) | join(",")) + "]"
  else tojson end;
```

Built into jq: `join`, `map`, `sort_by`, `to_entries`, `tojson`, `type`.

`quality_report/0`, lines 163 to 176:

```jq
# quality_report: violation rows (from check_where, check_rows and check_columns, joined with +)
# as one row per field and rule, in field then rule order: {field, rule, count, distinct, values,
# rows}. values holds the distinct values sorted by their JSON text, at most 10 of them; distinct
# is how many there were; rows is every row number, in the order given. A row of check_unique
# ({key, count, rows}) is read as one violation per row number, with field null, rule "unique" and
# the key as the value. [] gives []. Anything else in the list is an error naming its position.
def quality_report: _table("quality_report"; "the input")
  | [to_entries[] | .key as $i | .value
     | if type == "object" and has("row") and has("field") and has("rule") then {row, field, rule, value}
       elif type == "object" and has("key") and ((.rows? // null) | type) == "array" then .key as $k | .rows[] | {row: ., field: null, rule: "unique", value: $k}
       else error("quality_report: item \($i + 1) is \(_json_text), not a violation row {row, field, rule, value}") end]
  | group_by([.field, .rule])
  | map((map(.value) | unique | sort_by(_json_text)) as $u
      | {field: .[0].field, rule: .[0].rule, count: length, distinct: ($u | length), values: $u[0:10], rows: map(.row)});
```

Built into jq: `error`, `group_by`, `has`, `length`, `map`, `sort_by`, `to_entries`, `type`, `unique`. From this library: `_json_text`, `_table`.

`_json_text`:

- An object: its entries sorted by key, each written as `key:value` with the value through `_json_text` again, joined with commas inside braces. An array: each item through `_json_text`. Anything else: `tojson`.
- It exists because gojq writes an object's keys sorted and the other engines write them in the order given. With plain `tojson`, two rows from `check_rows` could sort one way on jq and the other way on gojq.

`quality_report`:

- `has("row") and has("field") and has("rule")` then `{row, field, rule, value}`: a violation row, cut down to the four fields. A missing `value` reads as null.
- `has("key") and ((.rows? // null) | type) == "array"`: a `check_unique` row; step 1.
- `else error(...)`: anything else, named by its position in the list and shown as text.
- `group_by([.field, .rule])`: step 2.
- `(map(.value) | unique | sort_by(_json_text)) as $u`: step 3. `unique` compares values, so `{a: 1, b: 2}` and `{b: 2, a: 1}` are one value.
- `values: $u[0:10]`, `distinct: ($u | length)`, `rows: map(.row)`: the first ten, the full count, and every row number.

---

## replace_where

**Public function** · `replace_where($field; pred; new)`

The table with the cells a predicate picks set to a new value. It is R's `na_if` and `replace_na`, SQL's `CASE WHEN ... THEN ... ELSE col END`, and Power Query's `Table.ReplaceValue` with a replacer function.

### replace_where: the example

The markers of the page's table turned into null, in two columns:

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}]
| replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null)
```

```json
[
  {"id": 1, "temp": "21.5", "opened": "2026-08-12 13:05:00"},
  {"id": 2, "temp": null, "opened": "2026-02-30 00:00:00"},
  {"id": 3, "temp": null, "opened": ""},
  {"id": 4, "temp": " 12", "opened": null},
  {"id": 5, "temp": "-80", "opened": "2026-08-13 09:00:00"}
]
```

Three cells changed: `temp` in rows 2 and 3, `opened` in row 4. Every other cell is as it was, the empty `opened` of row 3 included, and so is the row order.

### replace_where: reading the call

`replace_where($field; pred; new)`:

- `$field` and `pred` are as in `check_where`: a name or a list of names, and a filter run on the cell's value.
- `new` is a filter run on the old value. A constant ignores it (`null`, `0`, `"unknown"`); a computation uses it (`ltrimstr(" ")`, `ascii_downcase`, `. * 1000`).

A replacement computed from the old value, the leading space of row 4:

```jq
[{id: 4, temp: " 12"}, {id: 5, temp: "-80"}] | replace_where("temp"; type == "string" and startswith(" "); ltrimstr(" "))
```

```json
[
  {"id": 4, "temp": "12"},
  {"id": 5, "temp": "-80"}
]
```

### replace_where: what a replace changed

The function has one output, the table. To see which cells a replace changes, run `check_where` with the same field and predicate first; its rows are exactly the cells the replace then sets.

```jq
[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}] as $t
| ($t | check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "replaced") | map([.row, .field, .value])),
  ($t | replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null) | map([.temp, .opened]))
```

```json
[[2,"temp","N/A"],[3,"temp","9999"],[4,"opened","NA"]]
[["21.5","2026-08-12 13:05:00"],[null,"2026-02-30 00:00:00"],[null,""],[" 12",null],["-80","2026-08-13 09:00:00"]]
```

### replace_where: a field the row lacks

It is left without the field. The predicate is not run for it, even one that picks null:

```jq
[{id: 1, temp: null}, {id: 2}] | replace_where("temp"; . == null; "none")
```

```json
[
  {"id": 1, "temp": "none"},
  {"id": 2}
]
```

Core jq's `.temp |= ...` would give row 2 a `temp` it never had.

### replace_where: what is refused

The same as `check_where`: an input that is not a table, a row that is not an object, a field that is not a name or a list of names, and an error inside the predicate, which names the field and the row. A `new` that gives no value is an error too:

```jq
[{temp: "N/A"}] | try replace_where("temp"; . == "N/A"; empty) catch .
```

```json
"replace_where: the replacement gave no value on field \"temp\", row 1"
```

### replace_where: the definition

`replace_where/3`, lines 178 to 193:

```jq
# replace_where: the table with each cell of $field (one name, or a list) that pred picks set to
# the cell piped through new: null, a constant, or a computation from the old value (R's na_if and
# replace_na, Power Query's Table.ReplaceValue with a replacer). Other cells, other fields and the
# row order are unchanged; a row without the field is left without it. To see what a replace
# changes, run check_where with the same $field and pred first. An error inside pred names the
# field and the row; a new that gives no value is an error too.
def replace_where($field; pred; new): _table("replace_where"; "the input") as $rows
  | _fields("replace_where"; $field) as $fs
  | [$rows | to_entries[] | .key as $i | .value
     | if type != "object" then error("replace_where: row \($i + 1) is \(_what), not an object") else . end
     | reduce $fs[] as $f (.;
         if has($f) and (.[$f] | _picked("replace_where"; "field \($f | tojson), row \($i + 1)"; pred))
         then (.[$f] | [new]) as $n
           | if ($n | length) == 0 then error("replace_where: the replacement gave no value on field \($f | tojson), row \($i + 1)")
             else .[$f] = $n[0] end
         else . end)];
```

Built into jq: `error`, `has`, `length`, `to_entries`, `tojson`, `type`. From this library: `_fields`, `_picked`, `_table`, `_what`.

- `[$rows | to_entries[] | .key as $i | .value | ...]`: each row with its position, for the messages.
- `reduce $fs[] as $f (.; ...)`: starts from the row and visits one field name at a time, as `cast_columns` does with its schema.
- `has($f) and (.[$f] | _picked(...; pred))`: the row has the field and the predicate picks its value. `and` does not run its right side when the left is false, so a row without the field never reaches the predicate.
- `(.[$f] | [new]) as $n`: the outputs of `new` on the old value, in a list. An empty list is the error above: the engines disagree on what an update to nothing does, so the function refuses it.
- `.[$f] = $n[0]`: the cell set to the first output. `else . end`: the row as it was.

---

## _ts_exact, parse_ts

**Public functions and internal helpers** · `_ts_exact($s)`, `parse_ts`

`parse_ts` turns a timestamp string into seconds since 1970-01-01 UTC, the number that every time function in the library takes. It is SQL's `CAST(s AS TIMESTAMP)` followed by `EPOCH`. `_ts_exact` is its helper: it reads one exact form and refuses a date that does not exist.

### _ts_exact and the others: the example

Six inputs: the same moment written three ways, a fraction of a second, an empty string and a null.

| input | what it is |
|---|---|
| `"2026-08-12 13:05:00"` | no zone, which means UTC |
| `"2026-08-12T13:05:00Z"` | `T` between date and time, `Z` for UTC |
| `"2026-08-12T18:35:00+05:30"` | a clock five and a half hours ahead of UTC |
| `"2026-08-12 13:05:00.250"` | a quarter of a second later |
| `""` | empty |
| `null` | missing |

```jq
["2026-08-12 13:05:00", "2026-08-12T13:05:00Z", "2026-08-12T18:35:00+05:30", "2026-08-12 13:05:00.250", "", null]
| map(parse_ts)
```

```json
[1786539900,1786539900,1786539900,1786539900.25,null,null]
```

The first three give the same number, because they are the same moment. Hand check of the third: 18:35 on a clock that is 5:30 ahead of UTC is 13:05 UTC. The fourth keeps its fraction. The empty string and the null give null.

### _ts_exact and the others: what is refused

Anything else is an error that quotes the text. That includes a wrong layout, a missing seconds part, and a date that does not exist, with or without an offset.

```jq
["12/08/2026", "2026-08-12 13:05", "2026-02-30 00:00:00", "2026-02-30T00:00:00+01:00"] | map(try parse_ts catch .)
```

```json
["parse_ts: not a timestamp: \"12/08/2026\"","parse_ts: not a timestamp: \"2026-08-12 13:05\"","parse_ts: not a timestamp: \"2026-02-30 00:00:00\"","parse_ts: not a timestamp: \"2026-02-30T00:00:00+01:00\""]
```

### _ts_exact and the others: what happens inside, on the example

`parse_ts` has two paths. A string of exactly 19 characters with a space or `T` between date and time takes the short one. Every other string takes the general one.

**The short path, on `"2026-08-12 13:05:00"`.** Step 1, `.[0:10] + "T" + .[11:19] + "Z"`: the string is rebuilt in the one form `_ts_exact` reads. `.[0:10]` is the date and `.[11:19]` the time.

```jq
"2026-08-12 13:05:00" | .[0:10], .[11:19], (.[0:10] + "T" + .[11:19] + "Z")
```

```json
"2026-08-12"
"13:05:00"
"2026-08-12T13:05:00Z"
```

Step 2, `_ts_exact($s)` on that. Inside it, `fromdateiso8601` gives the seconds, and `todate` prints the seconds back as text. The text matches what went in, so the seconds are returned.

```jq
"2026-08-12T13:05:00Z" | fromdateiso8601, (fromdateiso8601 | todate), _ts_exact("2026-08-12 13:05:00")
```

```json
1786539900
"2026-08-12T13:05:00Z"
1786539900
```

The print-back is what refuses 30 February. Some engines read `2026-02-30T00:00:00Z` as 2 March without complaint. Printed back, that is `2026-03-02T00:00:00Z`, which differs from the input, so `_ts_exact` raises the error. Other engines refuse the date themselves; the `try` turns that into the same error. The argument of `_ts_exact` is the caller's original text, used only in the message:

```jq
"2026-02-30T00:00:00Z" | try _ts_exact("2026-02-30 00:00:00") catch .
```

```json
"parse_ts: not a timestamp: \"2026-02-30 00:00:00\""
```

**The general path, on `"2026-08-12T18:35:00.250+05:30"`.** Step 1, `capture(...)`: a regular expression cuts the string into date `d`, time `t`, fraction `f` and zone `z`. A part that is absent comes back as null. A string that does not match gives nothing, and `// error(...)` turns that into the error.

```jq
"2026-08-12T18:35:00.250+05:30"
| capture("^(?<d>[0-9]{4}-[0-9]{2}-[0-9]{2})[T ](?<t>[0-9]{2}:[0-9]{2}:[0-9]{2})(?<f>[.][0-9]+)?(?<z>Z|[+-][0-9]{2}:?[0-9]{2})?$")
```

```json
{"d":"2026-08-12","t":"18:35:00","f":".250","z":"+05:30"}
```

Step 2, `"\($m.d)T\($m.t)Z" | _ts_exact($s)`: the date and time read as if they were UTC. This is 18:35 UTC, which is not yet the answer.

```jq
"2026-08-12T18:35:00Z" | _ts_exact("2026-08-12T18:35:00.250+05:30")
```

```json
1786559700
```

Step 3, the fraction: `"0" + $m.f | tonumber` turns `.250` into a number to add.

```jq
"0" + ".250" | tonumber
```

```json
0.250
```

Step 4, the offset in seconds. `sub(":"; "")` removes the colon, so `+05:30` and `+0530` are the same five characters. Characters 1 to 2 are the hours and 3 to 4 the minutes. The sign is character 0.

```jq
"+05:30" | sub(":"; "") | ., .[1:3], .[3:5], ((.[1:3] | tonumber) * 3600 + (.[3:5] | tonumber) * 60)
```

```json
"+0530"
"05"
"30"
19800
```

Step 5, seconds plus fraction minus offset. The offset is subtracted because a clock reading `+05:30` is ahead of UTC.

```jq
1786559700 + 0.25 - 19800, ("2026-08-12T18:35:00.250+05:30" | parse_ts)
```

```json
1786539900.25
1786539900.25
```

Both lines are the same number, and it is the first example's 13:05:00 plus a quarter of a second.

### _ts_exact and the others: the definition

`_ts_exact/1`, lines 195 to 200:

```jq
# "YYYY-MM-DDTHH:MM:SSZ" to epoch seconds, refusing a date or time that does not exist. Some engines
# accept 2026-02-30 and carry it over to 2 March; printing the result back and comparing catches
# that on every engine. $s is the caller's original text, for the message.
def _ts_exact($s):
  . as $iso | (try ($iso | fromdateiso8601) catch null) as $e
  | if $e == null or ($e | todate) != $iso then error("parse_ts: not a timestamp: \($s | tojson)") else $e end;
```

Built into jq: `error`, `fromdateiso8601`, `todate`, `tojson`.

`parse_ts/0`, lines 202 to 224:

```jq
# a timestamp string to UTC epoch seconds (fractions kept). Accepts "YYYY-MM-DD HH:MM:SS" or "T",
# optional fraction, optional "Z" or +HH:MM / +HHMM offset. No offset means UTC (as ServiceNow
# and Splunk's _time strings store it). null and "" give null; anything else is an error, never
# a silent empty: that includes a date or time that does not exist, such as 30 February.
# Unlike strptime("%z"), the offset is applied.
# Fast path: the common 19-character form ("2026-08-12 13:05:00") skips the regex, which was most of
# the cost (at 500,000 rows in the Python jq package, 24.7 s with the regex, 7.5 s without); its
# dashes, colons and digits are still checked, by fromdateiso8601's own format, and a bad one is the
# same error.
def parse_ts:
  if . == null or . == "" then null
  elif length == 19 and (.[10:11] | . == " " or . == "T")
  then . as $s | (.[0:10] + "T" + .[11:19] + "Z") | _ts_exact($s)
  else . as $s
    | (capture("^(?<d>[0-9]{4}-[0-9]{2}-[0-9]{2})[T ](?<t>[0-9]{2}:[0-9]{2}:[0-9]{2})(?<f>[.][0-9]+)?(?<z>Z|[+-][0-9]{2}:?[0-9]{2})?$")
       // error("parse_ts: not a timestamp: \($s | tojson)")) as $m
    | ("\($m.d)T\($m.t)Z" | _ts_exact($s))
      + (if $m.f == null then 0 else ("0" + $m.f | tonumber) end)
      - (if $m.z == null or $m.z == "Z" then 0
         else ($m.z | sub(":"; "")) as $z
         | (($z[1:3] | tonumber) * 3600 + ($z[3:5] | tonumber) * 60) * (if $z[0:1] == "-" then -1 else 1 end)
         end)
  end;
```

Built into jq: `capture`, `error`, `length`, `sub`, `tojson`, `tonumber`. From this library: `_ts_exact`.

`_ts_exact($s)`:

- `. as $iso` keeps the input text under a name; `as` binds a name and leaves the input as it is.
- `(try ($iso | fromdateiso8601) catch null) as $e`: the seconds, or null when the engine refuses the text.
- `if $e == null or ($e | todate) != $iso then error(...)`: refused by the engine, or accepted and printed back as a different date.

`parse_ts`:

- `if . == null or . == "" then null`: nothing in, null out.
- `elif length == 19 and (.[10:11] | . == " " or . == "T")`: the short path. It exists because the regular expression of the general path is the larger part of the cost on a big table, and most timestamps have this form. Its digits, dashes and colons are still checked, by `fromdateiso8601` inside `_ts_exact`.
- `else`: the general path, steps 1 to 5. `$m.z == null or $m.z == "Z"` gives an offset of 0, so no zone means UTC.

---

## cast_columns

**Public function** · `cast_columns($schema)`

Gives the named columns of a table their types: text to number, timestamp or boolean, and anything to string. It is SQL's `CAST(col AS type)` for several columns at once, and Power Query's "Changed Type" step.

### cast_columns: the example

Two rows as they come from a CSV file, where every value is text. The second row has an empty `n` and a missing `t`.

| n | t | b | other |
|---|---|---|---|
| `"12.5"` | `"2026-08-12 13:05:00"` | `"true"` | `"kept"` |
| `""` | null | false | 1 |

```jq
[{n: "12.5", t: "2026-08-12 13:05:00", b: "true", other: "kept"}, {n: "", t: null, b: false, other: 1}]
| cast_columns({b: "boolean", n: "number", t: "timestamp"})
```

```json
[
  {"n": 12.5, "t": 1786539900, "b": true, "other": "kept"},
  {"n": null, "t": null, "b": false, "other": 1}
]
```

In the first row `n` is now the number 12.5, `t` is seconds since 1970 and `b` is the boolean true. In the second row the empty string became null. `other` is not in the schema and is untouched in both rows.

### cast_columns: reading the call

The one argument is a value, an object from column name to type name. The type names are `"number"`, `"timestamp"`, `"string"` and `"boolean"`. The input is the table.

### cast_columns: what happens inside, on the example

Step 1, `$schema | to_entries`: the schema as a list of column and type pairs. The `[]` after it in the code hands them to `reduce` one at a time.

```jq
{b: "boolean", n: "number", t: "timestamp"} | to_entries
```

```json
[
  {"key": "b", "value": "boolean"},
  {"key": "n", "value": "number"},
  {"key": "t", "value": "timestamp"}
]
```

jq and jaq give the pairs in the order the schema was written, and gojq gives them sorted by name. The schema here is written in name order so that both agree. The order does not change the result, because each pair rewrites a different column.

Step 2: for each row, `reduce` starts from the row and rewrites one column per pair. The first row after the `b` pair, after `b` and `n`, and after all three:

```jq
[{n: "12.5", t: "2026-08-12 13:05:00", b: "true", other: "kept"}]
| cast_columns({b: "boolean"}), cast_columns({b: "boolean", n: "number"}), cast_columns({b: "boolean", n: "number", t: "timestamp"})
```

```json
[{"n":"12.5","t":"2026-08-12 13:05:00","b":true,"other":"kept"}]
[{"n":12.5,"t":"2026-08-12 13:05:00","b":true,"other":"kept"}]
[{"n":12.5,"t":1786539900,"b":true,"other":"kept"}]
```

Three tables of one row each. One more column has its type in each.

### cast_columns: what is refused

A value that does not parse is an error naming the column and the value. A number must look like a JSON number, so a leading space is refused. A type name that is not one of the four is an error too.

```jq
([{n: " 12"}] | try cast_columns({n: "number"}) catch .),
([{b: "yes"}] | try cast_columns({b: "boolean"}) catch .),
([{b: "yes"}] | try cast_columns({b: "date"}) catch .)
```

```json
"cast_columns: n = \" 12\" is not a number"
"cast_columns: b = \"yes\" is not a boolean"
"cast_columns: unknown type \"date\" for b"
```

### cast_columns: a column the row lacks

A schema column that a row does not have is added to it as null, so every row comes out with the same columns.

```jq
[{a: "1"}] | cast_columns({a: "number", missing: "number"})
```

```json
[
  {"a": 1, "missing": null}
]
```

### cast_columns: the definition

`cast_columns/1`, lines 226 to 244:

```jq
# cast the named columns of every row. $schema = {column: "number" | "timestamp" | "string" | "boolean"}.
# "" and null become null. A value that does not parse is an error naming the column and value
# (Power Query's rule), never a null. Numbers must look like JSON numbers: jq 1.7.1's tonumber
# accepts " 12" and jq 1.8's refuses it, so the pattern decides instead of the version.
# A schema column that a row lacks is added to it as null, so every row comes out with the same columns.
def cast_columns($schema): _table("cast_columns"; "the input") |
  map(reduce ($schema | to_entries[]) as $c (.;
    .[$c.key] |= (
      if . == null or . == "" then null
      elif $c.value == "number" then
        (if type == "number" then .
         elif type == "string" and test("^-?[0-9]+([.][0-9]+)?([eE][-+]?[0-9]+)?$") then tonumber
         else error("cast_columns: \($c.key) = \(tojson) is not a number") end)
      elif $c.value == "timestamp" then parse_ts
      elif $c.value == "string" then tostring
      elif $c.value == "boolean" then
        (if . == true or . == "true" then true elif . == false or . == "false" then false
         else error("cast_columns: \($c.key) = \(tojson) is not a boolean") end)
      else error("cast_columns: unknown type \($c.value | tojson) for \($c.key)") end)));
```

Built into jq: `error`, `map`, `test`, `to_entries`, `tojson`, `tonumber`, `tostring`, `type`. From this library: `_table`, `parse_ts`.

- `map(reduce ($schema | to_entries[]) as $c (.; ...))`: steps 1 and 2, for each row.
- `.[$c.key] |= (...)`: rewrites that one column in place. `|=` runs the expression on the column's current value and stores the result. On a column the row lacks, the current value is null and the column is created.
- `if . == null or . == "" then null`: null and the empty string become null whatever the type.
- **number:** a number stays. A string must match the pattern of a JSON number before `tonumber` is called. The pattern is there because engines differ on what `tonumber` accepts (`" 12"` is taken by jq 1.7.1 and refused by jq 1.8), and the pattern makes the answer the same on all of them.
- **timestamp:** `parse_ts`, with its errors. **string:** `tostring`. **boolean:** `true` or `"true"`, `false` or `"false"`; anything else is an error.
- The last `else`: an unknown type name is an error naming the type and the column.
