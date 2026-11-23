# The alpha and the announcement come after the feature specs

Status: decided by the agent; the owner may reverse. 2026-11-23, at the owner's question on the board ("spec 90 is obviously not done, and it has to be moved further back").

## What changed

Specs run in number order. Alpha readiness was 85 and the announcement 90, but specs 95, 100, 105 and 110 were built after 85 started (0.17.0 to 0.20.0, committed, not pushed), and 115 and 120 were drafted after them. The numbers no longer showed the order the work runs in.

- Alpha readiness: 85 → **125** (`docs/specs/125-alpha-readiness/`). Tasks 1 and 4 (README opener, install, how it was made, CHANGELOG, recipe and release-note drafts) stay done. Tasks 2 (a green CI run), 3 (the demo) and 5 (the tag) are open and wait on the owner or the first push.
- The announcement: 90 → **130**. It has no spec folder; it is the board's row and the drafts in `docs/announce/` and the board's Announcement drafts page. It runs after the tag and needs the owner's approval of every text.
- Order now: 115 more window functions (started), 120 ranks and interpolation (draft), 125 alpha readiness, 130 announce.

## What it does not decide

Which version the alpha tags stays open: `docs/decisions/2026-11-21-04-zones-and-what-the-alpha-contains.md`, Q2. Running 125 after 120 means the CHANGELOG and release notes, which stop at 0.16.1, are rewritten for whatever the tag holds.

## Reversal

Rename the two numbers back; no code depends on them.
