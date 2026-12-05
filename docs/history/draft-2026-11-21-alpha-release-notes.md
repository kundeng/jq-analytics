# Release notes draft: alpha

Draft. Not published: the tag, the release and every post wait for the author.

analytics.jq is a one-file jq library of 143 functions for the questions people usually send to SQL or pandas: joins on a key, a condition or a time, grouping with medians and percentiles, windows, time zones, who held something at a time, state over time, trees, graphs, reports at several levels, and the reshaping before and after (CSV in and out, API replies to tables).

- Runs on jq 1.7.1 and 1.8.2, gojq 0.12.20 and jaq 3.1.2: the same 390 cases pass on all four, and answers are checked against DuckDB.
- One file, nothing to build: `jq -L <dir> 'include "analytics"; …'`.
- Every function has a read-out page with an example, each step's result and the code.
- Past about 200,000 rows, hand the heavy step to a database; the library's own limits are written down (`docs/design/10-conventions.md`).
- Written with an AI coding agent from specs the author reviewed; how it was checked is in the README.

What changed since 0.15.0: replies from APIs (paged, GraphQL, JSON:API, aggregation buckets, several calls), `type_outline`, `merge_docs`, the input-type check, the primer, and the pages on core jq (`docs/guides/90-reference/10-core-jq.md`) and where the engines differ (`docs/guides/90-reference/15-engines.md`). The full list is in `CHANGELOG.md`.
