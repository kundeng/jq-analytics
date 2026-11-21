---
spec_id: 105-table-checks
status: DRAFT
closed_as: null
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

To be written when the spec opens: the violation row shape, why the checks return rows and only `assert_table` raises (so that a flow can write them to a file and a person can read them), how the rules are ordered, the worked case on the library's made-up service requests with one of each violation, and what `profile` already says (present, missing, empty, type per column) so that the two do not drift: `profile` describes, `check_columns` judges.

## Tasks

- [ ] 1. Design section with the worked case; `check_unique` (R1).
- [ ] 2. `check_columns` (R2) and `assert_table` (R3), with cases.
- [ ] 3. Read-out notes, README, skill, matrix; version.

## Log

- 2026-11-21. Drafted from jq #3437 and #3540 in the survey and from rule 5.
