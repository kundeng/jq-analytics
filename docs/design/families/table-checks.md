### What it is for

Four definitions that state what a table must look like and give the violations as rows. Every other function stops on a value it cannot use, one row at a time; these check the table before the analysis, and say all that is wrong, not the first thing. They answer "does any key repeat", "does every row have a number in `n` between 0 and 100", "which rows have no code or a code that is not on the list", and, in a flow that must not go on with a bad table, "stop here and say what is wrong".

```jq run
[{id: 1, n: 5, c: "x"}, {id: 1, n: 250, c: "q"}, {id: 2, n: null}]
| check_unique(.id), check_columns({n: {type: "number", nullable: false, max: 100}, c: {required: true, in: ["x", "y"]}})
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

## check_unique/1
<!-- code: 33de593e -->

The rows whose key is shared with another row, one result row per key: the key, how many rows have it, and their numbers (1-based, in the table's order).

### The example

```jq run
[{id: 1, host: "a"}, {id: 2, host: "b"}, {id: 1, host: "c"}, {id: null, host: "d"}, {id: 3, host: "A"}]
| check_unique(.id), check_unique(.host | ascii_downcase)
```

The first result lists the key 1 on rows 1 and 3, and the null on row 4, which is reported although only one row has it. The second result takes the key through `ascii_downcase`, so `"a"` on row 1 and `"A"` on row 5 are the same key: the key is a filter, as in the joins.

### What is refused

A table that is not an array of rows: `{id: 1} | check_unique(.id)` stops and says to pass the whole table, as every table function does.

### The definition

<!-- definition -->

- `to_entries[] | {n: (.key + 1), k: (.value | key)}` numbers the rows from 1 and takes each key.
- `group_by(.k | tojson)` groups by the key's JSON text, so `1` and `"1"` are two keys, as in the joins; `map(select(.count > 1 or .key == null))` keeps the repeated keys and the null group.
- `sort_by(.rows[0])` puts the groups in the order their first row appears, the same on every engine (`group_by` sorts by key).

## _check_rules/0, check_columns/1
<!-- code: 987cd65f -->

A table's violations of the rules given for its fields, as rows `{row, field, rule, value}`.

### The example

```jq run
[{n: 5, s: "a", c: "x"}, {n: null, s: "b1"}, {n: "7", s: "zz", c: "q"}, {n: 200, s: 3}]
| check_columns({n: {type: "number", nullable: false, max: 100}, s: {type: "string", pattern: "^[a-z]+$"}, c: {required: true, in: ["x", "y"]}})
```

Row 2 has no `c` (required), a null `n` (not nullable) and an `s` of `"b1"`, which does not match the pattern. Row 3's `n` is the string `"7"`, so its type is wrong and `max` is not looked at (it applies to numbers), and its `c` is not on the list. Row 4 has no `c`, an `n` over the maximum, and an `s` that is a number. Row 1 passes, and `s` of `"zz"` in row 3 passes.

The rules, each optional: `type` (`number`, `string`, `boolean`, `array`, `object`), `required` (the field must be present), `nullable` (`false`: null is a violation), `min` and `max` (for numbers), `in` (a list of allowed values), `pattern` (a regular expression a string must match).

### What is refused

```jq run
(try ([{n: 1}] | check_columns({n: {foo: 1}})) catch .), (try ([{n: 1}] | check_columns({n: {type: "int"}})) catch .)
```

### The definition

<!-- definition -->

- The three checks at the top (`as $_` on a collected list) stop on an unknown rule, an unknown type or an `in` that is not a list before any row is read, so a mistake in the spec is not reported once per row.
- Per row and per field, in sorted field order: a missing field is `required`'s alone; a null is `nullable`'s alone; for any other value the rules `type`, `min`, `max`, `in` and `pattern` are tried in that order, each producing a violation row of its own.
- `in` uses `index([$v])`, which compares by value, so `1` is not `"1"`.

## _sorted_text/0, assert_table/1
<!-- code: aa08f1a8 -->

The table, unchanged, when no check finds anything; otherwise an error with the count and the first three violations. For a flow that must not go on with a bad table.

### The example

```jq run
[{id: 1}, {id: 2}] | assert_table(check_unique(.id), check_columns({id: {type: "number"}})) | length,
(try ([{id: 1}, {id: 1}] | assert_table(check_unique(.id))) catch .)
```

`checks` is a filter that may give several violation tables (the comma gives two here); all their rows are counted together. A pass returns the table, so `assert_table` can sit in the middle of a pipeline.

### The definition

<!-- definition -->

- `_sorted_text` writes a violation as JSON text with its keys sorted, so that the message reads the same on every engine (gojq sorts keys and the others keep the order they were written in); a nested object inside a value is written as it is.
- `[$t | checks | .[]]` runs the checks on the table and collects the violation rows of every table they give.
- With none, the table is returned; with any, `error` gives the count (with "violation" in the singular for one) and the first three as JSON text.
