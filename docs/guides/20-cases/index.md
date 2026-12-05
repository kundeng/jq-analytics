---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@22d1c30
  - docs/design/05-shapes.md@22d1c30
---

# Part two of the tutorial: from an API reply to an answer

Five cases. Each starts from a reply as an API returns it and ends at the answer to one question, with the table shown after every stage. They are the second part of the tutorial; the first part ([the outline](../../steering/tutorial-outline.md)) teaches the functions one family at a time. Start here if you have a reply in hand, and follow a function's link back when you want to know how it works.

The replies are made up, in the shape each API documents. No call is made: fetching, authentication, retries and following the next-page link are the caller's, and each case starts from the replies the caller kept.

## The cases

| Case | The reply | The question | Functions |
|---|---|---|---|
| [1. A paged REST reply](01-paged-rest.md) | three pages of incidents under `result` (the ServiceNow kind), a row on two pages, `N/A` and `""` for a missing time, a field that is a number in some rows and text in others | the median days to close per assignment group, and which rows were left out and why | `type_outline`, `rows_from_pages`, `check_where`, `check_rows`, `one_of`, `quality_report`, `replace_where`, `cast_columns`, `time_between`, `group_agg`, `count_nonnull`, `median` |
| [2. A GraphQL connection](02-graphql-connection.md) | two pages of pull requests as `edges[].node` (the GitHub kind), each with a `reviews` connection inside it, and an `errors` array beside partial data in the second reply | the median hours from opening a pull request to its first review, per author, and which pull requests have no such number | `type_outline`, `rows_from_connection`, `unnest_outer`, `cast_columns`, `group_agg`, `min_nonnull`, `time_between`, `count_nonnull`, `median` |
| [3. A list call, a call per item, a second system](03-list-then-detail.md) | a ticket list, one detail reply per ticket kept as `{request, response}` with one failed call, and two pages of an inventory API under another envelope | tickets per device model, and the tickets with no device and why | `type_outline`, `rows_from_calls`, `rows_from_pages`, `join_left`, `join_anti`, `group_agg` |
| [4. Side-loaded records](04-side-loaded.md) | one JSON:API reply: orders pointing to customers and products by type and id, the records once in `included`, an id shared by a customer and a product, one pointer with no record | revenue per customer segment with each segment's share, and the orders with no segment | `type_outline`, `resolve_refs`, `flatten_fields`, `rename_fields`, `unnest`, `rollup`, `measure`, `share_of`, `without_filter` |
| [5. Aggregation buckets](05-buckets.md) | one search reply of the Elasticsearch kind: errors counted per service and then per hour as nested `buckets`, keys in milliseconds, one service with no bucket for the first hour | a service-by-hour table with the empty hour as 0, and each service's share of all errors | `type_outline`, `rows_from_buckets`, `fill_grid`, `format_local`, `pivot`, `rollup`, `measure`, `share_of`, `without_filter` |

## How every case page is built

```mermaid
flowchart LR
  Q[the question] --> R[the reply, in full]
  R --> O[type_outline of it]
  O --> A[the answer, before the program]
  A --> H[a hand check]
  H --> S[the program, stage by stage, with each stage's table]
  S --> M[what plain jq does with the same reply]
  M --> W[the whole program]
  W --> F[the functions used, with links]
```

The answer comes before the program, so each stage can be read knowing what it has to produce.

## How the pages are checked

Every json block on a case page is written by a run and compared on three engines; none is typed in. `tools/check_primer.py --library <page> <engines>` runs each jq block and fails on any difference, and with `--write` it writes the outputs into the page. A block starts with up to three comment lines that say how it is run:

| Line | Meaning |
|---|---|
| `# input: <file>` | the program reads this file, a reply under `tests/fixtures/cases/` |
| `# name: <name>` | later blocks refer to this one by name |
| `# after: <name>` | the block continues the named one: its program is that block's program, a pipe, then this block |

So a stage that says `# after: unwrap` runs on the table the stage named `unwrap` printed. To run a stage yourself, put the lines of the stages it follows above it, or run the whole program at the end of the page:

```bash
jq -L src/jq_analytics 'include "analytics"; <the program>' tests/fixtures/cases/<the reply>.json
```

Each case's whole program is also a case of the test run (`tests/cases.json`), where its answer is compared with the same answer computed by DuckDB (`tests/sql/case_*.sql`) on five engines. `cases.json` in this folder is the one list of case, page, functions and test case; the check holds each page to it.
