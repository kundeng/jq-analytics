# Should `rollup` also return a nested tree, or a pandas-ready form?

Status: open. Raised 2026-11-21 from a comment on the board's old 0.1.1 tab (the thread on "The problem. group_agg answers one question at one level").

## Decision asked

`rollup` returns a flat table: one row per level, a `level` field naming the grouping, and null in the columns summed over. The question is whether to add a second output form beside it.

## What was checked

- SQL `GROUP BY ROLLUP` and DAX `SUMMARIZECOLUMNS` return the same flat shape, and every tool reads it.
- pandas reads the flat rows into a `MultiIndex` with `set_index(["region", "month"])` (pandas 3.1.1, run 2026-11-21); the subtotal rows show `nan` in the index. `pivot_table(margins=True)` writes "All" instead (east 270, west 280, All 550 on the made-up sales rows).
- Malloy's `nest:` returns a tree, region then months.

## Options

| Option | What it adds | Cost |
|---|---|---|
| A. Flat rows only (today) | nothing | a Python user writes one `set_index` line; subtotals read `nan` |
| B. A helper that fills the summed-over columns with "All" | the `pivot_table(margins=True)` look in flat rows | one function, tests against DuckDB |
| C. A nested-tree output, region → months | a tree for JSON consumers | a second shape to document and test; the flat form stays |

## Recommendation

A. The library hands flat rows to the next tool (conventions, "Handing off"), and the pandas view is one line. Take B only if flat rows with "All" turn out to be wanted by a tool other than pandas.

## Meanwhile

The measures page says that flat rows are returned and why. Nothing is built.
