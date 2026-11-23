# What is published where: the repo, private notes, and the site

Status: open. Raised 2026-11-23 from the owner's comment on the Tutorial outline page ("is this ready to go? what's the plan for publishing").

## Where things stand

- **Not ready to publish.** The tutorial outline is an outline: thirteen chapters planned, none written (spec 67 put the chapters and articles after the alpha). The alpha itself is not ready: spec 115 is uncommitted, 120 is a draft, CI has never run, nothing has been pushed since 0.15.2 (26 commits ahead), the review is open, and the demo and tag are open (`2026-11-21-03-demo-and-alpha-tag.md`).
- **No plan was recorded** for what goes where. The only line is in the old sprint plan: "companion pages or articles under bayeslearner.org, written from the design documents and linked from the README". The site already has a "jq tips" series.
- **The project-board pages must not be pushed as they are.** `docs/reader-docs/project-board/` (added locally on 2026-11-21, never pushed) holds findings from real work data (DHCP and RADIUS numbers) and links to the private Claude Doc. The repo is public, and its specs promise made-up data only.

## Q1. What stays in the public repo

| Option | What it is | Cost |
|---|---|---|
| A. The library and what explains its code | `analytics.jq`, tests, README, CHANGELOG, specs, decisions, `docs/design/`, `docs/core-jq.md`, `docs/engines.md`, the generated family read-outs (`docs/reader-docs/families/`), the primer, the agent skill | none; the read-outs are generated from the code and must ship with it |
| B. A, plus the project-board pages after removing the work findings and doc links | the sprint history and survey public | edits to every page before each push, and the risk of missing one |

Recommendation: A. Move `docs/reader-docs/project-board/` out of the repo before the next push, into the private investigation workspace, where the board doc is refreshed from.

## Q2. Where the tutorial and articles go

| Option | What it is | Cost |
|---|---|---|
| A. The site (bayeslearner.org), as a series beside "jq tips", linked from the README | chapters written from the outline after the alpha; articles from "One value or many" and the design docs; the cookbook recipe | one more series to keep in step with the library |
| B. GitHub Pages in the repo | the tutorial versioned with the code | a site build inside the library repo |

Recommendation: A. The outline stays in the repo as the plan until chapter 1 is written, then becomes the series index on the site.

## Meanwhile

Nothing is pushed or posted. The board pages stay local.
