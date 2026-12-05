# Writing a learn chapter

The accepted example is `docs/guides/15-learn/01-groups/`. Read all of it before writing: the page, its components, its data. `docs/steering/tutorial-outline.md` fixes each chapter's question, data, functions and hand check.

## The page

One folder per chapter, `NN-slug/`, holding `index.mdx`, its components (`.jsx`), `chapter.module.css` (copied from chapter 1 and extended only where needed), `data.js` and the input rows as `.json`. Nothing is shared between folders, and nothing comes from another site.

Order of a chapter, each part as short as chapter 1's:

1. Front matter: `title`, `sidebar_position` (the chapter number), `description` (one sentence).
2. The question in bold, one sentence. Then the rows, drawn by a component, with the awkward ones marked and named.
3. **The answer first**, as a table, and one hand check worked on paper from the rows.
4. **The idea**, as a picture the reader steps through or moves, computed from the rows by `data.js`, not typed in.
5. An `:::info` with what each part receives: the one input value (a table, one group, one row, a list), and what the function does when handed the wrong one.
6. **The program, one stage at a time**, each stage run.
7. The choices that could have gone another way (nulls, ties, an interval's end), each where it first matters.
8. **The same question in other tools**, in tabs (this library, plain jq, SQL, pandas), one sentence each on where they differ. Leave out a tool that has no form of it, and say so.
9. A `:::warning` or `:::danger` for the quiet mistake, only where a real one exists, shown by a run.
10. **Try it**: two exercises with answers in `<details>`.
11. **What you can do now** (three lines) and one line naming the next chapter and the cases that use this one.

Parts 4, 7, 8 and 9 are left out where the material gives nothing to say; never filled for form. A chapter with many functions teaches its question first and gives the remaining functions a short run each under one heading, not a list of descriptions.

## Rules

- One scenario: a made-up service desk. No real names, hosts, employers or values. Reuse chapter 1's ids (R1…) and groups (Network, Desktop) where the same thing is meant.
- Every output is written by a run, never by hand: `python3 tools/check_primer.py --library --write <page> <jq>`, then without `--write` on jq, gojq and jaq: 0 differences. A block that reads rows opens with `# input: <path from the repository root>`.
- Every number in prose, in a table or in a picture is checked against a run or worked out by hand from the rows shown.
- Plain sentences for a CS junior, American spelling. No drama, no metaphors, no "simply". A term is defined where it first appears.
- A `.mdx` page: a bare `<` or `{` in text is code; use backticks. Blank lines round `:::`. Components are plain React with hooks, plain arrays (no spread of a Map or Set), colours readable in light and dark (`currentColor`, the theme variables chapter 1 uses), SVG text at least 13, a label for screen readers, and nothing that works by hover alone.
- The library is not changed. A defect found is written to `docs/history/note-2026-12-01-learn-chapter-findings.md` with a program that shows it.

## Done

The page builds (artbay's `build_page`, or `node ~/Dropbox/Projects/artbay/viewer/mdx/build.mjs <page>`), the checker reports 0 differences on three engines, and the chapter has been read once from the top as a reader who knows only the chapters before it.
