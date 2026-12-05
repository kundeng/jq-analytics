# Alpha: how to give people a demo with no install, and when to tag

Status: open. Raised 2026-11-21 while working spec 85 (renumbered 125 on 2026-11-23).

## Decision asked

Two things in spec 125 (was 85) are outward-facing and so the owner's: the demo that needs no install (R4) and the alpha tag (task 5).

## What was checked

- jqplay.org runs a program on pasted JSON but has no way to load a file, so `include "analytics"` does not work there. The whole library is one 1,800-line file, which a paste could hold, but a link to a pasted playground state is not something the repository can make or keep.
- Show HN asks for something runnable without signing up (`docs/history/research-2026-11-19-questions.md`, section 2).
- CI is written (`.github/workflows/test.yml`) and has never run: it runs on the first push.
- The author's review of the read-out, the design and the skill is still open; the alpha waits for it.

## Options

| Option | What it is | Cost |
|---|---|---|
| A. A short recording (asciinema or a GIF) of the three questions in the README | shows it working, runs nowhere | one afternoon; the recording shows one engine |
| B. A static page on GitHub Pages that runs jq in the browser (jq built to WebAssembly) with the library preloaded | a real playground with no install | a new page and a pinned third-party jq build to maintain; outward |
| C. Both skipped for the alpha; the README's three questions with their outputs are the demo | nothing to build | Show HN's "runnable without sign-up" is met only by `curl` and `jq` locally |

## Recommendation

A for the alpha, B if the library gets traction. The tag waits for the end of the owner's review; the commits up to `0.16.1` are ready to tag.

## Meanwhile

Nothing is tagged, pushed or posted. The drafts are `docs/history/`.
