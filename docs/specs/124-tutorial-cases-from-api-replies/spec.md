---
spec_id: 124-tutorial-cases-from-api-replies
status: CLOSED
closed_as: SHIPPED
since: 2026-11-23
until: null
epic: teaching
features: [tutorial-cases, case-paged-rest, case-graphql-connection, case-list-then-detail, case-side-loaded, case-buckets]
supersedes: []
superseded_by: null
depends_on: [70-api-response-shapes, 122-quality-check-and-replace, 123-time-between]
anchors: [05-shapes, 10-conventions]
---

# 124 Tutorial cases: from an API reply to an answer

## Requirements

### Scope

The library's purpose includes answering questions over the JSON that real systems return: paged REST replies, GraphQL connections, side-loaded records, aggregation buckets, several related calls. Spec 70 built a function for each (0.16.0) and the shapes design shows one made-up reply per source with its unwrap. Nothing shows a reply carried through to an answer: the family read-outs explain one function at a time, the README opens on three questions that start from tables, and the tutorial outline (thirteen chapters, none written, last brought up to date at 0.15.0) has no chapter that starts from an API reply.

The owner, 2026-11-23: the showcase is missing from the read-outs and from the teaching docs, and it belongs in the tutorial, not beside it (`docs/decisions/2026-11-23-05-use-cases-are-the-tutorial.md`).

This sprint writes the tutorial's second part, five cases, each from a reply as the API returns it to a finished answer, and puts the first of them in the README's opening. The thirteen teaching chapters (part one) stay after the alpha; the outline is revised so both parts are one tutorial.

### Mental model and invariants

- One tutorial, two parts. **Part one** teaches the functions in order on one made-up service desk (the thirteen chapters of the outline). **Part two** is the cases: a reader with a real reply in hand starts there and follows links back to the chapter or the read-out page of each function used.
- A case crosses families (unwrap, check, reshape, join, group, report), so it is a page of its own under `docs/reader-docs/teaching/cases/`, never a section of a family page. Each family page links to the cases that use its functions.
- Every reply is made up from the API's documented shape (`docs/decisions/2026-11-21-02-api-samples-from-documented-shapes.md`); no real names, values or work data.
- Every output on a case page is written by a run and compared on every engine, as the README's examples and the primer are. Nothing is typed in.
- A case uses only functions that exist; a step that needs hand-written jq says so and shows it. A gap a case finds becomes an issue, not a function added inside this sprint.

### Requirements

- **R1. The case page form.** Each page: the question in one sentence; the reply as returned (short, shown in full, with the awkward parts real replies have); `type_outline` of it; the answer the page builds toward, shown before the program; the program one stage at a time with each stage's table; the mistake plain jq makes on this reply, run and shown; the whole program in one block; links to each function's read-out page and tutorial chapter.
- **R2. Case 1, paged REST (the ServiceNow kind).** Three pages of incidents under `result`, a row repeated across a page boundary, `priority` a number in some rows and a string in others, `N/A` and an empty string for a missing close time, a reference field that is an object or `""`. Question: the median time to close per assignment group, in days, and how many rows were left out and why. Uses `rows_from_pages`, `check_where`, `quality_report`, `replace_where`, `cast_columns`, `time_between`, `group_agg`.
- **R3. Case 2, GraphQL connection (the GitHub kind).** Pull requests as `edges[].node`, each with a nested `reviews` connection, two pages, and a reply with an `errors` array beside partial data. Question: the time from opening to first review, per author. Uses `rows_from_connection` at both levels, `unnest_outer`, `window` or `group_agg` for the first review. The mistake shown: flattening both connections at once, which multiplies rows.
- **R4. Case 3, a list call then a call per item, and a second system.** A ticket list, a detail reply per ticket kept as `{request, response}`, and device records from an inventory API under another envelope, with one ticket whose device is unknown. Question: tickets per device model, and the tickets with no device. Uses `rows_from_calls`, `rows_from_pages`, `join_left`, `join_anti`, `group_agg`.
- **R5. Case 4, side-loaded records (JSON:API).** Orders with `relationships` pointing to customers and products in `included`, an id that repeats across two types, one reference with no included record. Question: revenue per customer segment. Uses `resolve_refs`, `flatten_fields`, `unnest`, `group_agg`, `share_of` or `rollup`.
- **R6. Case 5, aggregation buckets (the Elasticsearch kind).** Errors bucketed by service, then by hour, with an hour missing for one service. Question: a service-by-hour table with the empty hour shown as 0, and each service's share of the total. Uses `rows_from_buckets`, `fill_grid`, `pivot`, `share_of`.
- **R7. The tutorial outline** (`docs/reader-docs/teaching/tutorial-outline.md`) is revised: two parts; part two lists the five cases with question, reply, functions and hand check; part one is brought up to the current version (the functions of specs 70 to 123 placed in a chapter or left to the reference); each chapter names the cases that use it.
- **R8. Checked like the primer.** `tools/check_primer.py` (or a sibling) runs every block of every case page on each engine and fails on a difference; `tools/reference_examples.py` or the same tool writes the outputs in. The CI workflow runs the check.
- **R9. Links in.** Each family read-out page whose functions a case uses gains a "Used in" line (through `tools/readout.py`, from one list of case-to-function pairs, not typed per page). The README's opening replaces one of its three before/after questions with case 1's shortest form and links to the cases. The shapes design's "Replies from APIs" links each source to its case.
- **R10. Fixtures.** Each reply is a file under `tests/fixtures/cases/`, and each case's final answer is one case in `tests/cases.json`, with a DuckDB answer where DuckDB can express it.

### Out of scope

Writing part one's thirteen chapters (after the alpha, its own spec). Making the calls: fetching, auth, retries and paging loops are the caller's. The learn site and its build (`docs/decisions/2026-11-23-02-what-is-published-where.md`): the pages are written in the repo in the form that site takes, and move or are published on the owner's decision there. New library functions.

## Design

### Where a case sits

```mermaid
flowchart LR
  subgraph tutorial["One tutorial (docs/reader-docs/teaching/)"]
    P[primer] --> C1["Part one: 13 chapters<br/>functions in teaching order<br/>(after the alpha)"]
    P --> C2["Part two: 5 cases<br/>reply to answer<br/>(this sprint)"]
  end
  C2 -- "each function links to" --> F["family read-out pages<br/>(how the function is written)"]
  F -- "Used in" --> C2
  C2 -- "shortest form of case 1" --> R[README opening]
  D["design: Replies from APIs"] --> C2
```

### One case, stage by stage (case 1)

| Stage | Input | Function | Output |
|---|---|---|---|
| 1. Look | three page replies (`paged_rest_first_fetch.json`) | `type_outline` | the structure with types: `priority` is `number\|string`, `assigned_to` is a string or an object |
| 2. Unwrap | the first fetch, then the second (`paged_rest.json`) | `rows_from_pages(.result; .sys_id)`, then plain `map({...})` for the five fields needed | an error naming `a06` on pages 1 and 2 (a row created between two calls moved the page boundary, and is itself on no page); on the second fetch, ordered by `sys_id`, one table of 10 rows |
| 3. Check | the table, times as text | `check_where` twice, `check_rows` once, `quality_report` | one row per field and rule: `closed_at` no close time (rows 4, 9, 10), `priority` is text (4 cells), closed before opened (row 8) |
| 4. Replace | the table | `replace_where(...; one_of(["N/A", ""]); null)`, and `replace_where("priority"; type == "string"; split(" ")[0])` | markers as null, `"3 - Moderate"` as `"3"`; nothing else changed |
| 5. Type | the table | `cast_columns` | timestamps as epoch seconds, `priority` a number; on the table before stage 4 it stops on `"N/A"` |
| 6. Measure | typed rows | `time_between(.opened_at; .closed_at; "d")`, then `replace_where("days"; . != null and . < 0; null)` | days to close per row, null where open or where the close is before the open |
| 7. Answer | measured rows | `group_agg` with `median` and `count_nonnull` | a row per group: incidents, measured, median days (network 4, desktop 2, database 0.5); with the report of stage 3 as `left_out` |

The page shows the table after each stage, and after stage 7 the plain-jq attempt (flatten, drop the rows whose close time is not a date, `add / length`) run on the first fetch, with what it gets wrong: network 6.5 (the repeated row counted twice, and a mean), database -0.25 (the negative duration), nothing about the rows left out; and `select(.priority <= 2)` counting 4 on the untyped table and 6 on the typed one.

The other four cases have the same table below, each written before its page.

### Case 2, stage by stage

| Stage | Input | Function | Output |
|---|---|---|---|
| 1. Look | two page replies (`graphql_connection.json`) | `type_outline` | `errors?` on some replies; `reviews` is null or an object with `nodes` |
| 2. Unwrap the pull requests | the replies | `rows_from_connection(.data.repository.pullRequests)`, then with `true` | an error quoting the second reply's first message; with `true`, 6 rows with cursors, the reviews still nested, null for pull request 104 |
| 3. Unwrap the reviews | 6 rows | plain `map`, `rows_from_connection(.reviews)` per row behind a hand-written null test | `author`, `created_at`, `reviews_known`, `reviews` as a list |
| 4. One row per review | 6 rows | `unnest_outer(.reviews; "review")` | 9 rows; pull requests 102 and 104 kept once with a null review |
| 5. Type | 9 rows | `cast_columns` | both times as epoch seconds |
| 6. One row per pull request | 9 rows | `group_agg` with `min_nonnull`, `time_between(...; "h")` | 6 rows: hours to first review 6, null, 24, null, 1, 3 |
| 7. Answer | 6 rows | `group_agg` with `median`, `count_nonnull` | per author: ana 3 pull requests, median 6; bo 2, median 1, 1 waiting; cy 1, reviews unknown |

The plain-jq attempt walks both connections in one expression (`.reviews.nodes[]?` inside the object): ana 4 pull requests and 14.5 hours, bo 3 and 9, cy absent.

### Case 3, stage by stage

| Stage | Input | Function | Output |
|---|---|---|---|
| 1. Look | one document of three kinds of reply (`list_then_detail.json`) | `type_outline` | three envelopes; `response` has `error?` or `ticket?`; `device_serial` is `null\|string` |
| 2. Listed tickets | `ticket_list` | plain jq, `.ticket_list.tickets` | 7 rows of id and subject |
| 3. Ticket rows | `ticket_details`, 7 `{request, response}` records | `rows_from_calls(.response.ticket)`, after a plain `select` that sets the failed call aside | an error naming call 5 and quoting its message; then 6 rows with `request_method` and `request_path` |
| 4. Device rows | `inventory_pages`, rows under `value` | `rows_from_pages(.value; .serialNumber)` | 4 devices |
| 5. Tickets with their device | tickets, devices | `join_left` on the serial number | 6 rows, 4 with a model; a null serial and an unknown serial kept without one |
| 6. Tickets per model | joined rows | `group_agg` | Laptop 14: 3, Dock D2: 1 |
| 7. Tickets with no device | tickets, devices, listed tickets | `join_anti` twice, a plain `if` for the reason | 504 no device on the ticket, 505 the detail call failed, 507 device not in the inventory |

The plain-jq attempt (an index of devices, a lookup per ticket with `// ""`, `group_by`) prints a `null` model with 3 tickets: the failed call counted as a ticket, and two different reasons merged.

### Case 4, stage by stage

| Stage | Input | Function | Output |
|---|---|---|---|
| 1. Look | one JSON:API reply (`side_loaded.json`) | `type_outline` | the pointers under `relationships`; `included` mixing records with `price?` and `segment?` |
| 2. Resolve | 5 orders, 6 included records | `resolve_refs($included; "unresolved")` | each `{type, id}` replaced by its record, customer 7 and product 7 kept apart; order 4 lists the customer pointer that has no record |
| 3. Flatten, rename, keep | resolved rows | `flatten_fields(".")`, `rename_fields`, plain `map` | `order`, `segment`, `products` (a list); order 4's segment null |
| 4. One row per order and product | 5 rows | `unnest(.products; "product")`, plain `map` | 6 rows of order, segment, product, price |
| 5. Answer | 6 rows | `rollup(["segment"]; ...)` with `measure`, `share_of`, `without_filter` | null 100 (0.1), enterprise 600 (0.6), small business 300 (0.3), all 1,000; with the unresolved pointers of stage 2 |

The plain-jq attempt indexes `included` by id alone: product 7 replaces customer 7, the enterprise segment disappears and 700 is reported under null.

### Case 5, stage by stage

| Stage | Input | Function | Output |
|---|---|---|---|
| 1. Look | one search reply with nested aggregations (`buckets.json`) | `type_outline` | two levels of `buckets`, `by_service` then `by_hour` |
| 2. Unwrap | `.aggregations` | `rows_from_buckets(["service", "hour"])` | 8 rows of service, hour (epoch milliseconds), `doc_count`; with one level name it stops; the rows add up to `hits.total.value`, 40, and `sum_other_doc_count` is 0 |
| 3. Seconds and names | 8 rows | plain `map` | `hour` in seconds, `errors` |
| 4. Fill | 8 rows | `fill_grid(["service"]; "hour"; 3600; {errors: 0})` | 9 rows; `auth` at 09:00 with 0 |
| 5. Label | 9 rows | `format_local("UTC"; "%H:%M")` | `label` 09:00, 10:00, 11:00 |
| 6. Wide | 9 rows | `pivot` | a row per service, a column per hour |
| 7. Share | 9 rows | `rollup(["service"]; ...)` with `measure`, `share_of`, `without_filter` | auth 8 (0.2), checkout 20 (0.5), search 12 (0.3), all 40 |

The plain-jq attempt (`map([.key] + [.by_hour.buckets[].doc_count])`) gives `auth` a row of two counts, which read as 09:00 and 10:00 when they are 10:00 and 11:00.

### How a case page is run

`tools/check_primer.py` reads three directives, written as jq comments at the top of a block: `# input: <file>` (the program reads that fixture instead of running with `-n`), `# name: <name>`, and `# after: <name>` (the program is the named block's program, a pipe, then this block). A line `<!-- output: <name> -->` above a json block shows a named block's output at another place, which is how the answer stands before the program. `--write` fills every json block from a run after checking that the engines agree. `docs/reader-docs/teaching/cases/cases.json` is the one list of case, page, functions and test case: the check holds each page to it (the functions the page calls, the program of its test case, its links), and `tools/readout.py` writes the "Used in" lines from it.

### Change map

- `docs/reader-docs/teaching/cases/`: `README.md` (the index: case, reply, question, functions) and one page per case.
- `tests/fixtures/cases/`: the replies. `tests/cases.json`: one case each.
- `tools/check_primer.py` and `tools/reference_examples.py`: take the case pages; `tools/readout.py`: the "Used in" line.
- `docs/reader-docs/teaching/tutorial-outline.md`, `README.md`, `docs/design/05-shapes.md`, `.github/workflows/test.yml`, `docs/design/feature-matrix.md`, CHANGELOG, `skill/` (a pointer to the cases as worked programs).

### Verification

The page check on each engine with no difference; the five answers in the test run against DuckDB; every link from a case to a read-out page and back resolves; the README example regenerated.

### As built

What shipped against the plan, from the diff `ba14358..HEAD` restricted to this sprint's commits.

| Path | Change |
|---|---|
| `docs/reader-docs/teaching/cases/01-paged-rest.md` to `05-buckets.md` | new: the five case pages, in the form of R1 |
| `docs/reader-docs/teaching/cases/README.md`, `cases.json` | new: the index, and the one list of case, page, functions and test case |
| `tests/fixtures/cases/*.json` (6 files) | new: the made-up replies; case 1 has two, the first fetch and the second |
| `tests/cases.json`, `tests/sql/case_*.sql` (5 files) | five cases, each with a DuckDB answer: 383 to 388 |
| `tools/check_primer.py` | a block can read a fixture, continue a named block and show its output elsewhere; `--write`; the check of a listed page against `cases.json` (functions called, test case, links) |
| `tools/readout.py` | the "Used in" line; eight family pages rebuilt with it |
| `tools/reference_examples.py`, `README.md` | `open_case_plain` and `open_case_lib` in place of the median pair; counts; the docs table |
| `docs/reader-docs/teaching/tutorial-outline.md` | two parts, at 0.23.0 |
| `docs/design/05-shapes.md`, `docs/design/feature-matrix.md`, `CHANGELOG.md`, `skills/jq-analytics/SKILL.md`, `.github/workflows/test.yml`, `docs/announce/alpha-release-notes.md` | links to the cases, a matrix row, an entry without a version, a pointer, the workflow step, the case count |

Deviations from the requirements, each with its reason:

- **R1, "links to each function's tutorial chapter".** The chapters are not written, so each page's last table gives the chapter number of the outline and links the outline.
- **R2.** The close-before-open rule is `check_rows`, since it reads two fields; the page also uses `check_rows`, `one_of`, `count_nonnull` and `median`.
- **R3.** The first review is taken with `group_agg` and `min_nonnull`; `window` is not used. The inner connection needs a hand-written null test (Log, Gaps found).
- **R5 and R6.** The share comes from `rollup` with `share_of` and `without_filter` in both; case 4 adds `rename_fields` for the long JSON:API paths, case 5 adds `format_local` for the hour labels.
- **R8.** `tools/check_primer.py` both checks and writes the case pages; `tools/reference_examples.py` writes only the README's two examples.
- **"A gap a case finds becomes an issue".** The gap is recorded in the Log; no issue was filed in the tracker from this session.

### Architect's review

| Question | Answer, with evidence |
|---|---|
| Crucial pieces | five pages, six fixtures, five test cases with SQL answers, the page tool, the index and list: all built (table above) |
| Traceability | R1 to R6: the five pages, checked by `tools/check_primer.py --library` (16, 12, 12, 11, 13 blocks, 0 differences on three engines). R7: the outline; every public function in a chapter row or the reference list, by script. R8: the tool and the workflow step. R9: the "Used in" lines from `cases.json`, the README opening, the shapes table. R10: `tests/fixtures/cases/`, `tests/cases.json`, `tests/sql/case_*.sql`; 388 of 388 on five engines |
| Workflows | author a page with empty json blocks, `--write`, read, commit; CI runs the check without `--write`. The whole program of a page is its test case: the check fails when they differ |
| Structure | `check_primer.py` has no import from the other tools; `readout.py` reads `cases.json` and nothing of the pages; the pages link the family pages and the family pages link the pages through the list |
| Contracts | a block's directives are jq comments, so a block is still a jq program; `cases.json` is the one place a case's functions are listed, and both tools refuse a name that is not a public function or not called |
| Failure | `--write` writes nothing unless every engine agrees and the page matches its list entry; an unknown `# after` name stops the run |
| Security | none: no network, no secrets, made-up data |
| Quality | every output on a case page comes from a run; each answer is also computed by DuckDB. The mistakes shown are run too. Not tested: the workflow on GitHub, since nothing was pushed |
| Scale | the page check of the five pages (64 blocks, three engines) took 3.7 s on this machine, measured once; not measured further |
| Debt and risk | the replies follow documented shapes and no live reply (decision 2026-11-21-02); the "Tutorial chapter" column names chapters that do not exist yet; the gap of case 2 and the note of case 5 are in the Log for a later sprint to take or decline |

## Tasks

- [x] 1. Foundation
  - [x] 1.1 The page form (R1) and the tools taking case pages (R8); the index page.
- [x] 2. Cases
  - [x] 2.1 Case 1, paged REST (R2), with its fixture and test case (R10).
  - [x] 2.2 Case 2, GraphQL connection (R3).
  - [x] 2.3 Case 3, list then detail and a second system (R4).
  - [x] 2.4 Case 4, side-loaded records (R5).
  - [x] 2.5 Case 5, aggregation buckets (R6).
- [x] 3. Links and the outline
  - [x] 3.1 The tutorial outline in two parts, up to the current version (R7).
  - [x] 3.2 "Used in" on the family pages, the README opening, the shapes design links (R9).
  - [x] 3.3 CI runs the page check; CHANGELOG, matrix, skill pointer.

## Log

- 2026-11-23: drafted at the owner's word ("yes, draft 124 before the alpha"; the cases are part of the tutorial). Placed before the alpha (125), which now depends on it.
- 2026-11-23: ACTIVE. Case 1's stage table revised to what the page runs: the close-before-open rule needs two fields, so it is `check_rows`, not a third `check_where`; the first fetch is refused by `rows_from_pages` and a second fetch in a stable order is the input of the later stages.
- 2026-11-23: tasks 1.1 and 2.1. `tools/check_primer.py` takes `# input`, `# name`, `# after` and output slots, writes outputs with `--write`, and holds a listed page to `cases.json`; the four pages it already checked give the same counts as before (primer 14, shapes 7, core-jq 23, cookbook 1; 0 differences). Case 1: `01-paged-rest.md`, 16 blocks, 0 differences on jq 1.7.1, gojq 0.12.20 and jaq 3.1.2; test case `case_paged_rest` equals `tests/sql/case_paged_rest.sql` in DuckDB on jq 1.7.1, jq 1.8.2, gojq, jaq and the Python package.
- 2026-11-23: task 2.2. Case 2: `02-graphql-connection.md`, 12 blocks, 0 differences on three engines; test case `case_graphql_connection` equals `tests/sql/case_graphql_connection.sql` on five engines.
- Gaps found:
  - Case 2, stage 3 (unwrap the inner connection of each row): a pull request whose `reviews` came back null, with the reason in the reply's `errors`, cannot be passed to `rows_from_connection(.reviews)` or `rows_from_connection(.reviews; true)` on the row; both stop with `rows_from_connection: reply 1 has no connection at that path`, because `true` only forgives a missing connection when the same input holds an `errors` array. The page uses hand-written jq: `reviews: (if .reviews == null then [] else rows_from_connection(.reviews) end)`, with `reviews_known: (.reviews != null)` beside it.
- 2026-11-23: task 2.3. Case 3: `03-list-then-detail.md`, 12 blocks, 0 differences on three engines; test case `case_list_then_detail` equals `tests/sql/case_list_then_detail.sql` on five engines. No gap: setting the failed call aside is one plain `select`, which the page shows as the program's decision.
- 2026-11-23: task 2.4. Case 4: `04-side-loaded.md`, 11 blocks, 0 differences on three engines; test case `case_side_loaded` equals `tests/sql/case_side_loaded.sql` on five engines. No gap.
- 2026-11-23: task 2.5. Case 5: `05-buckets.md`, 13 blocks, 0 differences on three engines; test case `case_buckets` equals `tests/sql/case_buckets.sql` on five engines. No step needed awkward jq. One thing a reader has to know and the function does not say: `rows_from_buckets` reads the buckets only, so a terms aggregation's `sum_other_doc_count` (documents in buckets the reply did not list) is not in its output; the page reads it by its path beside `hits.total.value` before trusting a share.
- 2026-11-23: task 3.1. The outline is in two parts and at 0.23.0: a script over the page finds every public function of `analytics.jq` either in a chapter row (116) or in "Left to the reference" (29), none in neither; each chapter row names the cases that use it; part two lists the five cases.
- 2026-11-23: tasks 3.2 and 3.3. `tools/readout.py` writes a "Used in" line on the eight family pages whose functions a case calls (math, types, time zones and calendar, grouping, joins, reshape, measures in a context, shapes in and out), from `cases/cases.json`, and stops on a listed name that is not a function; the README's first before/after question is case 1's short form (`open_case_plain`, `open_case_lib`, written by `tools/reference_examples.py`; the median-per-group question it replaces stays as `docs/announce/cookbook-recipe.md`); the shapes design links each source to its case. The workflow runs the page check over `cases/0*.md`. CHANGELOG entry without a version (no function changed), a feature-matrix row, a pointer in the skill.
- 2026-11-23: verification on this machine. `tests/run_tests.py`: 388 of 388 on jq 1.7.1, jq 1.8.2, gojq 0.12.20, jaq 3.1.2 and the Python package 1.13.0 (383 before, plus one per case). `tools/check_primer.py --library` on the five case pages: 16, 12, 12, 11 and 13 blocks, 0 differences on jq 1.7.1, gojq and jaq; primer 14, shapes 7, core-jq 23, cookbook 1, 0 differences. `tools/readout.py --all --check`, `tools/reference_examples.py` (82 examples, the same on 3 engines), `tools/skill_build.py`, `tools/check_core_jq.py` (143 public functions): all pass. Every relative link of the case pages, their index, the outline, the README and the shapes design resolves to a file and a heading (`dead_links` of the page tool). Not run: the GitHub workflow itself (nothing was pushed).
- 2026-11-23: closed as SHIPPED. Every requirement is met or its deviation is listed under As built; all tasks done; 388 of 388 cases on five engines; the five case pages pass the page check on three engines. Left for a later sprint: the gap of case 2 (not filed as an issue), part one's thirteen chapters (after the alpha, as decided), and a run of the workflow on GitHub.
- 2026-11-24: the case 2 gap is fixed in 0.23.1 under spec 125 (task 6): `rows_from_connection(.reviews; true)` reads the null inner connection as no rows, and stage 3 of case 2 uses it in place of the hand-written test.
