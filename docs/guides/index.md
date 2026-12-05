# Learning jq analytics

Guides for answering everyday analytic questions about JSON and YAML with jq and the `analytics.jq` library: counts and medians per group, joins, time zones, state over time, intervals, trees and reports. They are written for someone who has data arriving as JSON and has been answering questions about it with ad hoc jq or a spreadsheet.

## The parts, in reading order

| Part | What it teaches | Uses the library |
|---|---|---|
| [Start here](05-start-here.md) | get jq and the library, run one program, how a chapter is laid out | yes, once |
| [jq basics](10-jq-basics/index.md) | how jq itself works: one value in, one or many out, and the shell around it | no |
| [Learn](15-learn/index.md) | thirteen chapters, one analytic question each, from one clean table to data you did not make | yes, with plain jq beside it |
| [Cases](20-cases/index.md) | five whole programs, each from an API reply as it arrives to one answer | yes |
| [Reference](90-reference/index.md) | every function by family, what plain jq already does well, where the jq engines differ | for looking up |

## Which path to take

- **New to jq:** Start here, the jq basics, then Learn from chapter 1.
- **You know jq and want the library:** Start here, then Learn; skip a chapter whose question you already answer.
- **You have an API reply in hand:** Start here, then the cases; each links back to the chapters for the functions it uses.
- **Looking something up:** the reference.
