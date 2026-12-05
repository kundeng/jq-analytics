# What is published where: the repo, private notes, and the site

Status: defaults taken by the agent on 2026-12-04 at the owner's "go with sane defaults" (Q1 A, Q2 A); the owner may reverse. Nothing is pushed or posted by this. Raised 2026-11-23 from the owner's comment on the Tutorial outline page ("is this ready to go? what's the plan for publishing").

## Where things stand

- **Update 2026-12-04.** The thirteen Learn chapters are written (`docs/guides/15-learn/`, `.mdx`, Docusaurus form, 0 differences on three engines) and await the owner's reading; five library gaps they found are spec 125 task 7. Main is 75 commits ahead of GitHub.
- **Not ready to publish (2026-11-23).** The tutorial outline was an outline: thirteen chapters planned, none written (spec 67 put the chapters and articles after the alpha). The alpha itself is not ready: spec 115 is uncommitted, 120 is a draft, CI has never run, nothing has been pushed since 0.15.2 (26 commits ahead), the review is open, and the demo and tag are open (`2026-11-21-03-demo-and-alpha-tag.md`).
- **No plan was recorded** for what goes where. The only line is in the old sprint plan: "companion pages or articles under bayeslearner.org, written from the design documents and linked from the README". The site already has a "jq tips" series.
- **The project-board pages must not be pushed as they are.** `docs/history/claude-docs-2026-11-21/` (added locally on 2026-11-21, never pushed) holds findings from real work data (DHCP and RADIUS numbers) and links to the private Claude Doc. The repo is public, and its specs promise made-up data only.

## Q1. What stays in the public repo

| Option | What it is | Cost |
|---|---|---|
| A. The library and what explains its code | `analytics.jq`, tests, README, CHANGELOG, specs, decisions, `docs/design/`, `docs/guides/90-reference/10-core-jq.md`, `docs/guides/90-reference/15-engines.md`, the generated family read-outs (`docs/guides/90-reference/05-families/`), the primer, the agent skill | none; the read-outs are generated from the code and must ship with it |
| B. A, plus the project-board pages after removing the work findings and doc links | the sprint history and survey public | edits to every page before each push, and the risk of missing one |

Recommendation: A. Move `docs/history/claude-docs-2026-11-21/` out of the repo before the next push, into the private investigation workspace, where the board doc is refreshed from.

## Q2. Where the tutorial and articles go

The owner's sites direction (homecloud-sites, `docs/steering/direction.md`) already names three kinds of site: the main site `bayeslearner.org` (employers, clients), the learn site `learn.bayeslearner.org` (practitioners: free courses as Quarto books and the tech blog, together), and product sites `<product>.bayeslearner.org` (users of one product: landing, docs, changelog). The learn site's builder was settled on 2026-11-23 in filebay (`docs/decisions/2026-11-23-01-file-viewer-product.md`, question 5): Docusaurus for Markdown and MDX pages, Quarto for course books under `/courses/<book>/`, one address. Hosting was settled in homecloud-sites (Q5, 2026-10-03): each site's source in the private sites repository, its built output released to its own public repository's `gh-pages` branch and served by GitHub Pages. The learn site is not built yet. The old "jq tips" series sits in that repo's `sources/`, which is to be redone into the learn site and retired.

| Option | What it is | Cost |
|---|---|---|
| A. The learn site, all Docusaurus | the tutorial chapters, the articles ("One value or many", the design docs) and the cookbook recipe as Docusaurus pages. Their jq outputs are written and checked by this repo's own tools (`tools/reference_examples.py` fills an example's output, `tools/check_primer.py` compares every block on each engine), which Quarto cannot do: it has no jq engine and runs one interpreter, not five. Each chapter pinned to a tagged library release; linked from the README | waits for the learn site to exist; the two tools take a page path instead of the README and the primer |
| A2. The learn site, the tutorial as a Quarto book | as A, but the tutorial at `/courses/jq-analytics/`, its jq run through bash chunks | one engine only, outputs not checked across engines, and Quarto's default look unless the site's design tokens become a Quarto theme |
| B. A product site, `jq-analytics.bayeslearner.org` | landing, docs and changelog for the library | a site for what the GitHub README already does; teaching would still belong on the learn site |
| C. GitHub Pages in the library repo | the tutorial versioned with the code | a site build inside the library repo, outside the sites plan |

Recommendation: A, and no separate site for the library. Quarto stays for the course books whose code is R or Python, or which need numbered equations and cross-references. The README and repo docs are its product page. The outline stays in this repo as the plan until chapter 1 is written, then becomes the book's table of contents on the learn site.

## Meanwhile

Nothing is pushed or posted. The board pages stay local.

## Answers

- 2026-12-04, defaults taken by the agent at the owner's word "just go with sane defaults" (chat): Q1 A, the library and what explains its code stay public, and the old board pages leave the repo before the first push (spec 125 task 9). Q2 A, the tutorial and articles go to the learn site as Docusaurus pages, each pinned to a tagged release, with no separate site for the library. The owner may reverse either.
- 2026-12-04, at the owner's yes: Q1 carried out. The old board pages are in a private folder outside the repository, and the unpushed history was rewritten without them (spec 125 task 9).
