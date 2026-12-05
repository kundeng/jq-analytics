# Start here

Get jq and the library, run one program, and learn how the chapters are laid out. It takes a few minutes.

## 1. Get jq

Any of jq 1.7.1 or later, gojq or jaq works, and they give the same answers for this library.

```bash
brew install jq          # macOS
sudo apt-get install jq  # Debian and Ubuntu
jq --version
```

## 2. Get the library

The library is one file, `analytics.jq`. Put it in a folder of its own; `-L` tells jq where to look for it.

```bash
mkdir -p ~/jq-lib && curl -fsSL -o ~/jq-lib/analytics.jq \
  https://raw.githubusercontent.com/kundeng/jq-analytics/main/src/jq_analytics/analytics.jq
```

From Python, `pip install git+https://github.com/kundeng/jq-analytics` installs it with the `jq` package; the README's "Loading it" table shows the other ways to load it.

## 3. Run one program

Save six requests to a file, `requests.json`. Each has the group that handled it and the hours it took; R3 has no group and R5 is still open.

```json
[
  {"id": "R1", "group": "Network", "hours": 2},
  {"id": "R2", "group": "Desktop", "hours": 5},
  {"id": "R3", "group": null, "hours": 1.5},
  {"id": "R4", "group": "Network", "hours": 9},
  {"id": "R5", "group": "Desktop", "hours": null},
  {"id": "R6", "group": "Desktop", "hours": 3}
]
```

Then count the requests in each group:

```bash
jq -c -L ~/jq-lib 'include "analytics"; group_agg({group}; {requests: length})' requests.json
```

```jq
# input: docs/guides/15-learn/01-groups/requests.json
group_agg({group}; {requests: length})
```

```json
[
  {"group": "Network", "requests": 2},
  {"group": "Desktop", "requests": 3},
  {"group": null, "requests": 1}
]
```

Three things to notice, each taught properly later:

- The whole file is **one value**, an array of rows, and `group_agg` takes that one value. The basics explain why that matters in jq.
- The request with no group is kept, as a group of its own, rather than dropped.
- Every program in these guides is run on jq, gojq and jaq, and the outputs you see are the ones they printed.

## 4. How to read a chapter

Each chapter of [Learn](15-learn/index.md) answers one question about a made-up service desk, in the same order:

1. the question, and the rows it starts from, with the awkward ones marked;
2. the answer, before any code, and a check you can do by hand;
3. the program, one stage at a time, with each stage's output;
4. the same question in plain jq, SQL and pandas, side by side;
5. two exercises, with answers you can open.

## Where to go next

- **New to jq:** [the jq basics](10-jq-basics/index.md), then [Learn](15-learn/index.md) from chapter 1.
- **You know jq and want the library:** [Learn](15-learn/index.md) from chapter 1; skip a chapter whose question you already answer.
- **You have an API reply in hand:** [the cases](20-cases/index.md).
- **Looking something up:** [the reference](90-reference/index.md).
