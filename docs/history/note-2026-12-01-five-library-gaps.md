# Five library gaps to pick up (2026-12-01)

Writing the learn chapters found five places where `analytics.jq` gives a wrong or unclear answer without an error. Each is written up with a program and its output in `docs/history/note-2026-12-01-learn-chapter-findings.md` (commit `cb814ad`). Nothing in the library has been changed.

Kun, 2026-12-01: these are library problems; pick them up in a Paseo agent on this repository.

| Function | What goes wrong | Kind | Chapter |
|---|---|---|---|
| `window` | a window function that returns a list one short shifts every later row's value, last row null, no error | silent wrong answer | 3 |
| `local_time`, `format_local`, `tz_offset` | null is read as 0 seconds and gives a 1969 wall clock, where the README says null is unknown | silent wrong answer | 7 |
| `cast_columns` | a bad timestamp's error names the value but not the column, although its comment says it names the column | unclear error | 5 |
| `nodes_from_nested` | a children field that no node has gives the root alone; on flat rows it overwrites `parent` with null | silent wrong answer | 11 |
| `without_filter` | a field that is in none of the report's levels removes nothing, so every share is 1 | silent wrong answer | 12 |

What done looks like: for each, a decision (fix, or keep and document) and, for a fix, a test in `tests/` that runs on jq, gojq and jaq, and the chapter's warning updated. NOTES.md suggests the fix for each (a length check in `window`, null in null out for the three time functions, the column in `cast_columns`' message, an error when no node has the field, refusing a field outside `.members` as `shift` does).
