# The alpha and the announcement come after the feature specs

Status: decided by the agent; the owner may reverse. 2026-11-23, at the owner's question on the board ("spec 90 is obviously not done, and it has to be moved further back").

## What changed

Specs run in number order. Alpha readiness was 85 and the announcement 90, but specs 95, 100, 105 and 110 were built after 85 started (0.17.0 to 0.20.0, committed, not pushed), and 115 and 120 were drafted after them. The numbers no longer showed the order the work runs in.

- Alpha readiness: 85 → **125** (`docs/specs/125-alpha-readiness/`). Tasks 1 and 4 (README opener, install, how it was made, CHANGELOG, recipe and release-note drafts) stay done. Tasks 2 (a green CI run), 3 (the demo) and 5 (the tag) are open and wait on the owner or the first push.
- The announcement: 90 → **130**. It has no spec folder; it is the board's row and the drafts in `docs/announce/` and the board's Announcement drafts page. It runs after the tag and needs the owner's approval of every text.
- Order now: 115 more window functions (started), 120 ranks and interpolation (draft), 125 alpha readiness, 130 announce.

## What it does not decide

Which version the alpha tags stays open: `docs/decisions/2026-11-21-04-zones-and-what-the-alpha-contains.md`, Q2. Running 125 after 120 means the CHANGELOG and release notes, which stop at 0.16.1, are rewritten for whatever the tag holds.

## Later the same day

The owner asked why 122 and 123 (drafted today, started in their own worktrees) ran ahead of the lower-numbered 115 and 120, and said the earlier ones may move to after the release if they can wait.

- **115 stays before the alpha.** Its nine functions and their cases are written and pass; the design section, read-out notes, README and skill rows are left. It is the next to finish, and 122 and 123 merge after it because all three change `analytics.jq` and `tests/cases.json`.
- **Ranks and interpolation moves from 120 to 135**, after the alpha and the announcement. Nothing is built, no survey question asks for it (it rests on completeness against SQL), and 125 no longer depends on it.
- Order now: 115, 122, 123, 125 alpha readiness, 130 announce, 135 ranks and interpolation.

## Reversal

Rename the two numbers back; no code depends on them.
