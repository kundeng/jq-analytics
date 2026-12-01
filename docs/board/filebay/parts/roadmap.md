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
