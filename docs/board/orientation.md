# Overview: jq analytics library

## Intro

A jq library for everyday analytics on JSON and YAML. Version 0.23.1: 143 public functions and 390 test cases, every answer checked against DuckDB on five jq engines.

## Here

**Spec 125, alpha readiness, is active.** The library is feature-complete for the alpha; it is neither pushed nor tagged. The last version on GitHub is 0.15.2. The reader docs are being rebuilt as one Docusaurus source that artbay also draws; chapter 4, Groups, is the trial.

## Roadmap

```mermaid
flowchart LR
  a["05 to 124<br/>the library"]:::done --> b["125 alpha readiness<br/>active"]:::active
  b --> c["130 announce"]:::todo
  b --> d["135 ranks and interpolation<br/>draft"]:::todo
  r["reader docs<br/>one source, .mdx"]:::active --> c
  classDef done fill:#e5f4e4,stroke:#2f7d32
  classDef active fill:#e7f1fb,stroke:#1f5fd1,stroke-width:2px
  classDef todo fill:#f0efec,stroke:#888
```

## Why

1. It is written to be read: a reader learns jq's own model from small worked examples.
2. It answers the analytic questions people keep asking about jq, the same on every engine.

## Next

1. The alpha (125): a green CI run on the first push, your review, the demo decision, the tag.
2. `docs/history/claude-docs-2026-11-21/` is not for the public repo; it and its history are cleaned out before the first push (decision 2026-11-23-02).
3. The Learn chapters, in the outline's order, in the form of chapter 4.
