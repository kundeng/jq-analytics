---
title: "One value or many"
audience: owner and contributors of the jq-analytics library
status: review
parent: "3 Teaching"
published_to: "Claude Doc ce112df6-fc03-478c-be02-48f4d6eb8879, tab 5556272d-34e6"
written_from:
  - src/jq_analytics/analytics.jq@9d451ba
  - docs/reader-docs/teaching/primer.md@9d451ba
---
# One value or many

A learning note from the code review of 2026-11-18, kept here as raw material for an article. The same text is in the jq tutorial notes, section 2 (50-tutorials/jq-etl in the notes vault).

## The question to ask at every pipe

The hardest habit to build in jq is asking, at every `|`, what the one value going in is. A filter runs once for each value it receives; it never sees "the stream". So the same filter gives different answers on an array and on its elements:

```jq
[{g: "b"}, {g: "a"}] | to_entries          # one run, on the array
[{g: "b"}, {g: "a"}] | .[] | to_entries    # two runs, one per row
```

```json
[{"key":0,"value":{"g":"b"}},{"key":1,"value":{"g":"a"}}]

[{"key":"g","value":"b"}]
[{"key":"g","value":"a"}]
```

On the array the keys are positions; on each row they are field names. `length` the same way: 2 on the array; 1 and 1 on the rows.

## Which built-ins give one value, and which give many

Most built-ins give back exactly one value for one input. The ones that give several, or none, are a short list (output counts checked on jq 1.8.2).

| Kind | Emit several values, or none, for one input |
| --- | --- |
| Expand a container | `.[]`, `.[]?`, and any `[]` suffix such as `to_entries[]` |
| Walk a structure | `..`, `recurse`, `paths`, `leaf_paths`, `tostream` |
| Generate | `range(n)`, `combinations`, `while`, `repeat`, `foreach` |
| Text matches | `scan`, `splits`, and `match` or `capture` with the `"g"` flag |
| Read more input | `inputs` |
| Syntax | the comma (`.a, .b`); `limit(n; f)` passes on up to n of f's values |
| Zero or one | `select(cond)`, `empty`, a failing expression followed by `?` |

| Kind | Emit exactly one value |
| --- | --- |
| Arrays | `map`, `sort`, `sort_by`, `group_by`, `unique`, `unique_by`, `reverse`, `flatten`, `add`, `min`, `max`, `length`, `first`, `last`, `indices`, `del`, `walk` |
| Objects | `to_entries`, `from_entries`, `with_entries`, `keys`, `map_values`, `has` |
| Text | `split`, `test`, `sub`, `gsub`, `explode`, `tojson` |
| Folds | `reduce`, `until` |

Three things make the two lists easy to hold:

- **Pairs with similar names differ exactly here.** `split` gives one array, `splits` gives many strings. `reduce` gives one value, `foreach` gives one per step.
- **`map(f)` is `[.[] | f]`**: expand, apply f to each element, collect. Its result is always one array.
- **Square brackets collect.** `scan("[0-9]+")` is several strings; `[scan("[0-9]+")]` is one array.

## A name can mislead: group\_by

`group_by` does not hand its groups on one at a time. It gives one array of groups:

```jq
[{g: "b", x: 1}, {g: "a", x: 2}, {g: "b", x: 4}] | group_by(.g)
```

```json
[[{"g":"a","x":2}],[{"g":"b","x":1},{"g":"b","x":4}]]
```

One value: an array holding two groups, each group an array of rows. Whatever follows the next `|` receives that whole array once. To work on each group, write `map(...)`, and the result stays one array, or `.[]`, and the groups become separate values.

## What this library assumes

Every function in jq-analytics takes the whole table as one value, an array of rows, and gives one value back. No public function emits several values. `.[]` appears only inside the definitions, always wrapped in `[ ... ]` or `map`. The README's rule 6, "One value in", lists the few functions whose input is something else: a list of values, one partition, a single string or number, an object of tables, a measure context.

### Said another way: like n8n

In n8n every node receives a list of items and hands a list of items to the next node. The library follows the same convention: every function receives one array of rows and hands one array on, unless its entry says otherwise.

| n8n | this library | plain jq |
| --- | --- | --- |
| the connection between nodes carries a list of items | the pipe between functions carries one array of rows | the pipe carries values one at a time; an array is one of them |
| a Code node set to "run once for all items" | a function: `group_agg`, `join_left`, `pivot` | a filter applied to the whole array |
| a Code node set to "run once for each item"; an expression in a node's field | the expression arguments: `.site` in `group_agg(.site; ...)`, the keys of a join | `map(f)`, or `.[] \| f` |
| nodes that read something other than the item list | the functions in between: a list of values, one partition, a single string, a measure context |  |

Where the comparison stops: n8n runs most nodes once per item without being told, so the loop is hidden. jq hides nothing. A function sees exactly the one value it is given, and the loop over rows is written out, as `map` or as an expression argument. And plain jq, without the library, is the opposite of n8n: its pipe passes values one by one, and a list exists only where you collect one.

## When the assumption is broken

Measured on jq 1.8.2 by passing one row where a table is expected (`$rows[] | f` instead of `$rows | f`):

| What happens | Functions | What you see |
| --- | --- | --- |
| stops, with jq's own message | group\_agg, the joins, window, state\_blocks, tree\_paths, rollup, to\_map | `Cannot index string with string "g"` |
| stops, with jq's own message | profile, unpivot | `string ("b") has no keys` |
| does not stop | mode, value\_counts, count\_nonnull | an answer about the row's field values, not the table's rows |

The message names neither the function nor the cause: the function reached into what it took for a row and found a field's value. When a jq error makes no sense, check what the one input value was. A check in the library that says so plainly is planned as sprint 60, after the code review.

## For the article

- Open on the two `to_entries` runs: same filter, same data, different answers.
- The two tables are the reference a reader keeps.
- `group_by` is the example of a name that suggests a stream and gives an array.
- Close on the failure table: what the wrong assumption looks like when it happens.
