# jq-analytics: agent contract

A jq library for everyday analytics on JSON and YAML, one file (`src/jq_analytics/analytics.jq`), every answer tested against DuckDB on five jq engines. What it is for and where it stops: `docs/steering/product.md`.

## Load before working

- `spec-driven-dev` and `work-discipline`: the project runs on numbered specs in `docs/specs/`.
- `harness-artifacts` and `artbay`: the Board and every page the owner reads are shown in artbay.
- `jq-analytics` (this repo's own skill, `skills/jq-analytics/SKILL.md`) before writing a jq program with the library.

## The Board

`docs/board/board.abd/index.mdx`, an artbay page. It is generated: edit `docs/board/board.json`, `docs/board/orientation.md` or the files it reads, then reseed from the repository root:

```bash
python3 ~/.agents/skills/spec-driven-dev/board/seed_artbay.py --out docs/board/board.abd
```

Answers the owner saves on it are read with artbay's `page_data` (collection `answers`) and copied into their decision file the same session.

## Direction

The active spec is the one in `docs/specs/` whose frontmatter says `status: ACTIVE`; specs run in number order. Open owner questions are the files in `docs/decisions/` whose `Status:` says open (index: `docs/decisions/README.md`).

## Where things are

| Folder | Holds |
| --- | --- |
| `docs/steering/` | what the library is for, for whom, what holds for every release; the tutorial's plan and how a chapter is written |
| `docs/design/` | numbered design anchors (`05-shapes`, `10-conventions`, `15-background`) and `feature-matrix.md` |
| `docs/specs/` | one spec per sprint, `NN-slug/spec.md` |
| `docs/decisions/` | every decision file, dated |
| `docs/guides/` | everything written for a reader, laid out as the learn site shows it: `index.md` (the front page), `05-start-here`, `10-jq-basics/` (primer, one value or many), `15-learn/` (13 chapters, `.mdx`, simple to special), `20-cases/`, `90-reference/` (the family pages, core jq, engines) |
| `docs/history/` | dated research and unposted drafts |
| `docs/board/` | the Board's config and the generated page |
| `.comments/` | artbay comment sidecars, `<path>.review.yaml`; a moved document takes its sidecar along |

Generated, never edited by hand: `docs/guides/90-reference/05-families/<NN>-*.md` (`tools/readout.py` from the library and `docs/design/families/`), `skills/jq-analytics/references/functions.md` (`tools/skill_build.py`), the zone block in `analytics.jq` (`tools/gen_tzdata.py`), `docs/board/board.abd/` (the seed above).

## Checks

The CI workflow `.github/workflows/test.yml` is the list. Locally, from the repository root:

```bash
uv run --no-project --python 3.13 --with jq==1.13.0 --with duckdb==2.0.0 python -I tests/run_tests.py jq gojq jaq
python3 tools/readout.py --all --check jq gojq jaq
python3 tools/skill_build.py jq gojq jaq
python3 tools/check_primer.py docs/guides/10-jq-basics/05-primer.md jq gojq jaq
python3 tools/check_core_jq.py
```

The workflow also runs `check_primer.py --library` on `docs/design/05-shapes.md`, `docs/guides/90-reference/10-core-jq.md`, the cookbook draft and each case page, and `tools/engine_differences.py --check docs/guides/90-reference/15-engines.md`.
