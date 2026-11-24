---
audience: readers of the library's code, and contributors
status: published
written_from:
  - src/jq_analytics/analytics.jq@a6454d2
  - docs/reader-docs/families/notes/graphs.md@0099bec
generated_by: tools/readout.py
---

# Graphs

Generated from `src/jq_analytics/analytics.jq` and `docs/reader-docs/families/notes/graphs.md`. Do not edit.

## Design

### What it is for

Eight definitions for questions about a network of links: what can be reached from here, how far away is it, what is the best route, what has to come before what, and which nodes hang together. A graph is a table of edges: one row per edge. The arguments `from` and `to` are filters that give each edge's two ends, so `reachable(.a; .b; "fetch")` reads an edge row's start from its `a` field and its end from its `b` field. In jq a `;` separates arguments, a bare parameter such as `from` is a filter run on each row, and a `$name` parameter such as `$start` is a value.

| The question | Use | Output |
|---|---|---|
| what can be reached from a node | `reachable` | node names, nearest first |
| how far away is each of them | `hops` | nodes with a hop count, the start at 0 |
| the best route | `shortest_path`, by hops or by a weight | `{path, cost}`, or null |
| what has to come before what | `topo_order` | each node with a level |
| which nodes hang together | `components` | each node with its group's label |

Four functions share one breadth-first search, `_search`.

```mermaid
flowchart LR
  A[_adj: node to its neighbours] --> S[_search: breadth first, records position, hops and where each node was reached from]
  S --> R[reachable] & H[hops] & P[shortest_path by hops] & C[components]
  W[shortest_path by weight: settle the nearest open node, relax its edges]
  T[topo_order: peel off the nodes nothing points to, level by level]
```

The examples use one made-up graph of build steps. An edge means "must come before".

```text
fetch -> compile -> test -> package
fetch -> lint    -> package
docs  -> package
```

As a table of edges, in the order every example lists them:

| a | b |
|---|---|
| fetch | compile |
| compile | test |
| test | package |
| fetch | lint |
| lint | package |
| docs | package |

Every function, once, on that graph:

| Call | Result |
|---|---|
| `reachable(.a; .b; "compile")` | `["test", "package"]` |
| `hops(.a; .b; "fetch")` | fetch 0, compile 1, lint 1, test 2, package 2 |
| `shortest_path(.a; .b; "fetch"; "package")` | path fetch, lint, package; cost 2 |
| `shortest_path(.a; .b; .min; "fetch"; "package")` with weights 1, 1, 1 on the top route and 5, 5 through lint | path fetch, compile, test, package; cost 3 |
| `topo_order(.a; .b)` | docs 0, fetch 0, compile 1, lint 1, test 2, package 3 |
| `components(.a; .b)` on edges fetch-compile, lint-fetch, x-y | compile, fetch, lint in one group; x, y in another |

### The rules it keeps

- **Edges are directed** from `from` to `to`, except in `components`, which reads them both ways.
- **Ties are broken by a stated rule**, so every engine returns the same answer. Breadth-first searches follow edges in input order, so among routes with the same number of edges `shortest_path` returns the one found first. The weighted search breaks a tie in cost by the node found earliest. `topo_order` sorts each level's nodes, and `components` visits nodes in sorted order and labels each group with its smallest node, so those two do not depend on the order of the input rows.
- **A node is met once**, so a cycle cannot make a search run forever; `reachable` never lists its start, even when a cycle leads back to it.
- **No route is null**, not an error; the start to itself is a path of one node and cost 0.
- **A level is one more than the highest level** among the nodes that point to a node; nodes on one level do not depend on each other.
- **Nodes are compared by their JSON text**, so `1` and `"1"` are two nodes.
- **Refuses** a weight that is not a number or is below 0 (the error names it), a graph with a cycle in `topo_order` (the error names a node on the cycle), and an input that is not a table (page 00).
- **Cost**, measured in the Python jq package with parsing included: `reachable`, `hops` and `topo_order` take 7 to 8 s at 200,000 edges, `components` 11.6 s. The weighted `shortest_path` has no priority queue: each round scans the open nodes, so with the goal as the farthest node it took 3.3 s at 10,000 edges and 51.5 s at 40,000; with the goal among the nearest hundred nodes, 0.1 to 0.4 s at those sizes.

### Beside core jq, SQL and pandas

Core jq can walk a graph with `recurse` over a neighbour lookup: `["fetch" | recurse($adj[.][]?)]`, where `$adj` maps each node to its neighbours. On the build graph it gives `["fetch","compile","test","package","lint","package"]` on jq 1.7.1, gojq and jaq: `package` twice, because `recurse` follows every route and remembers nothing. `unique` removes the repeat but sorts the names, so the distance order is lost, and a graph with a cycle never ends. There is no distance, route or order. The library's search records each node once, with its distance and the node it came from.

SQL needs a recursive query for each of these. On DuckDB, `WITH RECURSIVE r(node, hops) AS (SELECT 'fetch', 0 UNION SELECT e.b, r.hops + 1 FROM r JOIN e ON e.a = r.node) SELECT node, min(hops) FROM r GROUP BY node` gives the same hop counts as `hops` on the build graph; `UNION`, not `UNION ALL`, is what stops it on a cycle. A weighted shortest path or a dependency order in SQL is a much longer query. pandas has no graph operations; graph work in Python usually moves to a graph library or a graph database.

What the family adds: the common graph questions over a plain table of edges, in jq, with answers that do not change between engines.

### Decisions

- **0.6.0 (2026-11-18, spec 30).** `hops`, both forms of `shortest_path` and `topo_order` added, and `reachable` and `components` rewritten. Measured before, they slowed down with the square of the input (40,000 edges: `reachable` 9.1 s, `components` 17.8 s), because an array grew by one inside a `reduce` and was copied each time. The search now writes to objects keyed by node and position. The repaired functions give exactly the answers they gave before.
- **2026-11-18: no priority queue.** The weighted search picks the nearest open node by scanning, which is simple and fast enough for the few thousand nodes jq is the right tool for; the README says so with the numbers above. It is a known limit, not a review finding, and spec 55 left it out.
- **Answers do not depend on the engine.** Where several shortest paths or several orders exist, the function picks by a stated rule (spec 30's invariant).
- All-pairs distances, negative weights, k shortest paths, centrality and community detection were left out (spec 30).

## The functions

In the order of the file:

| Function | Whose | What it is for |
|---|---|---|
| `_adj` | Internal helper, not for callers | A lookup from a node to the list of nodes its edges lead to |
| `_search` | Internal helper, not for callers | Breadth-first search from `$start`: every node that can be reached, the start first, in the order met |
| `reachable`, `hops` | Public functions | `reachable` lists every node that can be reached from `$start` along the edges, nearest first |
| `shortest_path` | Public function | The route from `$start` to `$goal` with the fewest edges, as `{path, cost}`, where `cost` is the number of edges |
| `shortest_path` | Public function | The route with the lowest total weight, where `weight` is a filter giving each edge's weight |
| `topo_order` | Public function | A dependency order: one row per node with a `level`, such that every edge goes from a lower level to a higher one |
| `components` | Public function | Connected groups, with the edges read as undirected: one row per node, `{node, component}`, where `component` is the smallest node of the node's group |

---

## _adj

**Internal helper, not for callers** · `_adj(from; to)`

A lookup from a node to the list of nodes its edges lead to. Every search below reads a node's neighbours from it with one lookup.

### _adj: the example

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | _adj(.a; .b)
```

```json
{
  "\"compile\"": ["test"],
  "\"docs\"": ["package"],
  "\"fetch\"": ["compile", "lint"],
  "\"lint\"": ["package"],
  "\"test\"": ["package"]
}
```

One object. Each key is a node written as JSON text, which is why `fetch` appears as `"\"fetch\""`: an object key has to be a string, and `tojson` turns any node (a number, an array) into one. `fetch` has two neighbours, in the order its edges appear in the input. `package` has no key because no edge starts there.

### _adj: what happens inside, on the example

Step 1, `group_by(.a)`: one array of five groups, one per starting node. The builtin sorts the groups by the node, and inside a group the edges keep their input order.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | group_by(.a)
```

```json
[
  [{"a": "compile", "b": "test"}],
  [{"a": "docs", "b": "package"}],
  [{"a": "fetch", "b": "compile"}, {"a": "fetch", "b": "lint"}],
  [{"a": "lint", "b": "package"}],
  [{"a": "test", "b": "package"}]
]
```

Step 2, `map({key: ..., value: map(to)})`: each group becomes one key and value pair. The key is the group's node as JSON text; the value is the far ends of its edges.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | group_by(.a) | map({key: (.[0] | .a | tojson), value: map(.b)})
```

```json
[
  {"key": "\"compile\"", "value": ["test"]},
  {"key": "\"docs\"", "value": ["package"]},
  {"key": "\"fetch\"", "value": ["compile", "lint"]},
  {"key": "\"lint\"", "value": ["package"]},
  {"key": "\"test\"", "value": ["package"]}
]
```

Step 3, `from_entries`: the pairs become one object, the result at the top.

### _adj: the definition

`_adj/2`, lines 809 to 810:

```jq
# node (as JSON text) -> the nodes its edges lead to, in input order
def _adj(from; to): group_by(from) | map({key: (.[0] | from | tojson), value: map(to)}) | from_entries;
```

Built into jq: `from_entries`, `group_by`, `map`, `tojson`.

- `group_by(from)` gathers each node's edges. Nothing is appended edge by edge.
- `.[0] | from | tojson` takes the node from the group's first edge; every edge of a group starts at the same node.
- `map(to)` runs `to` on each edge of the group.
- `from_entries` builds the object in one step.

---

## _search

**Internal helper, not for callers** · `_search($adj; $start)`

Breadth-first search from `$start`: every node that can be reached, the start first, in the order met. Each row says how many edges away the node is (`hops`) and which node it was reached from (`via`). `$adj` is the lookup that `_adj` makes.

### _search: the example

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | _adj(.a; .b) as $adj | _search($adj; "fetch")
```

```json
[
  {"node": "fetch", "hops": 0, "via": null},
  {"node": "compile", "hops": 1, "via": "fetch"},
  {"node": "lint", "hops": 1, "via": "fetch"},
  {"node": "test", "hops": 2, "via": "compile"},
  {"node": "package", "hops": 2, "via": "lint"}
]
```

`compile` and `lint` are one edge from `fetch`. `test` and `package` are two edges away. `package` was reached from `lint`, not from `test`, because the search met it at distance 2 through `lint` before it looked at `test`'s edges. `docs` is missing: no edge leads to it from `fetch`.

### _search: what happens inside, on the example

The search keeps a state object and changes it once per round:

- `seen`: node (as JSON text) to `[position, node, hops, via]`. Position counts the nodes in the order they were first met.
- `frontier`: the nodes met in the previous round. `next`: the nodes met in this round, stored under their position.
- `level`: the round number, which is the distance of the nodes this round finds.

Each round takes every edge out of the frontier, frontier nodes in order and each node's edges in input order, and records the far end if it is not in `seen`. Then `next`, sorted by position, becomes the frontier. The loop body cannot be run by itself, so this table is a hand trace of the rounds on the example:

| Round | Frontier at the start | Edges looked at | New in `seen` | Frontier at the end |
|---|---|---|---|---|
| start | | | fetch: position 0, hops 0, via null | fetch |
| 1 | fetch | fetch to compile, fetch to lint | compile: position 1, hops 1, via fetch. lint: position 2, hops 1, via fetch | compile, lint |
| 2 | compile, lint | compile to test, lint to package | test: position 3, hops 2, via compile. package: position 4, hops 2, via lint | test, package |
| 3 | test, package | test to package | nothing: package is already seen | empty, so the loop stops |

The frontiers of the trace can be read back from the result by grouping its rows on `hops`:

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | _adj(.a; .b) as $adj | _search($adj; "fetch") | group_by(.hops) | map(map(.node))
```

```json
[
  ["fetch"],
  ["compile", "lint"],
  ["test", "package"]
]
```

After the loop, `[.seen[]] | sort_by(.[0])` puts the five records in position order, and `map({node: .[1], hops: .[2], via: .[3]})` names their parts. That is the result at the top.

### _search: the definition

`_search/2`, lines 812 to 825:

```jq
# breadth-first search from $start: the nodes reached, the start first, in the order met, as
# [{node, hops, via (the node it was reached from; null for the start)}]. New nodes are recorded
# under their position in objects and sorted once at the end: an array growing by one inside the
# loop is copied each time, which made the search slow with the square of the graph.
def _search($adj; $start):
  {seen: {($start | tojson): [0, $start, 0, null]}, n: 1, frontier: [$start], level: 0}
  | until((.frontier | length) == 0;
      .frontier as $f | .level += 1 | .next = {}
      | reduce ($f[] as $u | $adj[$u | tojson][]? | [$u, .]) as $e (.;
          ($e[1] | tojson) as $k
          | if .seen[$k] != null then .
            else .seen[$k] = [.n, $e[1], .level, $e[0]] | .next[.n | tostring] = $e[1] | .n += 1 end)
      | .frontier = (.next | to_entries | sort_by(.key | tonumber) | map(.value)))
  | [.seen[]] | sort_by(.[0]) | map({node: .[1], hops: .[2], via: .[3]});
```

Built into jq: `length`, `map`, `sort_by`, `to_entries`, `tojson`, `tonumber`, `tostring`, `until`.

- The first line is the starting state: the start is seen at position 0 with 0 hops and no `via`.
- `until((.frontier | length) == 0; ...)` repeats the round until a round finds nothing new.
- `$f[] as $u | $adj[$u | tojson][]? | [$u, .]` emits one `[from, to]` pair per edge out of the frontier. The `?` covers a node with no key in `$adj`, such as `package`.
- `if .seen[$k] != null then .` skips a node met before. This is what makes a cycle safe: a node is recorded once.
- `.next[.n | tostring] = $e[1]` stores the new node under its position, and `sort_by(.key | tonumber)` reads them back in that order. `next` and `seen` are objects written by key because appending to an array inside a loop copies the array each time, and the cost then grows with the square of the graph.

---

## reachable, hops

**Public functions** · `reachable(from; to; $start)`, `hops(from; to; $start)`

`reachable` lists every node that can be reached from `$start` along the edges, nearest first. `hops` gives the same nodes with their distance in edges, the start included at 0. In SQL both need a recursive query.

### reachable and the others: the example

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]})
| reachable(.a; .b; "compile"), hops(.a; .b; "fetch")
```

```json
["test","package"]
[{"node":"fetch","hops":0},{"node":"compile","hops":1},{"node":"lint","hops":1},{"node":"test","hops":2},{"node":"package","hops":2}]
```

Two values. From `compile` the build can go on to `test` and then `package`. From `fetch`, the hop counts are the ones `_search` found above.

`reachable` never lists the start, even when a cycle leads back to it. With one more edge from `package` back to `fetch`:

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"], ["package", "fetch"]]
| map({a: .[0], b: .[1]}) | reachable(.a; .b; "fetch")
```

```json
["compile","lint","test","package"]
```

### reachable and the others: the definition

`reachable/3`, lines 827 to 830:

```jq
# reachable: every node that can be reached from $start along directed edges from -> to, at any
# number of hops, nearest first. $start itself is never listed, even when a cycle leads back to it:
# each node appears once and the start counts as already seen. Cycles are safe.
def reachable(from; to; $start): _table("reachable"; "the input") | _adj(from; to) as $adj | _search($adj; $start) | .[1:] | map(.node);
```

Built into jq: `map`. From this library: `_adj`, `_search`, `_table`.

`hops/3`, lines 832 to 835:

```jq
# hops: one row per node that can be reached from $start along directed edges, the start itself
# included at 0: {node, hops}, where hops is the number of edges on the shortest route; nearest
# first, and within one distance in the order the search meets them.
def hops(from; to; $start): _table("hops"; "the input") | _adj(from; to) as $adj | _search($adj; $start) | map({node, hops});
```

Built into jq: `map`. From this library: `_adj`, `_search`, `_table`.

Both run `_adj` and then `_search`, and differ in what they keep of the search result:

- `reachable`: `.[1:]` drops the first row, which is always the start, and `map(.node)` keeps the names.
- `hops`: `map({node, hops})` keeps two of the three fields. `{node, hops}` is short for `{node: .node, hops: .hops}`.

---

## shortest_path

**Public function** · `shortest_path(from; to; $start; $goal)`

The route from `$start` to `$goal` with the fewest edges, as `{path, cost}`, where `cost` is the number of edges.

### shortest_path: the example

Three calls: a goal that can be reached, one that cannot, and the start itself.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]})
| shortest_path(.a; .b; "fetch"; "package"), shortest_path(.a; .b; "fetch"; "docs"), shortest_path(.a; .b; "fetch"; "fetch")
```

```json
{"path":["fetch","lint","package"],"cost":2}
null
{"path":["fetch"],"cost":0}
```

Through `lint` takes two edges; through `compile` and `test` takes three. No route gives null. The start to itself is a path of one node and cost 0.

### shortest_path: what happens inside, on the example

Step 1: the search result, indexed by node. `$ix` is one object from each node (as JSON text) to its search row.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | _adj(.a; .b) as $adj
| reduce _search($adj; "fetch")[] as $r ({}; .[$r.node | tojson] = $r)
```

```json
{
  "\"fetch\"": {"node": "fetch", "hops": 0, "via": null},
  "\"compile\"": {"node": "compile", "hops": 1, "via": "fetch"},
  "\"lint\"": {"node": "lint", "hops": 1, "via": "fetch"},
  "\"test\"": {"node": "test", "hops": 2, "via": "compile"},
  "\"package\"": {"node": "package", "hops": 2, "via": "lint"}
}
```

Step 2: start at the goal and follow `via` back. `package` was reached from `lint`, and `lint` from `fetch`, whose `via` is null, so the walk stops there.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | _adj(.a; .b) as $adj
| (reduce _search($adj; "fetch")[] as $r ({}; .[$r.node | tojson] = $r)) as $ix
| ["package" | recurse($ix[tojson].via | select(. != null))]
```

```json
["package","lint","fetch"]
```

Step 3: `reverse` turns goal to start into start to goal, and the goal's `hops` is the cost. That is the first result at the top.

### shortest_path: the definition

`shortest_path/4`, lines 837 to 846:

```jq
# shortest_path, four arguments: the route from $start to $goal with the fewest edges, as
# {path: [the nodes from start to goal], cost: the number of edges}; null when there is none;
# {path: [$start], cost: 0} when they are the same node. Among routes of equal length, the one a
# breadth-first search following edges in input order finds first.
def shortest_path(from; to; $start; $goal): _table("shortest_path"; "the input") |
  _adj(from; to) as $adj
  | (reduce _search($adj; $start)[] as $r ({}; .[$r.node | tojson] = $r)) as $ix
  | if $ix[$goal | tojson] == null then null
    else {path: ([$goal | recurse($ix[tojson].via | select(. != null))] | reverse), cost: $ix[$goal | tojson].hops}
    end;
```

Built into jq: `recurse`, `reverse`, `select`, `tojson`. From this library: `_adj`, `_search`, `_table`.

- `reduce _search(...)[] as $r ({}; ...)` builds `$ix`, one entry per node the search met.
- `if $ix[$goal | tojson] == null then null`: a goal the search never met has no route.
- `recurse(f)` emits its input, then `f` of it, then `f` of that, until `f` emits nothing. Here `f` looks up the node's `via`, and `select(. != null)` ends the walk at the start.
- Among routes with the same number of edges, the result is the one the breadth-first search finds first, following edges in input order.

---

## shortest_path

**Public function** · `shortest_path(from; to; weight; $start; $goal)`

The route with the lowest total weight, where `weight` is a filter giving each edge's weight. The output is the same `{path, cost}`, with `cost` the total weight. This is Dijkstra's algorithm.

### shortest_path: the example

Each edge carries a duration in minutes:

| a | b | min |
|---|---|---|
| fetch | compile | 1 |
| compile | test | 1 |
| test | package | 1 |
| fetch | lint | 5 |
| lint | package | 5 |
| docs | package | 2 |

```jq
[["fetch", "compile", 1], ["compile", "test", 1], ["test", "package", 1], ["fetch", "lint", 5], ["lint", "package", 5], ["docs", "package", 2]]
| map({a: .[0], b: .[1], min: .[2]})
| shortest_path(.a; .b; .min; "fetch"; "package")
```

```json
{"path":["fetch","compile","test","package"],"cost":3}
```

The route through `compile` and `test` has three edges and costs 1 + 1 + 1 = 3. The route through `lint` has two edges and costs 5 + 5 = 10. The four-argument form picked the second; this one picks the first.

### shortest_path: reading the call

| Argument | In the example | Runs on | Meaning |
|---|---|---|---|
| `from` | `.a` | one edge row | the node the edge starts at |
| `to` | `.b` | one edge row | the node the edge ends at |
| `weight` | `.min` | one edge row | the edge's weight, a number at or above 0 |
| `$start` | `"fetch"` | nothing: a value | where the route begins |
| `$goal` | `"package"` | nothing: a value | where it ends |

### shortest_path: what happens inside, on the example

Step 1: the weights are checked. A weight that is not a number, or is below 0, stops the call with an error that names it.

```jq
[["fetch", "compile", 1], ["compile", "test", 1]] | map({a: .[0], b: .[1], min: -1})
| try shortest_path(.a; .b; .min; "fetch"; "test") catch .
```

```json
"shortest_path: an edge has weight -1; weights must be numbers >= 0"
```

Step 2: the neighbour lookup. It is built like `_adj`, with each neighbour as a `[node, weight]` pair.

```jq
[["fetch", "compile", 1], ["compile", "test", 1], ["test", "package", 1], ["fetch", "lint", 5], ["lint", "package", 5], ["docs", "package", 2]]
| map({a: .[0], b: .[1], min: .[2]})
| group_by(.a) | map({key: (.[0] | .a | tojson), value: map([(.b), (.min)])}) | from_entries
```

```json
{
  "\"compile\"": [["test", 1]],
  "\"docs\"": [["package", 2]],
  "\"fetch\"": [["compile", 1], ["lint", 5]],
  "\"lint\"": [["package", 5]],
  "\"test\"": [["package", 1]]
}
```

Step 3: the rounds. The state holds `d`, the best known cost and `via` for each node met; `open`, the nodes with a known cost that are not final yet; and `done`, the nodes whose cost is final. Each round picks the open node with the lowest cost (`$u`), makes it final, and tries each of its edges. The loop body cannot be run by itself, so this is a hand trace:

| Round | Open at the start | `$u`, the lowest | Edges tried | Open at the end |
|---|---|---|---|---|
| 1 | fetch 0 | fetch | to compile: 0 + 1 = 1, new. To lint: 0 + 5 = 5, new | compile 1, lint 5 |
| 2 | compile 1, lint 5 | compile | to test: 1 + 1 = 2, new | lint 5, test 2 |
| 3 | lint 5, test 2 | test | to package: 2 + 1 = 3, new | lint 5, package 3 |
| 4 | lint 5, package 3 | package | none: it is the goal, so the loop stops | |

`lint` is never made final: the goal is reached at cost 3 before any node at cost 5 is picked.

Step 4: the path is read from `d` as in the four-argument form, following each node's `via` back from the goal (`package`, `test`, `compile`, `fetch`) and reversing. The goal's cost in `d` is the result's `cost`.

### shortest_path: the definition

`shortest_path/5`, lines 848 to 875:

```jq
# shortest_path, five arguments: the route with the lowest total weight (weights are numbers >= 0;
# anything else is an error), same output with cost the total. Among routes of equal cost, the one
# found first. It settles the nearest open node by scanning them all, with no priority queue: fine
# for a few thousand nodes, slow beyond.
def shortest_path(from; to; weight; $start; $goal): _table("shortest_path"; "the input") |
  (first(.[] | (weight) | select(type != "number" or . < 0) | [.]) // null) as $bad
  | if $bad != null then error("shortest_path: an edge has weight \($bad[0] | tojson); weights must be numbers >= 0")
    else
    (group_by(from) | map({key: (.[0] | from | tojson), value: map([(to), (weight)])}) | from_entries) as $adj
    # d and open: node -> [cost, order found, node, via]
    | {d: {($start | tojson): [0, 0, $start, null]}, open: {($start | tojson): [0, 0, $start, null]}, done: {}, n: 1, stop: false}
    | until(.stop;
        (.open | [.[]] | if length == 0 then null else min_by([.[0], .[1]]) end) as $u
        | if $u == null or $u[2] == $goal then .stop = true
          else ($u[2] | tojson) as $uk
            | .open |= del(.[$uk]) | .done[$uk] = true
            | reduce $adj[$uk][]? as $e (.;
                ($e[0] | tojson) as $vk | ($u[0] + $e[1]) as $nd
                | if .done[$vk] then .
                  elif .d[$vk] == null then .d[$vk] = [$nd, .n, $e[0], $u[2]] | .open[$vk] = .d[$vk] | .n += 1
                  elif $nd < .d[$vk][0] then .d[$vk] = [$nd, .d[$vk][1], $e[0], $u[2]] | .open[$vk] = .d[$vk]
                  else . end)
          end)
    | .d as $d
    | if $d[$goal | tojson] == null then null
      else {path: ([$goal | recurse($d[tojson][3] | select(. != null))] | reverse), cost: $d[$goal | tojson][0]}
      end
    end;
```

Built into jq: `del`, `error`, `first`, `from_entries`, `group_by`, `length`, `map`, `min_by`, `recurse`, `reverse`, `select`, `tojson`, `type`, `until`. From this library: `_table`.

- `first(.[] | (weight) | select(type != "number" or . < 0) | [.]) // null` finds the first bad weight. It is wrapped in an array so that a weight of `null` or `false` is still found.
- Each entry of `d` and `open` is `[cost, order found, node, via]`.
- `min_by([.[0], .[1]])` picks the lowest cost, and on a tie the node found earliest. So among routes of equal cost the result is the one found first.
- `if $u == null or $u[2] == $goal then .stop = true`: stop when nothing is open (the goal cannot be reached) or when the goal is the lowest open node. With weights at or above 0, no later route can be cheaper than the lowest open cost, so that cost is final.
- Inside the `reduce`, `$nd` is the cost of reaching the neighbour through `$u`. A neighbour already final is left alone. One not met before gets `$nd`. One met at a higher cost gets `$nd` and `$u` as its new `via`, and keeps its order found.
- The lowest open node is found by looking at every open node each round, with no priority queue. The work grows with the nodes made final times the nodes open, which suits a few thousand nodes.

---

## topo_order

**Public function** · `topo_order(from; to)`

A dependency order: one row per node with a `level`, such that every edge goes from a lower level to a higher one. Nodes on the same level do not depend on each other, so a build could run them at the same time.

### topo_order: the example

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]}) | topo_order(.a; .b)
```

```json
[
  {"node": "docs", "level": 0},
  {"node": "fetch", "level": 0},
  {"node": "compile", "level": 1},
  {"node": "lint", "level": 1},
  {"node": "test", "level": 2},
  {"node": "package", "level": 3}
]
```

Nothing points to `docs` or `fetch`, so they are at level 0. `package` is at level 3: one more than `test` (2), the highest among the three nodes that point to it, `test`, `lint` (1) and `docs` (0). Rows are sorted by level, then by node.

A graph with a cycle has no such order. The error names a node on the cycle:

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"], ["package", "compile"]]
| map({a: .[0], b: .[1]}) | try topo_order(.a; .b) catch .
```

```json
"topo_order: cycle through \"compile\""
```

### topo_order: what happens inside, on the example

Step 1: `$nodes`, every node named at either end of an edge, sorted, and `$deg0`, for each node the number of edges that point to it. The run prints the two values.

```jq
[["fetch", "compile"], ["compile", "test"], ["test", "package"], ["fetch", "lint"], ["lint", "package"], ["docs", "package"]]
| map({a: .[0], b: .[1]})
| ([.[] | (.a), (.b)] | unique) as $nodes
| $nodes, (reduce .[] as $e (reduce $nodes[] as $n ({}; .[$n | tojson] = 0); .[$e | .b | tojson] += 1))
```

```json
["compile","docs","fetch","lint","package","test"]
{"\"compile\"":1,"\"docs\"":0,"\"fetch\"":0,"\"lint\"":1,"\"package\"":3,"\"test\"":1}
```

Step 2: the rounds. The frontier is the nodes whose count is 0. They get the current level. Each edge out of them lowers its target's count by one, and a target that reaches 0 joins the next frontier. This is a hand trace:

| Round | Level | Frontier | Counts lowered | Next frontier |
|---|---|---|---|---|
| 1 | 0 | docs, fetch | package 3 to 2 (from docs), compile 1 to 0, lint 1 to 0 | compile, lint |
| 2 | 1 | compile, lint | test 1 to 0, package 2 to 1 | test |
| 3 | 2 | test | package 1 to 0 | package |
| 4 | 3 | package | none | empty, so the loop stops |

A node joins the frontier in the round after the last node pointing to it was handled. That is why its level is one more than the highest level among them.

Step 3: all six nodes were given a level, so there is no cycle, and the rows are sorted by level and node. In the cycle example, `compile`, `test` and `package` never reach a count of 0, the frontier runs empty with three nodes left, and the error branch runs.

### topo_order: the definition

`topo_order/2`, lines 877 to 900:

```jq
# topo_order: a dependency order of the nodes of a directed graph. One row per node: {node, level},
# sorted by level then node: level 0 for a node nothing points to, otherwise one more than the
# highest level among the nodes that point to it, so every edge goes from a lower level to a higher
# one and the nodes of one level do not depend on each other. A cycle is an error naming a node on it.
def topo_order(from; to): _table("topo_order"; "the input") |
  ([.[] | (from), (to)] | unique) as $nodes
  | _adj(from; to) as $adj
  | (reduce .[] as $e (reduce $nodes[] as $n ({}; .[$n | tojson] = 0); .[$e | to | tojson] += 1)) as $deg0
  | . as $edges
  | {deg: $deg0, level: 0, frontier: [$nodes[] | select($deg0[tojson] == 0)], out: {}, k: 0, left: ($nodes | length)}
  | until((.frontier | length) == 0;
      .frontier as $f | .level as $lv
      | .out[.k | tostring] = ($f | map({node: ., level: $lv})) | .k += 1 | .left -= ($f | length) | .next = {}
      | reduce ($f[] | $adj[tojson][]?) as $v (.;
          ($v | tojson) as $vk | .deg[$vk] -= 1 | if .deg[$vk] == 0 then .next[$vk] = $v else . end)
      | .frontier = ([.next[]] | sort) | .level += 1)
  | if .left > 0
    then .deg as $deg
      # every node left has a node left pointing to it: walk back until one repeats; it is on a cycle
      | ($edges | map(select($deg[to | tojson] > 0 and $deg[from | tojson] > 0)) | _adj(to; from)) as $pred
      | ({cur: ([$nodes[] | select($deg[tojson] > 0)][0]), on: {}}
         | until(.on[.cur | tojson]; .on[.cur | tojson] = true | .cur = ($pred[.cur | tojson] | sort | .[0])) | .cur) as $c
      | error("topo_order: cycle through \($c | tojson)")
    else [.out[][]] | sort_by([.level, .node]) end;
```

Built into jq: `error`, `length`, `map`, `select`, `sort`, `sort_by`, `tojson`, `tostring`, `unique`, `until`. From this library: `_adj`, `_table`.

- `[.[] | (from), (to)] | unique` is `$nodes`. `$deg0` starts every node at 0 and adds one per edge to the edge's target.
- `left` counts the nodes with no level yet. `out` collects each round's rows under the round number, for the same reason `_search` writes to objects.
- `.frontier = ([.next[]] | sort)`: the next frontier in sorted order, so the result does not depend on the order of the input edges.
- `if .left > 0`: nodes are left when the frontier runs empty. Each of them still has a count above 0, so each has another left node pointing to it.
- `$pred` is the reversed graph among the left nodes. The walk starts at the first left node and steps to its smallest predecessor until it lands on a node it has visited. That node is on a cycle. Taking the smallest predecessor makes the node named the same on every run.

---

## components

**Public function** · `components(a; b)`

Connected groups, with the edges read as undirected: one row per node, `{node, component}`, where `component` is the smallest node of the node's group.

### components: the example

Three edges. `lint` points to `fetch`, against the direction of the other `fetch` edge; `x` and `y` touch nothing else.

```jq
[["fetch", "compile"], ["lint", "fetch"], ["x", "y"]] | map({a: .[0], b: .[1]}) | components(.a; .b)
```

```json
[
  {"node": "compile", "component": "compile"},
  {"node": "fetch", "component": "compile"},
  {"node": "lint", "component": "compile"},
  {"node": "x", "component": "x"},
  {"node": "y", "component": "x"}
]
```

Two groups. `compile`, `fetch` and `lint` are joined through `fetch`, and the group is named `compile`, its smallest node in jq's sort order. `x` and `y` form the group `x`.

### components: what happens inside, on the example

Step 1: the neighbour lookup holds every edge in both directions, so the search can walk an edge either way.

```jq
[["fetch", "compile"], ["lint", "fetch"], ["x", "y"]] | map({a: .[0], b: .[1]})
| [.[] | [(.a), (.b)], [(.b), (.a)]] | group_by(.[0]) | map({key: (.[0][0] | tojson), value: map(.[1])}) | from_entries
```

```json
{
  "\"compile\"": ["fetch"],
  "\"fetch\"": ["compile", "lint"],
  "\"lint\"": ["fetch"],
  "\"x\"": ["y"],
  "\"y\"": ["x"]
}
```

Step 2: the nodes are taken in sorted order: `compile`, `fetch`, `lint`, `x`, `y`. A node not yet in a group starts a search, and everything the search meets is its group. `compile` is first; then `fetch` and `lint` are already seen and skipped; `x` starts the second search; `y` is skipped. The run prints the two searches.

```jq
[["fetch", "compile"], ["lint", "fetch"], ["x", "y"]] | map({a: .[0], b: .[1]})
| ([.[] | [(.a), (.b)], [(.b), (.a)]] | group_by(.[0]) | map({key: (.[0][0] | tojson), value: map(.[1])}) | from_entries) as $adj
| (_search($adj; "compile") | map(.node)), (_search($adj; "x") | map(.node))
```

```json
["compile","fetch","lint"]
["x","y"]
```

Step 3: each member is labelled with the node that started its search, and the rows are sorted by node. That is the result at the top.

### components: the definition

`components/2`, lines 902 to 913:

```jq
# components: connected groups, edges read as undirected. One row per node: {node, component},
# where component is the smallest node of its group in jq's sort order. Rows sorted by node.
def components(a; b): _table("components"; "the input") |
  ([.[] | [(a), (b)], [(b), (a)]] | group_by(.[0]) | map({key: (.[0][0] | tojson), value: map(.[1])}) | from_entries) as $adj
  | ([.[] | (a), (b)] | unique) as $nodes
  | reduce $nodes[] as $n ({seen: {}, parts: {}, k: 0};
      if .seen[$n | tojson] then .
      else (_search($adj; $n) | map(.node)) as $c
        | reduce $c[] as $m (.; .seen[$m | tojson] = true)
        | .parts[.k | tostring] = ($c | map({node: ., component: $n})) | .k += 1
      end)
  | [.parts[][]] | sort_by(.node);
```

Built into jq: `from_entries`, `group_by`, `map`, `sort_by`, `tojson`, `tostring`, `unique`. From this library: `_search`, `_table`.

- `[.[] | [(a), (b)], [(b), (a)]]` emits each edge twice, once per direction, before grouping.
- `reduce $nodes[] as $n (...)` visits the nodes in sorted order. `if .seen[$n | tojson] then .` skips a node that an earlier search met.
- Because nodes are visited in sorted order, the node that starts a group's search is the group's smallest, so the label is the smallest node.
- `.parts[.k | tostring] = ...` stores each group under a counter, and `[.parts[][]] | sort_by(.node)` flattens the groups into rows.
