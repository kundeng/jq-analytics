---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - src/jq_analytics/analytics.jq@e779d2f
  - docs/design/05-shapes.md@e779d2f
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@e779d2f
checked_by: tools/check_primer.py --library
---

# Case 2: a GraphQL connection, with a connection inside it, to a time to first review

A GraphQL API of the GitHub kind returns a list as a connection: `edges`, each holding a `cursor` and a `node`, and a `pageInfo` that says whether there is more. A node can hold a connection of its own. This page takes two page replies of pull requests, each pull request with its reviews inside it, to an answer per author. The data is made up. Every output below is written by a run of the program above it on three jq engines (`tools/check_primer.py`); nothing is typed in.

## The question

**How long does a pull request wait for its first review, typically, per author, in hours; and which pull requests have no such number, and why?**

Two things in the question decide the program. "First review" is one time per pull request, the earliest of its reviews, so the reviews have to be reduced to one row per pull request before anything is counted per author. And "no such number" has two causes that must not be mixed: nobody has reviewed it yet, or the API did not return its reviews.

## The reply, as returned

Two replies, three pull requests each. The query asked for `number`, `createdAt`, the author's `login` and the reviews:

```jq
# input: tests/fixtures/cases/graphql_connection.json
.
```

```json
[
  {
    "data": {
      "repository": {
        "pullRequests": {
          "pageInfo": {"hasNextPage": true, "endCursor": "c103"},
          "edges": [
            {
              "cursor": "c101",
              "node": {
                "number": 101,
                "createdAt": "2026-04-01T09:00:00Z",
                "author": {"login": "ana"},
                "reviews": {"nodes": [{"submittedAt": "2026-04-02T10:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}, {"submittedAt": "2026-04-01T15:00:00Z", "state": "COMMENTED", "author": {"login": "bo"}}]}
              }
            },
            {"cursor": "c102", "node": {"number": 102, "createdAt": "2026-04-02T08:00:00Z", "author": {"login": "bo"}, "reviews": {"nodes": []}}},
            {"cursor": "c103", "node": {"number": 103, "createdAt": "2026-04-03T10:00:00Z", "author": {"login": "ana"}, "reviews": {"nodes": [{"submittedAt": "2026-04-04T10:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]}}}
          ]
        }
      }
    }
  },
  {
    "data": {
      "repository": {
        "pullRequests": {
          "pageInfo": {"hasNextPage": false, "endCursor": "c106"},
          "edges": [
            {"cursor": "c104", "node": {"number": 104, "createdAt": "2026-04-06T12:00:00Z", "author": {"login": "cy"}, "reviews": null}},
            {
              "cursor": "c105",
              "node": {
                "number": 105,
                "createdAt": "2026-04-07T09:00:00Z",
                "author": {"login": "bo"},
                "reviews": {
                  "nodes": [
                    {"submittedAt": "2026-04-07T11:00:00Z", "state": "COMMENTED", "author": {"login": "ana"}},
                    {"submittedAt": "2026-04-07T10:00:00Z", "state": "CHANGES_REQUESTED", "author": {"login": "cy"}},
                    {"submittedAt": "2026-04-08T09:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}
                  ]
                }
              }
            },
            {"cursor": "c106", "node": {"number": 106, "createdAt": "2026-04-08T13:00:00Z", "author": {"login": "ana"}, "reviews": {"nodes": [{"submittedAt": "2026-04-08T16:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]}}}
          ]
        }
      }
    },
    "errors": [{"message": "Something went wrong while loading reviews.", "path": ["repository", "pullRequests", "edges", 0, "node", "reviews"]}]
  }
]
```

What to notice:

- The pull requests are under `data.repository.pullRequests.edges[].node`. The cursor is on the edge, beside the node, not in it.
- Each node's `reviews` is a second connection, given as `nodes` with no edges. Pull request 102 has an empty one: no review yet.
- Pull request 101's reviews are not in time order: the later one is listed first.
- The second reply has an `errors` array beside its `data`. The HTTP status of such a reply is 200. Its message and its `path` say what is missing: the `reviews` of the first edge of that page, pull request 104, which is `null`.

## Look before unwrapping

```jq
# input: tests/fixtures/cases/graphql_connection.json
type_outline
```

```json
[
  {
    "data": {
      "repository": {
        "pullRequests": {
          "edges": [{"cursor": "string", "node": {"author": {"login": "string"}, "createdAt": "string", "number": "number", "reviews": {"one of": ["null", {"nodes": [{"author": {"login": "string"}, "state": "string", "submittedAt": "string"}]}]}}}],
          "pageInfo": {"endCursor": "string", "hasNextPage": "boolean"}
        }
      }
    },
    "errors?": [{"message": "string", "path": ["number|string"]}]
  }
]
```

`errors?` ends in a question mark: some replies have it. `reviews` is `one of` null or an object with `nodes`. Both are things a program that reads only `data` never sees.

## The answer this page builds toward

<!-- output: whole -->
```json
[
  {"author": "ana", "prs": 3, "reviewed": 3, "median_hours": 6, "waiting": 0, "unknown": 0},
  {"author": "bo", "prs": 2, "reviewed": 1, "median_hours": 1, "waiting": 1, "unknown": 0},
  {"author": "cy", "prs": 1, "reviewed": 0, "median_hours": null, "waiting": 0, "unknown": 1}
]
```

One row per author: pull requests opened, how many have a first review, the median hours to it, how many are still waiting for one, and how many have reviews the API did not return. `reviewed + waiting + unknown` is `prs` in every row.

## A hand check

| PR | author | opened | reviews, as listed | first review | hours |
|---|---|---|---|---|---|
| 101 | ana | 04-01 09:00 | 04-02 10:00, 04-01 15:00 | 04-01 15:00 | 6 |
| 102 | bo | 04-02 08:00 | none | none | waiting |
| 103 | ana | 04-03 10:00 | 04-04 10:00 | 04-04 10:00 | 24 |
| 104 | cy | 04-06 12:00 | not returned | unknown | unknown |
| 105 | bo | 04-07 09:00 | 04-07 11:00, 04-07 10:00, 04-08 09:00 | 04-07 10:00 | 1 |
| 106 | ana | 04-08 13:00 | 04-08 16:00 | 04-08 16:00 | 3 |

- ana: 6, 24, 3. In order, 3, 6, 24; the middle value is 6.
- bo: 1 alone, and one pull request waiting.
- cy: no number; one pull request whose reviews are unknown.

## The program, stage by stage

```mermaid
flowchart LR
  A["2 page replies"] --> B["2. unwrap the outer connection<br/>rows_from_connection"]
  B --> C["3. unwrap the inner connection<br/>rows_from_connection, per row"]
  C --> D["4. one row per pull request and review<br/>unnest_outer"]
  D --> E["5. type<br/>cast_columns"]
  E --> F["6. one row per pull request<br/>group_agg, min_nonnull,<br/>time_between"]
  F --> G["7. one row per author<br/>group_agg, median"]
```

The table goes from 6 rows (pull requests) to 9 (one per review, and one for each pull request without any), back to 6, then to 3 (authors). Stage 6 is the one that keeps the 9 from leaking into the counts.

### Stage 2: unwrap the pull requests

`rows_from_connection(conn)` takes one reply or an array of page replies; `conn` says where the connection is. It stops on these replies:

```jq
# input: tests/fixtures/cases/graphql_connection.json
try rows_from_connection(.data.repository.pullRequests) catch .
```

```json
"rows_from_connection: reply 2 has errors, the first: \"Something went wrong while loading reviews.\". Pass true as the second argument to keep the partial data."
```

A reply with `errors` is refused, with the first message quoted, because the commonest way to read such a reply is to take whatever is under `data` and call it complete. The caller's choices are to ask again or to go on with what came back, knowing it is partial. The message of this reply names one missing field, so this page goes on, and the second argument says so:

```jq
# input: tests/fixtures/cases/graphql_connection.json
# name: prs
rows_from_connection(.data.repository.pullRequests; true)
```

```json
[
  {
    "number": 101,
    "createdAt": "2026-04-01T09:00:00Z",
    "author": {"login": "ana"},
    "reviews": {"nodes": [{"submittedAt": "2026-04-02T10:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}, {"submittedAt": "2026-04-01T15:00:00Z", "state": "COMMENTED", "author": {"login": "bo"}}]},
    "cursor": "c101"
  },
  {"number": 102, "createdAt": "2026-04-02T08:00:00Z", "author": {"login": "bo"}, "reviews": {"nodes": []}, "cursor": "c102"},
  {"number": 103, "createdAt": "2026-04-03T10:00:00Z", "author": {"login": "ana"}, "reviews": {"nodes": [{"submittedAt": "2026-04-04T10:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]}, "cursor": "c103"},
  {"number": 104, "createdAt": "2026-04-06T12:00:00Z", "author": {"login": "cy"}, "reviews": null, "cursor": "c104"},
  {
    "number": 105,
    "createdAt": "2026-04-07T09:00:00Z",
    "author": {"login": "bo"},
    "reviews": {
      "nodes": [
        {"submittedAt": "2026-04-07T11:00:00Z", "state": "COMMENTED", "author": {"login": "ana"}},
        {"submittedAt": "2026-04-07T10:00:00Z", "state": "CHANGES_REQUESTED", "author": {"login": "cy"}},
        {"submittedAt": "2026-04-08T09:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}
      ]
    },
    "cursor": "c105"
  },
  {"number": 106, "createdAt": "2026-04-08T13:00:00Z", "author": {"login": "ana"}, "reviews": {"nodes": [{"submittedAt": "2026-04-08T16:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]}, "cursor": "c106"}
]
```

Six rows, the nodes of both pages in order, each with its `cursor`. The inner connection is still a value in each row, and pull request 104 has `null` there.

### Stage 3: unwrap the reviews inside each row, and keep what the question needs

```jq
# after: prs
# name: with_reviews
map({number, author: .author.login, created_at: .createdAt,
     reviews_known: (.reviews != null),
     reviews: (rows_from_connection(.reviews; true))})
```

```json
[
  {
    "number": 101,
    "author": "ana",
    "created_at": "2026-04-01T09:00:00Z",
    "reviews_known": true,
    "reviews": [{"submittedAt": "2026-04-02T10:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}, {"submittedAt": "2026-04-01T15:00:00Z", "state": "COMMENTED", "author": {"login": "bo"}}]
  },
  {"number": 102, "author": "bo", "created_at": "2026-04-02T08:00:00Z", "reviews_known": true, "reviews": []},
  {"number": 103, "author": "ana", "created_at": "2026-04-03T10:00:00Z", "reviews_known": true, "reviews": [{"submittedAt": "2026-04-04T10:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]},
  {"number": 104, "author": "cy", "created_at": "2026-04-06T12:00:00Z", "reviews_known": false, "reviews": []},
  {
    "number": 105,
    "author": "bo",
    "created_at": "2026-04-07T09:00:00Z",
    "reviews_known": true,
    "reviews": [
      {"submittedAt": "2026-04-07T11:00:00Z", "state": "COMMENTED", "author": {"login": "ana"}},
      {"submittedAt": "2026-04-07T10:00:00Z", "state": "CHANGES_REQUESTED", "author": {"login": "cy"}},
      {"submittedAt": "2026-04-08T09:00:00Z", "state": "APPROVED", "author": {"login": "cy"}}
    ]
  },
  {"number": 106, "author": "ana", "created_at": "2026-04-08T13:00:00Z", "reviews_known": true, "reviews": [{"submittedAt": "2026-04-08T16:00:00Z", "state": "APPROVED", "author": {"login": "bo"}}]}
]
```

- `map({...})` builds a new row from each pull request: plain jq.
- `author: .author.login`: the one field wanted from the nested author.
- `reviews_known`: whether the API returned this pull request's reviews. It is recorded here because after this stage a pull request with no reviews and one with unknown reviews both hold an empty list.
- `rows_from_connection(.reviews; true)`: the same function at the second level. Inside `map` its input is one row, and `.reviews` says where the connection is in that row. It reads `nodes` as it read `edges` above, so the program does not change if the query is rewritten to ask for edges.
- `true` is needed because pull request 104's `reviews` is null. The reason is in the `errors` of the reply the row came from, not in the row, so the function cannot see it; `true` says that a null connection here is expected and reads as no rows. Without it the call stops with `reply 1 has no connection at that path`, which is what you want when a null would be a mistake. Reading null as no rows is also why `reviews_known` is taken first, from the row as returned.

### Stage 4: one row per pull request and review

```jq
# after: with_reviews
# name: per_review
unnest_outer(.reviews; "review")
| map(.reviewed_at = .review.submittedAt | del(.reviews, .review))
```

```json
[
  {"number": 101, "author": "ana", "created_at": "2026-04-01T09:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-02T10:00:00Z"},
  {"number": 101, "author": "ana", "created_at": "2026-04-01T09:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-01T15:00:00Z"},
  {"number": 102, "author": "bo", "created_at": "2026-04-02T08:00:00Z", "reviews_known": true, "reviewed_at": null},
  {"number": 103, "author": "ana", "created_at": "2026-04-03T10:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-04T10:00:00Z"},
  {"number": 104, "author": "cy", "created_at": "2026-04-06T12:00:00Z", "reviews_known": false, "reviewed_at": null},
  {"number": 105, "author": "bo", "created_at": "2026-04-07T09:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-07T11:00:00Z"},
  {"number": 105, "author": "bo", "created_at": "2026-04-07T09:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-07T10:00:00Z"},
  {"number": 105, "author": "bo", "created_at": "2026-04-07T09:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-08T09:00:00Z"},
  {"number": 106, "author": "ana", "created_at": "2026-04-08T13:00:00Z", "reviews_known": true, "reviewed_at": "2026-04-08T16:00:00Z"}
]
```

- `unnest_outer(.reviews; "review")`: one output row per element of the list, the element in the new field `review`. A row whose list is empty is kept once, with `review` null. Plain `unnest` would drop it, as SQL's `UNNEST` does, and pull requests 102 and 104 would leave the table here.
- The `map` keeps the review's time under a flat name and drops the two nested fields.

Nine rows: 2 + 1 + 1 + 1 + 3 + 1. Pull request 101 is on two of them and 105 on three. Any count taken per author from this table counts those pull requests two and three times.

### Stage 5: give the times their type

```jq
# after: per_review
# name: typed
cast_columns({created_at: "timestamp", reviewed_at: "timestamp"})
```

```json
[
  {"number": 101, "author": "ana", "created_at": 1775034000, "reviews_known": true, "reviewed_at": 1775124000},
  {"number": 101, "author": "ana", "created_at": 1775034000, "reviews_known": true, "reviewed_at": 1775055600},
  {"number": 102, "author": "bo", "created_at": 1775116800, "reviews_known": true, "reviewed_at": null},
  {"number": 103, "author": "ana", "created_at": 1775210400, "reviews_known": true, "reviewed_at": 1775296800},
  {"number": 104, "author": "cy", "created_at": 1775476800, "reviews_known": false, "reviewed_at": null},
  {"number": 105, "author": "bo", "created_at": 1775552400, "reviews_known": true, "reviewed_at": 1775559600},
  {"number": 105, "author": "bo", "created_at": 1775552400, "reviews_known": true, "reviewed_at": 1775556000},
  {"number": 105, "author": "bo", "created_at": 1775552400, "reviews_known": true, "reviewed_at": 1775638800},
  {"number": 106, "author": "ana", "created_at": 1775653200, "reviews_known": true, "reviewed_at": 1775664000}
]
```

The `Z` at the end of each time means UTC; an offset such as `+02:00` would be applied. `null` stays `null`.

### Stage 6: back to one row per pull request

```jq
# after: typed
# name: per_pr
group_agg({number, author, created_at, reviews_known};
  {first_review_at: (map(.reviewed_at) | min_nonnull)})
| map(.hours = time_between(.created_at; .first_review_at; "h"))
```

```json
[
  {"number": 101, "author": "ana", "created_at": 1775034000, "reviews_known": true, "first_review_at": 1775055600, "hours": 6},
  {"number": 102, "author": "bo", "created_at": 1775116800, "reviews_known": true, "first_review_at": null, "hours": null},
  {"number": 103, "author": "ana", "created_at": 1775210400, "reviews_known": true, "first_review_at": 1775296800, "hours": 24},
  {"number": 104, "author": "cy", "created_at": 1775476800, "reviews_known": false, "first_review_at": null, "hours": null},
  {"number": 105, "author": "bo", "created_at": 1775552400, "reviews_known": true, "first_review_at": 1775556000, "hours": 1},
  {"number": 106, "author": "ana", "created_at": 1775653200, "reviews_known": true, "first_review_at": 1775664000, "hours": 3}
]
```

- `group_agg(key; aggregate)`: one row per distinct key. The key holds every field that belongs to the pull request, so they all come through.
- `min_nonnull`: the earliest review time of the group, whatever order the reviews were listed in; `null` when the group has none. jq's own `min` would return `null` for a list that holds one, since `null` sorts below every number.
- `time_between(a; b; "h")`: hours from opening to first review, `null` when there is no first review.

Six rows again, with the hours of the hand check: 6, none, 24, none, 1, 3.

### Stage 7: the answer per author

```jq
# after: per_pr
group_agg({author};
  (map(.hours)) as $hours
  | {prs: length, reviewed: ($hours | count_nonnull), median_hours: ($hours | median),
     waiting: (map(select(.reviews_known and .hours == null)) | length),
     unknown: (map(select(.reviews_known | not)) | length)})
```

```json
[
  {"author": "ana", "prs": 3, "reviewed": 3, "median_hours": 6, "waiting": 0, "unknown": 0},
  {"author": "bo", "prs": 2, "reviewed": 1, "median_hours": 1, "waiting": 1, "unknown": 0},
  {"author": "cy", "prs": 1, "reviewed": 0, "median_hours": null, "waiting": 0, "unknown": 1}
]
```

- `prs: length` counts rows, and a row is a pull request because of stage 6.
- `median` skips nulls and is `null` for cy, who has no number: not 0.
- `waiting` and `unknown` split the rows without a number by cause, using the flag kept in stage 3.

## What plain jq does with this reply

One expression that walks both connections at once, with `?` added after the first run stopped on the `null`:

```jq
# input: tests/fixtures/cases/graphql_connection.json
[.[].data.repository.pullRequests.edges[].node
 | {number, author: .author.login, created: .createdAt, reviewed: .reviews.nodes[]?.submittedAt}]
| group_by(.author)
| map({author: .[0].author, prs: length,
       mean_hours: (map(((.reviewed | fromdate) - (.created | fromdate)) / 3600) | add / length)})
```

```json
[
  {"author": "ana", "prs": 4, "mean_hours": 14.5},
  {"author": "bo", "prs": 3, "mean_hours": 9}
]
```

`.reviews.nodes[]` gives one output per review, so the object around it is built once per review: the rows are multiplied by the inner list, and a pull request with no reviews gives no row.

| Author | Printed | Right | What happened |
|---|---|---|---|
| ana | 4 pull requests, 14.5 hours | 3 pull requests, 6 hours | 101 is counted twice; the number is the mean wait for any review, not the wait for the first |
| bo | 3 pull requests, 9 hours | 2 pull requests, 1 hour, 1 waiting | 105 is counted three times; 102, with no review, is gone |
| cy | no row | 1 pull request, reviews unknown | `?` turned the `null` the error left behind into nothing |

The `errors` array was never read.

## The whole program

```jq
# input: tests/fixtures/cases/graphql_connection.json
# name: whole
rows_from_connection(.data.repository.pullRequests; true)
| map({number, author: .author.login, created_at: .createdAt,
       reviews_known: (.reviews != null),
       reviews: (rows_from_connection(.reviews; true))})
| unnest_outer(.reviews; "review")
| map(.reviewed_at = .review.submittedAt | del(.reviews, .review))
| cast_columns({created_at: "timestamp", reviewed_at: "timestamp"})
| group_agg({number, author, created_at, reviews_known};
    {first_review_at: (map(.reviewed_at) | min_nonnull)})
| map(.hours = time_between(.created_at; .first_review_at; "h"))
| group_agg({author};
    (map(.hours)) as $hours
    | {prs: length, reviewed: ($hours | count_nonnull), median_hours: ($hours | median),
       waiting: (map(select(.reviews_known and .hours == null)) | length),
       unknown: (map(select(.reviews_known | not)) | length)})
```

```json
[
  {"author": "ana", "prs": 3, "reviewed": 3, "median_hours": 6, "waiting": 0, "unknown": 0},
  {"author": "bo", "prs": 2, "reviewed": 1, "median_hours": 1, "waiting": 1, "unknown": 0},
  {"author": "cy", "prs": 1, "reviewed": 0, "median_hours": null, "waiting": 0, "unknown": 1}
]
```

The same answer is computed in SQL by `tests/sql/case_graphql_connection.sql`, and the test run compares the two on five engines (case `case_graphql_connection` in `tests/cases.json`).

## What this page does not cover

- **Asking for the next page.** The caller sends `endCursor` back as `after` while `hasNextPage` is true, and keeps each reply. The cursor of every row is in the table of stage 2 for a caller that resumes from a row.
- **A long inner connection.** The reviews are a connection with its own page size. A pull request with more reviews than the query asked for returns the first ones and an inner `pageInfo`; the query here did not ask for it, and a real one should, and should check it.
- **Going on with partial data.** Passing `true` is a decision about this reply. When the message says the whole query failed, the right step is to ask again.

## The functions used

| Function | What it did here | How it is written | Tutorial chapter |
|---|---|---|---|
| `type_outline` | showed `errors?` and the `null` among the reviews | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_outline-type_outline) | 2 |
| `rows_from_connection` | the nodes of both pages as rows; refused the reply with errors until told to keep it; the inner connection per row | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_connection_rows-rows_from_connection) | 2 |
| `unnest_outer` | one row per review, keeping pull requests without any | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_unnest_arr-unnest-unnest_outer) | 2 |
| `cast_columns` | ISO text to timestamps | [types](../90-reference/05-families/10-types.md#cast_columns) | 1 |
| `group_agg` | reviews to pull requests, then pull requests to authors | [grouping](../90-reference/05-families/20-grouping.md#group_agg) | 4 |
| `min_nonnull` | the earliest review | [math](../90-reference/05-families/05-math.md#min_nonnull-max_nonnull-min_by_nonnull-max_by_nonnull) | 4 |
| `time_between` | hours from opening to first review | [time zones and calendar](../90-reference/05-families/15-time-zones-and-calendar.md#time_between) | 1 |
| `count_nonnull`, `median` | the waits that exist, and their middle | [math](../90-reference/05-families/05-math.md#nonnull-count_nonnull-sum_nonnull-mean), [math](../90-reference/05-families/05-math.md#quantile_disc-quantile_cont-median-quantiles_disc-quantiles_cont) | 1, 4 |

The chapters are those of the [tutorial outline](../../steering/tutorial-outline.md). The other cases are listed in the [index](index.md).
