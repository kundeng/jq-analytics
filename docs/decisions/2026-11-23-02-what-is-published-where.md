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

The owner's sites direction (homecloud-sites, `docs/steering/direction.md`) already names three kinds of site: the main site `bayeslearner.org` (employers, clients), the learn site `learn.bayeslearner.org` (practitioners: free courses as Quarto books and the tech blog, together), and product sites `<product>.bayeslearner.org` (users of one product: landing, docs, changelog). The learn site's builder was settled on 2026-11-23 in filebay (`docs/decisions/2026-11-23-01-file-viewer-product.md`, question 5): Docusaurus for Markdown and MDX pages, Quarto for course books under `/courses/<book>/`, one address. Hosting was settled in homecloud-sites (Q5, 2026-10-03): each site's source in the private sites repository, its built output released to its own public repository's `gh-pages` branch and served by GitHub Pages. The learn site is not built yet. The old "jq tips" series sits in that repo's `sources/`, which is to be redone into the learn site and retired.

| Option | What it is | Cost |
|---|---|---|
| A. The learn site | the tutorial as a Quarto book at `/courses/jq-analytics/`, since its chapters run jq examples at build time (frozen per chapter, so one chapter's change re-runs only that chapter); articles ("One value or many", the design docs) and the cookbook recipe as Docusaurus pages; each chapter pinned to a tagged library release and its examples checked the way the repo checks the read-out; linked from the README | waits for the learn site to exist |
| B. A product site, `jq-analytics.bayeslearner.org` | landing, docs and changelog for the library | a site for what the GitHub README already does; teaching would still belong on the learn site |
| C. GitHub Pages in the library repo | the tutorial versioned with the code | a site build inside the library repo, outside the sites plan |

Recommendation: A, and no separate site for the library. The README and repo docs are its product page. The outline stays in this repo as the plan until chapter 1 is written, then becomes the book's table of contents on the learn site.

## Meanwhile

Nothing is pushed or posted. The board pages stay local.
