# Error values beside raising: a Go-style result for the casts

Status: open. Raised 2026-11-23 from the owner's comment on the Types page, at the rule "Both refuse what they cannot read": can a function return a separate error object, as Go does, and put a default in place of the bad value; should the library support that, and what happens when a caller ignores it.

## How jq reports errors now

jq has one error channel, and it is an exception, not a value. `error(x)` stops the filter; `try f catch g` handles it; `f?` turns it into no output at all. `parse_ts` and `cast_columns` use that channel: a bad value stops the program with a message that quotes it (README rule 4: a value quietly turned into null is a row quietly dropped from every later count).

For one value, a default is already one line: `try parse_ts catch $default`. That loses the message, but the caller wrote the `try`, so the choice is visible in the code.

For a table it is not: `cast_columns` stops at the first bad cell, so a `try` around it gives up the whole table. There is no way to keep the good cells, put a default in the bad ones, and still see which cells were bad. That is the real gap.

## What a Go-style result means in jq

Go returns two values, `v, err := f()`, and the caller must name both; ignoring the error takes a visible `_`. jq has no second return slot. The two ways to imitate it:

| Shape | What `map(f)` does with it | Can a caller ignore the error by accident? |
|---|---|---|
| Two outputs, the value then the error | `[1,2] \| map(., "err")` gives `[1,"err",2,"err"]`: every caller that collects outputs gets the errors mixed into its data | no, and that is the problem: it breaks every existing program |
| One object, `{rows, errors}` | one output per call, as now | only by writing `.rows`, which is as visible as Go's `_` |

So the object is the only shape that fits. It must be a new function or a new arity: changing what `cast_columns/1` returns would break every program written against it.

## Prototype, run on jq 1.7.1, gojq and jaq

`cast_columns_report($schema; {default: -1})` on two rows with a 30 February and a number with a leading space gives the same answer on all three engines (gojq sorts the keys):

```json
{"rows": [{"n": 12.5, "t": -1}, {"n": -1, "t": null}],
 "errors": [{"row": 0, "column": "t", "value": "2026-02-30 00:00:00", "message": "parse_ts: not a timestamp: \"2026-02-30 00:00:00\""},
            {"row": 1, "column": "n", "value": " 12", "message": "cast_columns: n = \" 12\" is not a number"}]}
```

The empty `t` in row 1 is null and is not an error: missing is not bad. The prototype is not in the library.

## The same idea elsewhere

DuckDB's `read_csv(..., store_rejects = true)` loads the good rows and writes each bad one, with its line, column and message, to a `reject_errors` table. Spark's `PERMISSIVE` mode keeps a bad record's text in a `_corrupt_record` column. Both keep the data and the errors apart and both are opt-in. pandas' `errors="coerce"` is the version without the error list, which is why the library does not copy it.

## Q1. Support a result with an error list?

| Option | What it is | Cost |
|---|---|---|
| **A. A new arity, `cast_columns($schema; $opts)`, returning `{rows, errors}`** | `$opts.default` (null when absent) goes in bad cells; each failure is one error row: row index, column, value, message. `cast_columns/1` is unchanged and still raises | one definition, its tests against DuckDB's `TRY_CAST` plus a list of the rows it rejected, a section on the Types page |
| B. A new arity that returns just the rows with the default in bad cells | pandas' `coerce` | the bad cells are gone without a trace; against rule 4 |
| C. No change; document `try parse_ts catch $default` for one value | nothing to build | the table case stays all or nothing |

Recommendation: **A**. It keeps rule 4 (no bad value disappears: it is in `errors`), keeps every existing program working (the one-argument form still raises), and a caller who drops the errors has to write `.rows`, where a reviewer sees it. `parse_ts` needs no new form: for one value, `try ... catch` is already the Go-style call. The other functions that raise on bad input (the input checks, `table_checks`) are not in scope; they check a table rather than convert it.

## Q2. If A, the name

`cast_columns($schema; $opts)` (an arity with an options object, as `business_calendar($from; $to; $opts)` has) or `cast_columns_report($schema; $opts)` (a name that says the output is different). Recommendation: the second, because a call whose output changes shape should not look like the call that does not.

## Meanwhile

Nothing is built. The prototype is in the session's scratchpad only.
