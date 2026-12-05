# jq basics

How jq itself works, before any library, in the order to learn it. Each chapter uses the same made-up service desk as Learn, and every output on the page comes from a run.

1. [Values and filters](01-values-and-filters/index.mdx): the six kinds of JSON value, and how a path such as `.requester.site` reaches one part of a document.
2. [Pipes and many outputs](02-pipes-and-many-outputs/index.mdx): how one value becomes many and many become one again, and why that decides what every later step sees.

Being written, in this order: building results (objects, arrays, `map`, `select`); reading files (`--slurp`, `inputs`); variables and `reduce`; jq in the shell; when it goes wrong.

Until those are written, the older [primer](05-primer.md) and [one value or many](10-one-value-or-many.md) cover the same ground in question-and-answer form. The primer becomes a "common jq questions" page in the reference once the chapters replace it.

Then go on to [Learn](../15-learn/index.md).
