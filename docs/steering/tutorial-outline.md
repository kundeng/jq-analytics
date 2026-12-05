---
audience: readers learning jq and the library
status: review
written_from:
  - src/jq_analytics/analytics.jq@b7c1376
  - README.md@b7c1376
  - docs/specs/45-read-out-and-teaching/spec.md@9d451ba
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@b7c1376
---

# Tutorial outline

The plan of the tutorial on `analytics.jq`, as of version 0.23.0. The library is for learning, for practical answers to the questions people ask about jq, as glue between raw data and heavier analysis, and as a tested vocabulary for code an AI writes; the tutorial serves the first two. It has two parts, after the primer:

| Part | What it is | State |
|---|---|---|
| One | thirteen chapters, one idea each, on one made-up service desk, from one clean table to data nobody explained | written: [`15-learn/`](../guides/15-learn/index.md) |
| Two | five cases, each from a reply as an API returns it to the answer to one question | written: [`cases/`](../guides/20-cases/index.md) |

```mermaid
flowchart LR
  P[primer:<br/>jq's own model] --> O["Part one: 13 chapters<br/>one idea each"]
  P --> T["Part two: 5 cases<br/>a reply to an answer"]
  T -- "each function used links to its chapter" --> O
  O -- "each chapter names the cases that use it" --> T
```

A reader learning the library starts with part one. A reader with a reply in hand starts with a case in part two and follows the links back for any function they want explained. Each row of a chapter below says the question it answers, the made-up data it runs on, the functions it introduces, the hand check the reader can do before running anything, and the cases that use what it teaches.

## Who it is for, and what they leave with

A reader who can write a jq filter with `map` and `select`, has data arriving as JSON or YAML, and has been answering questions about it with ad hoc jq or by pasting into a spreadsheet. After the tutorial they can:

- say which shape their question needs (a table, intervals, a tree, a graph, a star) and get their data into it;
- write the program for it from the library's functions, with nulls, time zones and ties decided by stated rules;
- check the answer by hand on a few rows;
- tell when the data has outgrown jq and what to hand to the next tool.

## Before chapter 1: the basics

Most questions people ask about jq are not analytic: they are about jq's model of evaluation (one value in, one or many out; `select` dropping a value; several values inside `if` or an object) and about the shell (quotes, `--arg`, loops). `docs/guides/10-jq-basics/05-primer.md` covers those, from the two surveys in `docs/history/research-2026-11-19-questions.md`, and the tutorial assumes it. A reader who can already explain why `.[] | length` prints once per row can skip it.

Each chapter below opens on a question people really ask (its source is in the survey page) and ends with the hand-written jq answer it replaces, where that answer exists.

## Part one: how every chapter is built

```mermaid
flowchart LR
  Q[the question, in one sentence] --> D[six to ten input rows, shown in full]
  D --> A[the answer the chapter builds toward, shown in full]
  A --> H[a hand check: the answer derived from the rows on paper]
  H --> P[the program, one stage at a time, with each stage's output]
  P --> W[what goes wrong with plain jq, where a real pitfall exists]
  W --> X[two exercises with their expected answers]
```

The answer comes before the program. A reader who has derived the answer by hand reads each stage of the program knowing what it has to produce.

Two rules for the writing:

- **One scenario throughout.** A made-up IT service desk: requests with open and resolve times, the groups and sites they belong to, the devices on its network. Each chapter adds a table to it. No real names or values.
- **Every output shown is produced by a run.** The tutorial's code blocks are built like the README's examples, the read-out's runs and the case pages: a script runs them on each engine and writes the outputs in. Nothing is typed in by hand.

## Part one: the chapters

| # | Chapter | The question | Data | Introduces | Hand check | Cases that use it |
|---|---|---|---|---|---|---|
| 1 | Groups | Typical duration and its spread, per support group | the same 6, three groups, one group null | `group_agg`, `quantile_disc`, `quantile_cont`, `stddev_samp`, `min_nonnull`, `max_nonnull` | one group's median two ways, to show the two rules differ | 1, 2, 3 |
| 2 | Two tables | Which site does each request belong to, and which requests have no site? | requests and 3 sites in one stream with a type field; one request with an unknown site, one site with no requests | `split_by`, `shape`, `lookup`, `join_inner`, `join_left`, `join_anti`, `join_nest`, `join_on` | the row count of each join predicted before running | 3 |
| 3 | Order within a group | Each request's place in its group's queue, its rank by duration, the gap since the previous one, and the mean of the last hour | 8 requests in 2 groups, one with a missing value | `window`, `row_number`, `rank_by`, `dense_rank_by`, `lag`, `lead`, `running_sum`, `moving_mean`, `rolling`, `fill_down` | one group's columns written out by hand | |
| 4 | Reshaping | One row per group and one column per month; and back | 10 monthly counts | `pivot`, `unpivot`, `fill_grid`, `rename_fields`, `prefix_fields` | the missing month found by eye, then filled | 4, 5 |
| 5 | Rows of strings | How long did resolved requests take, typically, and which rows cannot be measured? | 6 requests, every value a string, one unresolved, one with an empty time, one with `N/A`; the same requests as a CSV file | `from_csv`, `check_where`, `check_rows`, `one_of`, `quality_report`, `replace_where`, `cast_columns`, `parse_ts`, `time_between`, `format_duration`, `mean`, `median`, `count_nonnull`, `round_to` | 5 durations on paper; the mean with and without the unresolved row | 1, 2 |
| 6 | Nested documents and replies | The same question when each request arrives as a nested document with a list of comments, as an object keyed by request number, or inside the reply of an API | 3 nested requests; the same as a keyed object; the same as a two-page reply | `type_outline`, `flatten_fields`, `flatten_paths`, `unflatten_fields`, `unnest`, `unnest_outer`, `rows_from_map`, `drop_empty`, `rows_from_pages`, `rows_from_connection`, `resolve_refs`, `rows_from_buckets`, `rows_from_calls` (the five reply functions each on a three-row reply; the cases carry them to an answer) | the row count after unnesting, predicted from the comment counts | 1, 2, 3, 4, 5 |
| 7 | Whose clock | How many were opened during office hours at the site, and how many per local day? | the 6 requests, opened either side of a clock change | `tz`, `local_time`, `format_local`, `time_bucket` | two timestamps converted by hand, one in winter and one in summer | 5 |
| 8 | State over time | How long was each request in each status, and how many times was it reopened? | 12 status changes of 3 requests, with one repeated status | `state_blocks`, `transitions`, `sessions`, `runs` | one request's timeline drawn as blocks | |
| 9 | Who held it at that moment | Which device had this address when the alert fired? | 9 lease events of 2 addresses, 3 alerts | `intervals_from_events`, `join_within`, `join_overlap`, `merge_intervals`, `concurrency`; why `join_asof` is the wrong tool here | the leases drawn as bars, the alerts as points on them | |
| 10 | Paths through events | Of the users who opened the form, how many submitted, and how many came back the next month? | 14 events of 5 users | `funnel_steps`, `funnel`, `cohorts`, `retention` | each user's depth by eye; the retention table for one cohort | |
| 11 | Trees and graphs | Head count under each manager; what must be patched before what | an 8-person org chart, given nested; 6 dependencies between services | `nodes_from_nested`, `tree_paths`, `tree_rollup`, `nested_from_nodes`, `reachable`, `hops`, `shortest_path`, `topo_order`, `components` | the roll-up added on paper; the dependency levels by inspection | |
| 12 | Reports at several levels | Requests by site and month, each cell's share of its site, the previous month, the year to date, and the working days in each month | 10 requests, 2 sites, a month with none | `rollup`, `rollup_levels`, `measure`, `measure_with`, `share_of`, `without_filter`, `only_filters`, `with_filter`, `shift`, `to_date`, `calendar`, `on_calendar`, `business_calendar`, `business_days_between`, `add_business_days` | one row of the report by hand, with the empty month | 4, 5 |
| 13 | Looking at a table you did not make, and handing it on | What is in this export, does it keep its promises, what changed since yesterday, and how do I pass the result to a database or a graph tool? | two versions of a 6-row host list with a mistyped name and a repeated key | `profile`, `value_counts`, `mode`, `bin_edges`, `histogram`, `corr`, `check_unique`, `check_columns`, `assert_table`, `diff_tables`, `diff_docs`, `similarity`, `join_fuzzy`, `to_csv`, `to_tsv`, `to_table`, `to_map`, `node_link` | the changed rows spotted by eye before `diff_tables` names them | |

## Why this order

The chapters go from simple to special, so that a learner's first win comes early and each chapter adds one thing.

- **1 to 4 are one clean table**: grouping, a second table, order within a group, reshaping. The rows are already typed, so the reader meets the library's model (the whole table is one value) on the easiest question first. Chapter 1 is the shortest chapter and the model the others follow.
- **5 to 7 are data as it really arrives**: every value a string, nested documents and API replies, times in UTC that must be read on the site's clock. They come after the basics because they are where real work starts, and they reuse the tables of part 1.
- **8 to 10 are things that happen over time**: events become blocks and intervals, and users move through steps. Chapter 9 starts from the tempting wrong answer, an as-of join, because that failure is what makes intervals necessary.
- **11 and 12 are structure and reports**: rows that point at other rows, and a measure evaluated in a context, the largest idea in the tutorial, which needs grouping, joins and the calendar from the chapters before it.
- **13 applies what came before** to a table nobody explained, and ends on the hand-off: what to export and when to stop using jq.

The order was changed on 2026-12-04 from the order of a data pipeline (types, nested input, time, then grouping) to this one. Where a chapter mentions a later one, it says so ("chapter 5 shows how").

## What each chapter must not skip

- The first run of any function shows its output on the chapter's rows, not a description of it.
- **What the one input value is.** jq runs a filter once per value; the library's functions take the whole table as that value. Chapter 5 opens on this, before any library function (and chapter 1 states it at `group_agg`, its first function): the same six requests as one array and as six separate values, `length` and `to_entries` run on both, and `.[]`, `[ ... ]` and `--slurp` as the ways between them. Every later chapter says, at a function's first use, what its input value is (a table, a list of values, one group, one row), and shows once what the function does when handed a row instead of a table: since 0.14.0 it stops with a message naming itself.
- Every rule that could have gone another way is stated where it first matters: nulls skipped, ties broken, an interval's end excluded, the engine a result was checked on.
- Costs are given with the size they were measured at, and the chapter says what to do past that size.

## Part two: the cases

Each case is a page under [`cases/`](../guides/20-cases/index.md). It starts from a reply made up in the shape the API documents, and ends at one answer.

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

A case differs from a chapter in three ways: it starts from a reply and not from a table; it crosses families, using whatever the question needs; and it has no exercises, since its whole program is a case of the test run with the same answer computed in SQL.

| # | Case | The question | The reply | Functions | Hand check |
|---|---|---|---|---|---|
| 1 | [A paged REST reply](../guides/20-cases/01-paged-rest.md) | The median days to close per assignment group, and which rows were left out and why | three pages of incidents under `result`; a row on two pages and one on none; `N/A` and `""` for a missing time; `priority` a number or text; a close before its open | `type_outline`, `rows_from_pages`, `check_where`, `check_rows`, `one_of`, `quality_report`, `replace_where`, `cast_columns`, `time_between`, `group_agg`, `count_nonnull`, `median` | ten durations on paper; the median of each group |
| 2 | [A GraphQL connection](../guides/20-cases/02-graphql-connection.md) | The median hours from opening a pull request to its first review, per author, and which pull requests have no such number | two pages of `edges[].node`, a `reviews` connection inside each node, `errors` beside partial data | `type_outline`, `rows_from_connection`, `unnest_outer`, `cast_columns`, `group_agg`, `min_nonnull`, `time_between`, `count_nonnull`, `median` | the first review of each of six pull requests |
| 3 | [A list call, a call per item, a second system](../guides/20-cases/03-list-then-detail.md) | Tickets per device model, and the tickets with no device and why | a ticket list, a detail reply per ticket as `{request, response}` with one failed call, two pages of an inventory under another envelope | `type_outline`, `rows_from_calls`, `rows_from_pages`, `join_left`, `join_anti`, `group_agg` | each of seven tickets followed to a model or to a reason |
| 4 | [Side-loaded records](../guides/20-cases/04-side-loaded.md) | Revenue per customer segment with its share, and the orders with no segment | JSON:API orders pointing to customers and products in `included`; an id shared by two types; a pointer with no record | `type_outline`, `resolve_refs`, `flatten_fields`, `rename_fields`, `unnest`, `rollup`, `measure`, `share_of`, `without_filter` | the revenue of five orders, summed per segment |
| 5 | [Aggregation buckets](../guides/20-cases/05-buckets.md) | Errors per service and hour with the empty hour as 0, and each service's share | errors bucketed by service, then by hour; keys in milliseconds; an hour with no bucket for one service | `type_outline`, `rows_from_buckets`, `fill_grid`, `format_local`, `pivot`, `rollup`, `measure`, `share_of`, `without_filter` | the table filled in by eye, and three shares of 40 |

`cases/cases.json` is the list of case, page, functions and test case. The page check holds each page to it, and the family read-out pages take their "Used in" line from it.

## Not in the tutorial

Installing jq; jq's own model and the shell, which are the primer's; making the API calls (fetching, authentication, retries and following the next-page link are the caller's, and every case starts from the replies the caller kept); fitting models; anything past about 200,000 rows, which the last chapter hands to a database with the query to use.

## Left to the reference

The tutorial places all but twenty-nine of the library's public functions in a chapter. Those are variants of ones it teaches, or serve a narrower need, and are left to the README's reference:

- **Variants of an aggregate:** `nonnull`, `sum_nonnull`, `min_by_nonnull`, `max_by_nonnull`, `var_samp`, `var_pop`, `stddev_pop`, `quantiles_disc`, `quantiles_cont`.
- **Time:** `hours_between` (`time_between` with `"h"`), `parse_duration`, `split_duration`, `tz_offset`, `tz_rules`, `tzdata_version`.
- **Joins and tables:** `join_full`, `join_semi` (shown in the primer, section 8), `keep_tables`, `rows_from_arrays`, `merge_docs`.
- **Window functions:** `running_count`, `running_min`, `running_max`, `first_of`, `last_of`, `percent_rank_by`, `cume_dist_by`, `ntile`, `fill_up`.
