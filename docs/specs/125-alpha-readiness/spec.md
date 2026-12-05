---
spec_id: 125-alpha-readiness
status: ACTIVE
closed_as: null
since: 2026-11-21
until: null
epic: release
features: [readme-opener, ci-engine-matrix, one-line-install, playground-demo, authorship-note, cookbook-recipe]
supersedes: []
superseded_by: null
depends_on: [70-api-response-shapes, 75-core-jq-and-engines, 67-learning-from-the-questions, 115-more-window-functions, 122-quality-check-and-replace, 123-time-between, 124-tutorial-cases-from-api-replies]
anchors: []
---

# 125 Alpha readiness

## Requirements

### Scope

What a first-time reader needs before the library is announced (sprint 130), from the places it will be announced: Show HN asks for something people can run without signing up and excludes quickly generated one-offs; r/commandline polices AI-generated projects; the awesome-jq list and the jq wiki Modules page are where people search.

### Requirements

- **R1. README opener.** The README opens with three before/after examples, each a common question (a join of two files, a group with a median, a time-zone or "who held it" case): the plain-jq answer, the library's, and the output.
- **R2. Install in one line.** Download `analytics.jq` from a tagged release and `include "analytics"` with `-L`; also the Python package.
- **R3. CI.** GitHub Actions runs the cases on jq 1.7.1, jq 1.8.x, gojq, jaq and the Python package on every push; the README shows the matrix with exact versions and the badge.
- **R4. A demo with no install**: a link to a jq playground with the library loaded, or a short recording.
- **R5. How it was made.** A short README section: written with an AI coding agent, every function checked against DuckDB on five engines, a code read-out of every definition, reviewed by the author.
- **R6. A Cookbook recipe** for the jq wiki that uses the library on one common question.
- **R7. Release notes** for the alpha and a CHANGELOG from 0.1.0.

## Tasks

- [x] 1. README opener (R1) and install (R2). Three before/after questions (a left join, the median of each group, since spec 124 replaced by case 1's short form: a paged API reply to a median per group, which device held an address) with plain jq and the library, every output generated on three engines; an Install section with a `curl` line and `pip install git+…@<tag>`, where `<tag>` is a release tag to be chosen at the alpha.
- [ ] 2. CI matrix (R3). Written: `.github/workflows/test.yml` runs the cases on jq 1.7.1, gojq 0.12.20, jaq 3.1.2 and the Python package, then the read-out, primer, design, core-jq, engines and cookbook checks; the README shows the matrix and the badge. Never run: GitHub runs it on the first push, so the task closes when a run is green.
- [ ] 3. Demo (R4). Asks the owner: `docs/decisions/2026-11-21-03-demo-and-alpha-tag.md` (recording, browser playground, or neither); nothing to build until he answers.
- [x] 4. Authorship section (R5), Cookbook recipe draft (R6), CHANGELOG and release notes (R7). README "How it was made"; `docs/history/draft-2026-11-21-cookbook-recipe.md` (its output checked on three engines; not posted); `CHANGELOG.md` from 0.1.0 to 0.16.1; `docs/history/draft-2026-11-21-alpha-release-notes.md` (not published).
- [x] 6. Fix the gap tutorial case 2 found (spec 124 Log, Gaps found): `rows_from_connection(conn; true)` gives no rows for a null connection even when the input holds no `errors`, as a connection inside a row does; the one-argument form still refuses a null and its message says to pass `true`. Two cases (a nested null with `true`, the error without it), case 2 and its test case changed to use it, the read-out note gains "A connection inside a row". 0.23.1.
- [ ] 7. Fix the five gaps the Learn chapters found (`docs/history/note-2026-12-01-five-library-gaps.md`, details and the suggested fix for each in `docs/history/note-2026-12-01-learn-chapter-findings.md`): `window`'s length check, null in null out for `local_time`, `format_local` and `tz_offset`, the column in `cast_columns`' timestamp error, an error from `nodes_from_nested` when no node has the children field, `without_filter` refusing a field outside the levels. Each with a case on every engine, and the chapter's warning changed to match.
- [x] 8. (2026-12-05) The Learn chapters in CI: `check_primer.py --library` on each `docs/guides/15-learn/*/index.mdx` in `.github/workflows/test.yml` (run by hand 2026-12-04: 13 chapters, 0 differences on jq, gojq and jaq).
- [x] 9. (2026-12-04, see Log) Before the first push: move `docs/history/claude-docs-2026-11-21/` out of the repository (decision 2026-11-23-02, Q1), to a private folder outside any pushed repo.
- [ ] 5. Tag the alpha. The owner's: the tag waits for the end of his review and a green CI run (decision 2026-11-21-03).

## Log

- 2026-11-19. Drafted from the survey of announcement places; the alpha also waits for the end of the owner's review.
- 2026-11-19. Renumbered from 70 to 85 so that 70, 75 and 80, drafted the same day, run before it.
- 2026-11-21. Started. R1, R2, R5, R6 and R7 done in the repository; R3 written and never run; R4 and the tag wait for the owner.
- 2026-11-21. CI run locally as a stand-in (every step of `.github/workflows/test.yml` on this Mac: 248 cases on jq 1.7.1, gojq, jaq and the Python package; the read-out build, skill build, primer, design, core-jq and cookbook checks, the core-jq coverage check, the engine table): all pass. It caught a damaged row in `docs/guides/90-reference/15-engines.md` (an edit had replaced a table row with a prose row) and a block-pairing flaw in `tools/check_primer.py`, both fixed. Not covered by this stand-in: Ubuntu, the apt jq 1.7.1, `go install` and `cargo install`, so task 2 stays open. Both install routes were run from a clean directory: copying `analytics.jq` and `jq -L`, and `pip install .` into a new virtual environment with `jq_analytics.include()`; both gave the same answer.
- 2026-11-21. Specs 95, 100, 105 and 110 (versions 0.17.0 to 0.20.0) were added after this spec started; the README, the release-notes draft and the CHANGELOG are updated for them (127 functions, 304 cases). What the alpha contains is the owner's question 2 in decision 2026-11-21-04. The local stand-in for CI was run again after each: all steps pass.
- 2026-11-23. Renumbered from 85 to 125, and the announcement from 90 to 130, so that the feature specs 95 to 120, built or drafted after it, come before it in number order (`docs/decisions/2026-11-23-01-alpha-after-the-feature-specs.md`). Tasks 1 and 4 stay done; the CHANGELOG and release notes they wrote stop at 0.16.1 and are brought up to what the alpha holds when it is tagged.
- 2026-11-23. Depends on 122 (quality checks and replace), which the owner placed before the alpha.
- 2026-11-23. Depends on 123 (time between in any unit), placed before the alpha.
- 2026-11-23. Depends on 124 (tutorial cases from API replies), placed before the alpha by the owner.
- 2026-11-23. No longer depends on ranks and interpolation: that spec moved from 120 to 135, after the alpha, by the owner's word.
- 2026-11-23. Specs 115, 122, 123 and 124 closed; every spec this one depends on is closed. The README's first opening question is now case 1 of the tutorial cases (spec 124). Counts for the release notes: 143 public functions, 388 cases on five engines, version 0.23.0. Open: tasks 2 (CI on the first push), 3 (demo) and 5 (tag), the owner's.
- 2026-11-24. Task 6 added and done at the owner's word ("fix it", before the alpha): the defect tutorial case 2 found in `rows_from_connection`. Adopted here, the ACTIVE spec, rather than a spec of its own. 0.23.1.
- 2026-12-04. Tasks 7 to 9 added on the owner's "go with sane defaults": the gaps the Learn chapters found are fixed before the tag, the chapters join CI, and the old board pages leave the repo before the first push. The tag (task 5) also waits for them.
- 2026-12-04. Task 9: the old board pages and their comment threads (`docs/reader-docs/project-board/`, then `docs/history/claude-docs-2026-11-21/`, and their `.comments/` files) are kept in a private folder outside the repository, and every unpushed commit was rewritten without them (83 commits, 75 after empty ones dropped); `git log --name-only origin/main..main` names none of those paths. Done at the owner's yes.
- 2026-12-05. Task 8: `.github/workflows/test.yml` runs `check_primer.py --library` on `docs/guides/05-start-here.md` and each `docs/guides/15-learn/*/index.mdx`; run by hand on this Mac, every page 0 differences on jq, gojq and jaq (GitHub Actions is off on the owner's repos, so no GitHub run). The guides were rearranged the same day for learners (front page, start here, jq basics, the chapters from simple to special, reference last).
