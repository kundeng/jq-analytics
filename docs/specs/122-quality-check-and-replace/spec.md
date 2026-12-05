---
spec_id: 122-quality-check-and-replace
status: CLOSED
closed_as: SHIPPED
since: 2026-11-23
until: null
epic: quality
features: [check-where, check-rows, quality-report, replace-where, one-of, cast-columns-report]
supersedes: []
superseded_by: null
depends_on: [105-table-checks]
anchors: [05-shapes, 10-conventions]
---

# 122 Quality checks with predicates, a quality report, and replace

## Requirements

### Scope

Data from a CSV file, a log export or a ticketing system carries markers for "missing" (`N/A`, `NA`, `9999`) beside real defects (a date that does not exist, a number with a leading space, a value out of range). Today the library has two answers, both all-or-nothing: `cast_columns` stops at the first bad cell, and `check_columns` (spec 105) judges a table against a fixed JSON vocabulary of seven rules, which cannot name a marker or state a rule the vocabulary lacks.

This sprint adds three stages a program runs in order, each its own function, each leaving the earlier stage's data as it was:

1. **Check**: find cells (or rows) that a predicate picks out, under a rule name the user chooses. The table is not changed. The answer is violation rows, the same shape `check_columns` gives, so both kinds can be listed together.
2. **Report**: turn violation rows into a quality report a person reads: one line per column and rule, with the count, the values and the rows.
3. **Replace**: set the cells a predicate picks out to a new value, the step R (`na_if`, `replace_na`, `case_when`) and Power Query (`Table.ReplaceValue` with a replacer function) provide.

Then the cast, as now. A cast that keeps going and lists what it could not read (`cast_columns_report`) is an optional task.

Decided with the owner on 2026-11-23: `docs/decisions/2026-11-23-03-error-values-beside-raising.md` (the thread on the Types page, then chat). The sprint runs before the alpha (125).

### Mental model and invariants

- The owner's frame: a quality check exists to produce a quality report, so its output is structured and easy to use; the check is flexible because it takes predicate filters; replace takes predicate filters too; the cast comes after.
- A check never changes the data. A marker stays in the data until the user replaces it.
- A predicate is any jq filter run on the cell's value (or, for a row check, on the row). The library does not guess what a marker is.
- The check rows and the report are tables: one shape, readable by every other function of the library and writable to a file.
- Nothing becomes null unless the user's replace says so (README rule 4).

### Requirements

- **R1. `check_where($field; pred; $rule)`**: for each row of the input table (a list of objects), when `.[$field] | pred` is true, a violation row `{row, field, rule, value}`; `row` counts from 1 as in `check_columns`, `value` is the cell as it is. `$field` is a field name or a list of names (each checked in turn). A row without the field is passed `null`. Rows come out in row order, then in the order of `$field`. A predicate that raises an error stops the check with the error, naming the field and the row.
- **R2. `check_rows(pred; $rule)`**: for a rule across fields (a close time before the open time), when the row passes `pred`, a violation row `{row, field: null, rule, value: <the row>}`.
- **R3. `quality_report`**: the input is a list of violation rows (from R1, R2, `check_columns` or `check_unique`, concatenated with `+`); the output is one row per field and rule, in field then rule order: `{field, rule, count, distinct, values, rows}`. `values` lists the distinct values, at most 10, sorted by their JSON text; `distinct` is how many there were; `rows` is every row number. An empty list gives `[]`.
- **R4. `replace_where($field; pred; new)`**: the table with each cell where `.[$field] | pred` is true set to the cell piped through `new` (so `null`, a constant, or a computation from the old value); other cells, other fields and the row order unchanged. `$field` is a name or a list. A row without the field is left without it.
- **R5. `one_of($values)`**: true when the input equals one of `$values`, compared as JSON (`"9999"` and `9999` differ). It exists because `IN` is missing from jaq and the predicates of R1 to R4 are mostly membership tests.
- **R6. What a replace changed is the check with the same predicate, run first.** No second output; the design shows the pattern (`check_where` then `replace_where` with the same arguments).
- **R7 (optional). `cast_columns_report($schema; $opts)`**: as `cast_columns`, but a cell that does not read is set to `$opts.default` (null when absent) and recorded; the output is `{rows, errors}`, `errors` being violation rows with rule `"cast"` and the message. `cast_columns/1` is unchanged.
- **R8.** Each function: input checks as the rest of the library (`_table`), cases checked against DuckDB on the five engines, an entry in the README and the agent skill, and its read-out on the Types page (below).

### Where the read-out goes

On the Types page (family `types`, page `10-types.md`), placed so the page reads in program order: check, report, replace, then `parse_ts` and `cast_columns`. The page's "What it is for" is rewritten for the whole stage from raw text to typed table. A family of its own before Types was the other option the owner named; it is not taken because page numbers follow the order of sections in `analytics.jq`, so a new section before `types` renumbers every page after it (10 to 95 become 15 to 100) and the links to them. `check_columns` and `check_unique` stay on the Table checks page (95), which links to the new functions and is linked from them.

### Out of scope

Guessing markers (finding `9999` without being told), checks over several tables (foreign keys: `join` and `check_unique` cover it), a stored rule set or schema file, and HTML or chart output of the report.

## Design

### The stages on one table

```mermaid
flowchart LR
  R["raw rows<br/>(all text)"] --> C["check_where / check_rows<br/>(table unchanged)"]
  C --> V["violation rows<br/>{row, field, rule, value}"]
  V --> Q["quality_report"]
  R --> P["replace_where<br/>(the user's choice)"]
  P --> K["cast_columns"]
  K --> T["typed table"]
  CC["check_columns, check_unique<br/>(spec 105)"] --> V
```

The worked example, five rows as a CSV gives them:

| id | temp | opened |
|---|---|---|
| 1 | `"21.5"` | `"2026-08-12 13:05:00"` |
| 2 | `"N/A"` | `"2026-02-30 00:00:00"` |
| 3 | `"9999"` | `""` |
| 4 | `" 12"` | `"NA"` |
| 5 | `"-80"` | `"2026-08-13 09:00:00"` |

```jq
(check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "missing marker")
 + check_where("temp"; type == "string" and . != "" and (one_of(["N/A", "9999"]) | not)
                       and (test("^-?[0-9]+(\\.[0-9]+)?$") | not); "not a number")
 + check_where("temp"; (tonumber? // null) as $n | $n != null and $n != 9999 and ($n < -60 or $n > 60); "out of range"))
| quality_report
```

| field | rule | count | distinct | values | rows |
|---|---|---|---|---|---|
| opened | missing marker | 1 | 1 | `"NA"` | 4 |
| temp | missing marker | 2 | 2 | `"9999"`, `"N/A"` | 2, 3 |
| temp | not a number | 1 | 1 | `" 12"` | 4 |
| temp | out of range | 1 | 1 | `"-80"` | 5 |

Then the program decides: `replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null) | cast_columns({opened: "timestamp", temp: "number"})` still stops, at row 2's 30 February (`parse_ts: not a timestamp`); row 4's `" 12"` is the other defect no marker rule covers. That is the cast doing its job; R7 is for the program that wants every row and the list instead.

These outputs are from a prototype of R1, R3, R4 and R5 run on jq 1.7.1, gojq and jaq on 2026-11-23, identical on the three; the cases of this sprint fix them for all five engines.

### Pseudocode

```
check_where($field; pred; $rule):
  fields = [$field] if a string else $field
  for (i, row) in enumerate(input):
    for f in fields:
      v = row[f]                      # null when absent
      if v | pred: emit {row: i+1, field: f, rule: $rule, value: v}

quality_report:
  group input by [field, rule], sorted
  each group -> {field, rule, count: n, distinct: k,
                 values: first 10 of sorted distinct values, rows: [row...]}

replace_where($field; pred; new):
  for row in input:
    for f in fields: if row has f and (row[f] | pred): row[f] = row[f] | new
```

### APIs and interfaces

| Function | Input | Output | Errors |
|---|---|---|---|
| `check_where($field; pred; $rule)` | table | violation rows | not a table; `$field` not a string or list of strings; `$rule` not a string; an error in `pred`, with field and row |
| `check_rows(pred; $rule)` | table | violation rows, `field: null` | as above |
| `quality_report` | violation rows | report rows | an item without `row`, `field` or `rule` |
| `replace_where($field; pred; new)` | table | table | as `check_where` |
| `one_of($values)` | any value | boolean | `$values` not a list |
| `cast_columns_report($schema; $opts)` (optional) | table | `{rows, errors}` | as `cast_columns`, for the schema |

### Change map

- `src/jq_analytics/analytics.jq`, section `types`: the five definitions (six with R7), before `parse_ts`.
- `tests/cases.json` and `tests/sql/`: cases against DuckDB (`CASE WHEN`, `GROUP BY field, rule`, `TRY_CAST` for R7).
- `docs/guides/25-families/notes/types.md`: the design section rewritten for the stage; one note per new function.
- `docs/guides/25-families/notes/table-checks.md`: a line linking to the predicate checks.
- README, `skill/`, CHANGELOG, `docs/design/feature-matrix.md` rows for the features above.

### Verification

`uv run --with jq==1.13.0 --with duckdb==2.0.0 python tests/run_tests.py` on the five engines; `python tools/readout.py --family=types --family=table-checks <engines>`; the worked example above as a `jq run` block on the Types page, the same output on every engine.

## Tasks

- [x] 1. Foundation
  - [x] 1.1 `one_of` with cases (R5).
- [x] 2. Core
  - [x] 2.1 `check_where` and `check_rows` with cases, including a missing field, a list of fields, and an error in the predicate (R1, R2).
  - [x] 2.2 `quality_report` with cases, including `check_columns` rows mixed in and the cap of 10 values (R3).
  - [x] 2.3 `replace_where` with cases, including a computed replacement and a row without the field (R4, R6).
  - [ ]* 2.4 `cast_columns_report` with cases against DuckDB's `TRY_CAST` (R7).
- [x] 3. Tests
  - [x] 3.1 The worked example as one case on the five engines.
- [x] 4. Docs
  - [x] 4.1 Types page: design section rewritten for the stage; notes for each function; read-out rebuilt (R8).
  - [x] 4.2 Table checks page link; README; skill; CHANGELOG; feature matrix.

## Log

- 2026-11-23: drafted from decision 2026-11-23-03 and the owner's direction in chat; placed before the alpha (125), which now depends on it.
- 2026-11-23: ACTIVE. Runs on its own branch (`claude/spec-122-quality-check-8cc2bb`, its own worktree) beside spec 123 by the owner's word on 2026-11-23: owner exception. The branches are merged into `main` after specs 115 and 120, and spec 125 verifies them together.
- 2026-11-23: tasks 1.1, 2.1, 2.2, 2.3 and 3.1. `one_of`, `check_where`, `check_rows`, `quality_report`, `replace_where` in section `types` before `parse_ts`, with internal helpers `_fields`, `_rule`, `_picked`, `_json_text`. 43 new cases (11 answered by DuckDB from `tests/sql/quality_*.sql`, the worked example among them as `quality_report_worked_example`); 347 of 347 pass on jq 1.7.1, jq 1.8.2, gojq 0.12.20, jaq 3.1.2 and the Python package 1.13.0.
- 2026-11-23: decided by the agent while building; the owner may reverse. (1) A predicate picks a cell when any of its outputs is neither false nor null, so a predicate with no output picks nothing. (2) `quality_report` reads a `check_unique` row `{key, count, rows}` as one violation per row number with field null, rule `"unique"` and the key as the value: R3 lists `check_unique` as a source, and its rows have no `row`, `field` or `rule`. (3) Distinct values are told apart as JSON values and sorted by JSON text with object keys sorted, because gojq writes keys sorted and the other engines in written order. (4) A `new` in `replace_where` that gives no value is an error naming the field and row; the engines disagree on what an update to nothing does. (5) Error cases that quote a field name compare the whole message inside `try ... catch`, because jaq escapes quotes in the text it prints.
- 2026-11-23: tasks 4.1 and 4.2. Types notes: the design section rewritten for the stage (check, report, replace, cast) with the worked example as a `jq run` block, and a note for each new definition; `python tools/readout.py --family=types --family=table-checks` on jq 1.7.1, jq 1.8.2, gojq and jaq built pages 10 and 95 with every run equal on the four. Table checks notes link to the predicate checks. README (Types section, two generated examples, `tools/reference_examples.py`: 79 examples the same on four engines), `docs/guides/30-core-jq.md` (a section; `tools/check_core_jq.py`: 132 public functions, 0 not named), the skill in `skills/jq-analytics/` (`tools/skill_build.py`: 139 functions, 8 runs, 92 names), CHANGELOG and the feature matrix. `_json_text` sits beside `quality_report` so that the page reads check, report, replace.
- 2026-11-23: task 2.4 (`cast_columns_report`, R7) is optional and not built. It has to call `parse_ts` and the cell rules of `cast_columns`, so its definition goes after them, a second place in `analytics.jq` away from this sprint's one block before `parse_ts`; the branch is merged later over another sprint's uncommitted changes to the same file, and the owner has not settled whether the function is wanted now (decision 2026-11-23-03). If it is wanted, it is a small sprint of its own after the merge.
- 2026-11-23: left for the merge, on purpose: the case counts in the README (304) and the version number. Both change in sprints 115, 120 and 123 as well, so they are set once when the branches meet (347 cases on this branch); the CHANGELOG entry is headed "Not yet numbered: sprint 122".
- 2026-11-23: closed as SHIPPED. R1 to R6 and R8 are built and verified: 347 of 347 cases on the five engines (43 new, 11 with a DuckDB answer), final run on the commit that moved `_json_text`. Commits on `claude/spec-122-quality-check-8cc2bb`, not pushed and not merged.
- 2026-11-23: branch merged into `main` after 115 by the coordinating session; released as 0.22.0. On merged `main`: 383 of 383 cases on five engines, 143 public functions, every read-out page rebuilt, the primer, shapes, core-jq and recipe page checks without a difference.
