# Product: what the jq analytics library is for

A jq library for everyday analytic work on JSON and YAML as it arrives, nested and with every value a string: joins, grouping, statistics, time zones, state over time, trees, graphs and reports at several levels, and the reshaping that comes before and after them, short of fitting a model. Public at github.com/kundeng/jq-analytics, MIT.

## Who it is for

- People who already reach for jq on API replies, logs and exports, and keep hand-writing the same `reduce` for a count per key, a join or a median.
- Readers learning jq's own model and the analytic ideas behind the functions (joins and nulls, windows, as-of joins, intervals, measures at several levels).
- Agents that write analysis code, and the people who check that code.

## Purposes

1. **Learning.** Every definition has a read-out with an example, the result after each step and the code; `docs/guides/10-jq-basics/05-primer.md` teaches jq's own model from the questions people ask, and the Learn chapters and cases in `docs/guides/` build on it.
2. **Practical answers to the questions people ask about jq** (`docs/history/research-2026-11-19-questions.md`): grouping, joins across files, dates and time zones, CSV in and out, what changed, as one named call each instead of a hand-written `reduce`.
3. **Glue between raw data and heavier analysis.** It turns nested replies and logs into typed tables and hands them on in the form the next tool reads (CSV, rows for DuckDB or pandas, nodes and links for a graph tool), and says where it stops (below).
4. **A tested vocabulary for code an AI writes.** The same functions run in jq and, through the Python package, in Python pipelines. An agent that calls a named, tested function writes code that varies less between runs, fails loudly, and reads at a glance; the agent skill in `skills/jq-analytics/` says which function answers which question.

## What holds for every release

- **It runs where jq runs:** one file, nothing to install beyond jq, the same answer on jq 1.7.1, jq 1.8.2, gojq, jaq and the Python `jq` package.
- **Its answers can be checked:** every function is tested against DuckDB (or an independent Python implementation where SQL has no equivalent) on made-up data built to hit the edge cases; nulls follow SQL's rules; errors name the function and the value.
- **It fits an audit trail:** a program is a short line of text that gives the same answer when rerun.
- **It sits beside core jq, not over it:** no name shadows a jq builtin on any engine, and where core jq already answers a question well, `docs/guides/90-reference/10-core-jq.md` says so instead of adding a function.
- The rules every function keeps are `docs/design/10-conventions.md` and the README's "Rules that hold everywhere".

## Where it stops

- Past about 200,000 rows, or when the same data answers many questions, grouping, windows and plain joins belong in a columnar engine such as DuckDB (measurements: `docs/design/10-conventions.md`, "How far it goes").
- Fitting models is out of scope.
