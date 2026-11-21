# Cookbook recipe draft: the median of each group

Draft for the jq wiki's Cookbook. Not posted: posting needs the author's approval of the exact text.

## Recipe

**Problem.** For each group in an array of objects, compute the median of a numeric field. A hand-written version sorts and takes the middle index, which on an even count gives the upper of the two middle values, and does not skip nulls.

**Without a library:**

```jq
[{g: "a", h: 2}, {g: "a", h: 4}, {g: "a", h: 6}, {g: "a", h: 8}, {g: "b", h: 5}]
| group_by(.g) | map({g: .[0].g, median: (map(.h) | sort | .[length / 2 | floor])})
```

gives `a: 6`, though the median of 2, 4, 6, 8 is 5.

**With [analytics.jq](https://github.com/kundeng/jq-analytics)** (one file, `include "analytics"`; jq 1.7 and later, gojq, jaq):

```jq
[{g: "a", h: 2}, {g: "a", h: 4}, {g: "a", h: 6}, {g: "a", h: 8}, {g: "b", h: 5}]
| group_agg({g}; {median: (map(.h) | median)})
```

```json
[{"g":"a","median":5},{"g":"b","median":5}]
```

`median` interpolates between the two middle values, as SQL and pandas do, and skips nulls; `group_agg` lists the groups in order of first appearance.

Disclosure for the wiki: the author wrote this library.
