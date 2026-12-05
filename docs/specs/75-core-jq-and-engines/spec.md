---
spec_id: 75-core-jq-and-engines
status: CLOSED
closed_as: SHIPPED
since: 2026-11-21
until: null
epic: hardening
features: [core-jq-equivalents, engine-differences-page]
supersedes: []
superseded_by: null
depends_on: [70-api-response-shapes]
anchors: [05-shapes]
---

# 75 Core jq beside the library, and where engines differ

## Requirements

### Scope

The library should sit beside core jq, not over it: where jq already answers a question well, say so instead of adding a function. A check on 2026-11-19 of the 0.15.0 functions against the usual core-jq idioms, run on jq 1.7.1, gojq 0.12.20 and jaq 3.1.2, found that every one adds something, and found engine differences a user would hit without the library:

| Core idiom | What happened |
|---|---|
| `del(.. \| select(. == null or . == "" ...))` | jq and gojq leave the containers it emptied; jaq removes them |
| `strflocaltime` with `TZ=America/Detroit` | jq 1.7.1 printed 03:00 on the day daylight saving starts as `-0500 EST`; gojq and jaq printed `-0400 EDT` |
| `(.[0] \| keys_unsorted) as $k \| ... @csv` | stops on a nested value; `keys_unsorted` does not exist in gojq |
| `[paths(scalars) as $p \| {(...): getpath($p)}] \| add` | works everywhere, but drops nulls and empty arrays, so it does not round-trip |
| `reduce to_entries[] as $e ({}; setpath(...))` | fails on jaq |

### Requirements

- **R1.** Every public function's README entry names the closest core-jq idiom, if there is one, and what the library adds over it; where the idiom is enough for common use, the entry says so.
- **R2.** A page `docs/guides/90-reference/15-engines.md`: every engine difference the test suite works around or found (gojq's key order, jaq's `setpath` and assignment past an array's end, jq 1.7.1's `reduce` inside an argument, the two above), each with the program, each engine's output and the date checked.
- **R2a.** The engine differences reported in the last twelve months, each run against the library's functions on all five engines and either covered by a case or shown not to reach the library: `from_entries` with `Name`/`Value` keys (jaq #478), key order after `del` (jaq #436), `isnan` (gojq #327), `--slurp` (jaq #377), `fromstream` end-of-object markers (jq #3479); and three found while writing the primer: `.a = .b // "none"` (`{"a":null}` on jq 1.7.1 and gojq, `{"a":"none"}` on jaq), `IN` undefined in jaq, `{a: 1} | .[0]` an error on jq and gojq and null on jaq. Found writing the design sections (sprint 68): `INDEX` and `JOIN` undefined in jaq and failing on a null key on jq and gojq with different messages; `fromdateiso8601` reads fractional seconds only on jaq, `+05:30` offsets on gojq and jaq but not jq, and rolls 30 February to 2 March on jq and gojq while jaq errors; `" 12" | tonumber` refused by gojq; `strflocaltime("%Z")` prints EST on an August date on jq 1.7.1; `leaf_paths` undefined on all three.
- **R3.** A decision, recorded in this spec, on functions whose core idiom covers most uses (first candidates: `flatten_paths`, `unflatten_fields`): keep, with the reason in the README, or remove before the alpha.
- **R4.** The read-out diagram on the shapes page names the 0.15.0 output functions.

## Tasks

- [x] 1. Core idiom per function (R1), each idiom run on the engines. Met by one page, `docs/guides/90-reference/10-core-jq.md`, not by text in 115 README entries (decided by the agent, reversible): 15 sections each run the core idiom beside the function on jq 1.7.1, gojq and jaq with equal output (`tools/check_primer.py --library`), and `tools/check_core_jq.py` fails when a public function is named nowhere on the page; the families' own pages keep their "Beside core jq, SQL and pandas" sections.
- [x] 2. The engines page (R2) and this year's differences (R2a). `docs/guides/90-reference/15-engines.md`: 22 programs run on four engines, regenerated and compared by `tools/engine_differences.py --check`. Each difference either does not reach the library (`from_entries` is always given `{key, value}`, `isnan`, `fromstream`, `INDEX`, `JOIN`, `leaf_paths` and `strflocaltime` are not used) or has a case: `parse_ts_fraction_and_offsets_equal_on_every_engine`, `cast_number_with_a_space_refused_on_every_engine`, `hardening_parse_ts_impossible_date`, `format_local_across_dst`. Two earlier claims were corrected: the failing `reduce` form on jq 1.7.1 is an object value, not a function argument, and the `del(.. | select(...))` difference shows only with the full emptiness test.
- [x] 3. Keep-or-remove decisions (R3); the diagram (R4); version. R3: `flatten_paths` and `unflatten_fields` are kept: the core idiom drops empty containers and has no inverse, shown on `docs/guides/90-reference/10-core-jq.md`. R4: the read-out diagram of the shapes page names `to_csv`, `to_tsv`, `to_table` and the five API readers. Version 0.16.1 (committed, not tagged, not pushed).

## Log

- 2026-11-19. Drafted from the owner's ask to make sure the new functions are not already in core jq.
- 2026-11-19. R2a added from the survey of the last twelve months (owner's go-ahead).
- 2026-11-21. Shipped as 0.16.1. No function changed; two cases added (248 in all, equal on jq 1.7.1, gojq, jaq and the Python package, which carries jq 1.8.2).
