# Changelog

Every released version, newest first. The sprint is the number of the spec in `docs/specs/` that built it; the design behind each is in `docs/design/` and, per family, `docs/guides/90-reference/05-families/`. Versions up to 0.16.1 are committed; tags and releases are published by the owner.

## 0.23.1

A fix found by tutorial case 2. `rows_from_connection(conn; true)` now reads a null connection as no rows even when the input holds no `errors`: a connection inside a row (each pull request's `reviews`) comes back null when GraphQL could not load it, and the reason is in the errors of the enclosing reply, which the row does not carry. The one-argument form still stops on a null connection, and its message now says to pass `true` when the null is expected. Case 2's hand-written null test is gone.

## After 0.23.0, not a release

Sprint 124. The tutorial's second part: five cases under `docs/guides/20-cases/`, each from an API reply as returned (paged REST, a GraphQL connection with a connection inside it, a list call with a call per item and a second system, side-loaded JSON:API records, aggregation buckets) to a finished answer, with the table after every stage and the plain-jq attempt run beside it. Every output on the pages is written and compared by `tools/check_primer.py`, which now runs a block on a fixture, continues a named block, and writes outputs with `--write`; each case's answer is a test case with a DuckDB answer (388 cases). The tutorial outline is in two parts and at 0.23.0; the family read-out pages name the cases that use their functions; the README opens on the short form of case 1. No function changed, so no version.

## 0.23.0

Sprint 123. `time_between` (elapsed time between two moments as a fraction of a week, day, hour, minute or second) and `split_duration` (seconds as numbers per unit, for all five units or a chosen list). `hours_between` and `format_duration` are unchanged.

## 0.22.0

Sprint 122. Quality checks before the cast: `check_where` and `check_rows` (the cells or rows a predicate picks, as violation rows), `quality_report` (one row per field and rule), `replace_where` (set the cells a predicate picks), and `one_of` (membership, for the predicates).

## 0.21.0

Sprint 115. The rest of SQL's window functions, for `window`: `dense_rank_by`, `percent_rank_by`, `cume_dist_by`, `ntile`, `running_min`, `running_max`, `running_count`, `first_of`, `last_of`.

## 0.20.0

Sprint 110. `business_calendar` (fiscal year and business days from options), `business_days_between` and `add_business_days`.

## 0.19.0

Sprint 105. `check_unique`, `check_columns` and `assert_table`: a table's rules stated as data and its violations returned as rows.

## 0.18.0

Sprint 100. `rolling` (a trailing window over a span of time), `fill_down` (with an age limit) and `fill_up`, as window functions.

## 0.17.0

Sprint 95. `time_bucket` (the start of the hour, day, week, month, quarter or year in a zone, daylight saving included), `parse_duration` and `format_duration`.

## 0.16.1

Sprint 75. `docs/guides/90-reference/10-core-jq.md` and `docs/guides/90-reference/15-engines.md`; two cases for engine differences; no function changed.

## 0.16.0

Sprint 70. Replies from APIs: `rows_from_pages`, `rows_from_connection`, `resolve_refs`, `rows_from_buckets`, `rows_from_calls`; `type_outline`, `merge_docs`.

## 0.15.2

Sprint 68. Each family's design beside its code; no change to the library.

## 0.15.1

Sprint 67. The primer, the surveys, the tutorial outline brought up to date.

## 0.15.0

Sprint 65. From the survey of common questions: `to_csv(null)`, `to_tsv`, `to_table`, `from_csv`, `rows_from_arrays`, `drop_empty`, `diff_docs`, `flatten_paths`, `unflatten_fields`, `format_local`.

## 0.14.0

Sprint 60. Every table and list function checks its input.

## 0.13.1

Sprint 62. `join_overlap` reads a null end as still open.

## 0.13.0

Sprint 61. `rename_fields`, `prefix_fields`.

## 0.12.0

Sprint 59. A flat join keeps both values of a field name on both sides, the right one as `name_right`.

## 0.11.0

Sprint 58. The skill for agents.

## 0.10.0, 0.10.1

Sprint 57. Seven functions renamed, no change in behaviour.

## 0.9.0 to 0.9.4

Sprint 55. The fifteen findings of the read-out fixed; then documentation and read-out only.

## 0.8.1

Sprint 45. The code read-out, a tutorial outline; no change to the library.

## 0.8.0

Sprint 40. `similarity`, `join_fuzzy`.

## 0.7.0

Sprint 35. `mode`, `value_counts`, `histogram`, `corr`, `profile`, `diff_tables`.

## 0.6.0

Sprint 30. `hops`, `shortest_path`, `topo_order`; tree and graph functions rewritten for speed.

## 0.5.0

Sprint 25. Funnels, cohorts and retention.

## 0.4.0

Sprint 20. `calendar` and `on_calendar`.

## 0.3.0

Sprint 15. Intervals from events, `join_within`, merging and concurrency.

## 0.2.0

Sprint 10. Ten converters between shapes.

## 0.1.2

Sprint 05. The shapes model as a design document; a test that no function has a builtin's name.

## 0.1.0, 0.1.1

Sprint before the sprints. Math, types, time zones, grouping, joins, windows, reshape, state machines, trees, graphs, measures; one file.
