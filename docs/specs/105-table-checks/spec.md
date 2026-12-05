---
spec_id: 105-table-checks
status: CLOSED
closed_as: SHIPPED
since: 2026-11-21
until: null
epic: quality
features: [check-table, check-unique, check-columns]
supersedes: []
superseded_by: null
depends_on: [95-durations-and-time-buckets]
anchors: [05-shapes, 10-conventions]
---

# 105 Checks on a table before its analysis

## Requirements

### Scope

Rule 5 of the conventions is that errors are loud: a number that is not a number stops the run. That holds inside each function, one row at a time. What the library lacks is a way to state, before the analysis, what a table must look like, and to get the violations as rows: a key that repeats, a column that is mostly null, a value outside a range, a field that is not the type the next step expects. The survey of the last twelve months has five items on shape and schema (jq #3540 types in place of values, #3437 JSON Schema validation with 6 reactions, #3644 `haspath`); `type_outline` (0.16.0) answers the first. This spec is for the second, small and deliberately not JSON Schema. It also serves the fourth purpose in the background document: code an AI writes is checked by a named, tested function rather than by hand-written `select`s.

### Requirements

- **R1. `check_unique(key)`**: the rows whose key (a filter, as in the joins) is shared with another row, as rows `{key, count, rows: [row numbers]}`, one per repeated key; null keys are reported once as a group, since a null key never matches in a join and is the usual cause of a lost row. An empty result means unique.
- **R2. `check_columns($spec)`**: `$spec` maps a field name to its rules, `{type: "number" or "string" or "boolean" or "array" or "object", required: true, nullable: false, min, max, in: [...], pattern: "regex"}`, any of them. The result is a table of violations `{row, field, rule, value}`, in row order then field order; an empty result means the table passes. Values are checked as they are (a string `"5"` is not a number: that is the question `cast_columns` answers first).
- **R3. `assert_table($checks)`**: runs the given violation tables (`check_unique(...)`, `check_columns(...)`) and, when any is not empty, stops with an error that names how many violations there are and quotes the first three, for a flow that must not go on with a bad table.
- **R4.** Each function: input check, read-out note, README entry, skill row, cases including a table with every rule broken once; no DuckDB answer (it has constraints, not violation tables); hand-worked values and an independent Python check of the same rules.

### Out of scope

JSON Schema (`$ref`, `oneOf`, nested object rules), cross-table references (a foreign key check is `join_anti` already), and fixing the violations.

## Design

**The violation row.** `{row, field, rule, value}`: row 1-based, the field name, the rule that failed (`type`, `required`, `nullable`, `min`, `max`, `in`, `pattern`) and the value as found. Rows are in table order and then field-name order, sorted so that every engine lists them alike. `check_unique` rows are `{key, count, rows}`, one per repeated key, groups in order of first appearance.

**Why the checks return rows.** Only `assert_table` raises, so that a flow can write the violations to a file for a person to read and decide, instead of stopping at the first. `assert_table(checks)` takes a filter that may give several violation tables (the comma gives two), counts all their rows together, and gives the count and the first three in its message; a pass returns the table unchanged, so it can sit in the middle of a pipeline.

**Ordering of the rules for one value.** A missing field is `required`'s alone and a null is `nullable`'s alone: a missing field is not also reported as null, and a null is not also reported as the wrong type. For any other value the rules `type`, `min`, `max`, `in`, `pattern` are tried in that order; `min` and `max` apply to numbers and `pattern` to strings, so a string in a number field is one `type` violation and not four.

**Worked case.** Rows `{id 1, n 5, s "a", c "x"}`, `{id 1, n null, s "b1"}`, `{id null, n "7", s "zz", c "q"}`, `{id 2, n 200, s 3}` with `n` a number that is not null and at most 100, `s` a string matching `^[a-z]+$`, `c` required and one of x or y give, per row: row 2 `c` required, `n` nullable, `s` pattern; row 3 `c` in, `n` type; row 4 `c` required, `n` max, `s` type. `check_unique(.id)` gives key 1 on rows 1 and 2 and the null on row 3.

**`profile` and these.** `profile` describes a table (present, missing, empty, type per column); `check_columns` judges it against rules the caller states. They do not overlap: describe first, then write the rules.


## Tasks

- [x] 1. Design section with the worked case; `check_unique` (R1). Cases: repeated and null keys, all unique, a key expression, a non-table input; and 300 generated rows against an independent Python implementation (`tests/make_table_checks.py`).
- [x] 2. `check_columns` (R2) and `assert_table` (R3), with cases. Every rule broken once, passing tables, min with `false` and `0`, four error cases for the spec and the rows, `assert_table` passing, with one violation and with several; 369 violations on the 300 generated rows equal to the Python implementation's on all four engines.
- [x] 3. Read-out notes, README, skill, matrix; version. A new page 95 (table checks, twenty pages now), README section, a skill row, a matrix row, a section on `docs/guides/90-reference/10-core-jq.md`, CHANGELOG, version 0.19.0 (committed, not tagged or pushed).

## Log

- 2026-11-21. Drafted from jq #3437 and #3540 in the survey and from rule 5.
- 2026-11-21. Shipped as 0.19.0: 290 cases, equal on jq 1.7.1, gojq, jaq and the Python package (jq 1.8.2). The first version of `check_columns` returned nothing, not an empty list, for a spec with no mistakes, because a validation written as `(generator) as $_` binds nothing when the generator is empty; the checks are collected into lists first. `assert_table`'s message sorts the keys of each violation so that it reads the same on gojq, which sorts them, and on the others.
