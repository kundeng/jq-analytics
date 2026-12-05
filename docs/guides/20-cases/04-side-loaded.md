---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - src/jq_analytics/analytics.jq@6ecb9d1
  - docs/design/05-shapes.md@6ecb9d1
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@6ecb9d1
checked_by: tools/check_primer.py --library
---

# Case 4: side-loaded records to revenue per customer segment

A JSON:API reply does not repeat a related record in every row that mentions it. A row points to the record by its type and id, and the reply gives each such record once, in a list beside the rows called `included`. This page takes one reply of orders, with customers and products side-loaded, to revenue per customer segment. The data is made up. Every output below is written by a run of the program above it on three jq engines (`tools/check_primer.py`); nothing is typed in.

## The question

**What is the revenue per customer segment, and each segment's share of the total; and which orders could not be given a segment?**

The segment is a field of the customer and the price is a field of the product. An order holds neither, only pointers to both. Revenue here is the sum of the prices of an order's products.

## The reply, as returned

```jq
# input: tests/fixtures/cases/side_loaded.json
.
```

```json
{
  "data": [
    {
      "type": "orders",
      "id": "1",
      "attributes": {"placed_at": "2026-05-04"},
      "relationships": {"customer": {"data": {"type": "customers", "id": "3"}}, "products": {"data": [{"type": "products", "id": "7"}, {"type": "products", "id": "8"}]}}
    },
    {"type": "orders", "id": "2", "attributes": {"placed_at": "2026-05-05"}, "relationships": {"customer": {"data": {"type": "customers", "id": "7"}}, "products": {"data": [{"type": "products", "id": "12"}]}}},
    {"type": "orders", "id": "3", "attributes": {"placed_at": "2026-05-11"}, "relationships": {"customer": {"data": {"type": "customers", "id": "7"}}, "products": {"data": [{"type": "products", "id": "12"}]}}},
    {"type": "orders", "id": "4", "attributes": {"placed_at": "2026-05-12"}, "relationships": {"customer": {"data": {"type": "customers", "id": "9"}}, "products": {"data": [{"type": "products", "id": "15"}]}}},
    {"type": "orders", "id": "5", "attributes": {"placed_at": "2026-05-18"}, "relationships": {"customer": {"data": {"type": "customers", "id": "3"}}, "products": {"data": [{"type": "products", "id": "15"}]}}}
  ],
  "included": [
    {"type": "customers", "id": "3", "attributes": {"name": "Harbor Cafe", "segment": "small business"}},
    {"type": "customers", "id": "7", "attributes": {"name": "Lakeside Clinic", "segment": "enterprise"}},
    {"type": "products", "id": "7", "attributes": {"name": "Label printer", "price": 150}},
    {"type": "products", "id": "8", "attributes": {"name": "Paper, case", "price": 50}},
    {"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}},
    {"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}
  ],
  "meta": {"total": 5}
}
```

- `data` holds the five orders. An order's own fields are under `attributes`; its pointers are under `relationships`.
- A pointer is an object of exactly `type` and `id`. `customer` is one pointer; `products` is a list of them.
- `included` holds two customers and four products, each once, with their fields under `attributes`.
- Customer `7` and product `7` have the same id. They are different records; the type tells them apart.
- Order 4 points to customer `9`, and `included` has no customer `9`. A reply may leave records out (the caller can ask for only some), so this is normal and not an error.

## Look before unwrapping

```jq
# input: tests/fixtures/cases/side_loaded.json
type_outline
```

```json
{
  "data": [
    {"attributes": {"placed_at": "string"}, "id": "string", "relationships": {"customer": {"data": {"id": "string", "type": "string"}}, "products": {"data": [{"id": "string", "type": "string"}]}}, "type": "string"}
  ],
  "included": [
    {"attributes": {"name": "string", "price?": "number", "segment?": "string"}, "id": "string", "type": "string"}
  ],
  "meta": {"total": "number"}
}
```

The outline shows where the pointers are and that `included` mixes records with different attributes (`price?` on some, `segment?` on others). It cannot show that two of them share an id or that a pointer leads nowhere; resolving finds both.

## The answer this page builds toward

<!-- output: whole -->
```json
{
  "by_segment": [
    {"segment": null, "level": "segment", "orders": 1, "revenue": 100, "share": 0.1},
    {"segment": "enterprise", "level": "segment", "orders": 2, "revenue": 600, "share": 0.6},
    {"segment": "small business", "level": "segment", "orders": 2, "revenue": 300, "share": 0.3},
    {"level": "all", "orders": 5, "revenue": 1000, "share": 1}
  ],
  "unresolved": [
    {"order": "4", "unresolved": [{"type": "customers", "id": "9"}]}
  ]
}
```

`by_segment` has one row per segment and a last row for all orders. The row whose segment is `null` is the revenue of orders whose customer is not known; `unresolved` says which orders those are and which pointer had no record.

## A hand check

| Order | Customer | Segment | Products | Revenue |
|---|---|---|---|---|
| 1 | 3, Harbor Cafe | small business | Label printer 150, Paper 50 | 200 |
| 2 | 7, Lakeside Clinic | enterprise | Scanner 300 | 300 |
| 3 | 7, Lakeside Clinic | enterprise | Scanner 300 | 300 |
| 4 | 9, not included | unknown | Toner 100 | 100 |
| 5 | 3, Harbor Cafe | small business | Toner 100 | 100 |

Enterprise: 300 + 300 = 600. Small business: 200 + 100 = 300. Unknown: 100. Total 1,000, so the shares are 0.6, 0.3 and 0.1.

## The program, stage by stage

```mermaid
flowchart LR
  A["data: 5 orders<br/>included: 6 records"] --> B["2. resolve the pointers<br/>resolve_refs"]
  B --> C["3. flatten, rename, keep<br/>flatten_fields, rename_fields"]
  C --> D["4. one row per order and product<br/>unnest"]
  D --> E["5. revenue and share per segment<br/>rollup, measure, share_of"]
  B --> U["orders with a pointer<br/>that has no record"]
  E --> F["the answer"]
  U --> F
```

### Stage 2: put each record where its pointer is

```jq
# input: tests/fixtures/cases/side_loaded.json
# name: resolved
.included as $included
| .data
| resolve_refs($included; "unresolved")
```

```json
[
  {
    "type": "orders",
    "id": "1",
    "attributes": {"placed_at": "2026-05-04"},
    "relationships": {
      "customer": {"data": {"type": "customers", "id": "3", "attributes": {"name": "Harbor Cafe", "segment": "small business"}}},
      "products": {"data": [{"type": "products", "id": "7", "attributes": {"name": "Label printer", "price": 150}}, {"type": "products", "id": "8", "attributes": {"name": "Paper, case", "price": 50}}]}
    },
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "2",
    "attributes": {"placed_at": "2026-05-05"},
    "relationships": {"customer": {"data": {"type": "customers", "id": "7", "attributes": {"name": "Lakeside Clinic", "segment": "enterprise"}}}, "products": {"data": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}]}},
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "3",
    "attributes": {"placed_at": "2026-05-11"},
    "relationships": {"customer": {"data": {"type": "customers", "id": "7", "attributes": {"name": "Lakeside Clinic", "segment": "enterprise"}}}, "products": {"data": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}]}},
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "4",
    "attributes": {"placed_at": "2026-05-12"},
    "relationships": {"customer": {"data": {"type": "customers", "id": "9"}}, "products": {"data": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}]}},
    "unresolved": [{"type": "customers", "id": "9"}]
  },
  {
    "type": "orders",
    "id": "5",
    "attributes": {"placed_at": "2026-05-18"},
    "relationships": {"customer": {"data": {"type": "customers", "id": "3", "attributes": {"name": "Harbor Cafe", "segment": "small business"}}}, "products": {"data": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}]}},
    "unresolved": []
  }
]
```

- `.included as $included | .data`: the rows are the orders; the side-loaded records are kept under a name.
- `resolve_refs(records; field)`: every `{type, id}` pointer in a row, at any depth, is replaced by the record in `records` with that type and that id. Order 2's customer is now Lakeside Clinic and its product is the Scanner, although its pointers held nothing but `customers`, `7` and `products`, `12`.
- Type and id together are the key, so customer `7` and product `7` each went to the right place.
- A pointer with no record stays as it was, and is listed in the row's new field, here named `unresolved`. Order 4 lists its customer pointer; every other row has an empty list.

The orders with a pointer that led nowhere, read off that field:

```jq
# after: resolved
map(select(.unresolved != []) | {order: .id, unresolved})
```

```json
[
  {"order": "4", "unresolved": [{"type": "customers", "id": "9"}]}
]
```

### Stage 3: flatten the nesting, and keep three columns

The rows are now complete and four levels deep. `flatten_fields` turns the nested objects into columns named by their path:

```jq
# after: resolved
# name: flat
flatten_fields(".")
```

```json
[
  {
    "type": "orders",
    "id": "1",
    "attributes.placed_at": "2026-05-04",
    "relationships.customer.data.type": "customers",
    "relationships.customer.data.id": "3",
    "relationships.customer.data.attributes.name": "Harbor Cafe",
    "relationships.customer.data.attributes.segment": "small business",
    "relationships.products.data": [{"type": "products", "id": "7", "attributes": {"name": "Label printer", "price": 150}}, {"type": "products", "id": "8", "attributes": {"name": "Paper, case", "price": 50}}],
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "2",
    "attributes.placed_at": "2026-05-05",
    "relationships.customer.data.type": "customers",
    "relationships.customer.data.id": "7",
    "relationships.customer.data.attributes.name": "Lakeside Clinic",
    "relationships.customer.data.attributes.segment": "enterprise",
    "relationships.products.data": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}],
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "3",
    "attributes.placed_at": "2026-05-11",
    "relationships.customer.data.type": "customers",
    "relationships.customer.data.id": "7",
    "relationships.customer.data.attributes.name": "Lakeside Clinic",
    "relationships.customer.data.attributes.segment": "enterprise",
    "relationships.products.data": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}],
    "unresolved": []
  },
  {
    "type": "orders",
    "id": "4",
    "attributes.placed_at": "2026-05-12",
    "relationships.customer.data.type": "customers",
    "relationships.customer.data.id": "9",
    "relationships.products.data": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}],
    "unresolved": [{"type": "customers", "id": "9"}]
  },
  {
    "type": "orders",
    "id": "5",
    "attributes.placed_at": "2026-05-18",
    "relationships.customer.data.type": "customers",
    "relationships.customer.data.id": "3",
    "relationships.customer.data.attributes.name": "Harbor Cafe",
    "relationships.customer.data.attributes.segment": "small business",
    "relationships.products.data": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}],
    "unresolved": []
  }
]
```

Arrays are left as values: `relationships.products.data` is still a list, for the next stage. Order 4 has no `...attributes.segment` column, because its customer was never filled in.

The paths are long because JSON:API nests deeply. Give the three that matter short names and drop the rest:

```jq
# after: flat
# name: orders
rename_fields({id: "order",
               "relationships.customer.data.attributes.segment": "segment",
               "relationships.products.data": "products"})
| map({order, segment, products})
```

```json
[
  {"order": "1", "segment": "small business", "products": [{"type": "products", "id": "7", "attributes": {"name": "Label printer", "price": 150}}, {"type": "products", "id": "8", "attributes": {"name": "Paper, case", "price": 50}}]},
  {"order": "2", "segment": "enterprise", "products": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}]},
  {"order": "3", "segment": "enterprise", "products": [{"type": "products", "id": "12", "attributes": {"name": "Scanner", "price": 300}}]},
  {"order": "4", "segment": null, "products": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}]},
  {"order": "5", "segment": "small business", "products": [{"type": "products", "id": "15", "attributes": {"name": "Toner", "price": 100}}]}
]
```

- `rename_fields({old: new})`: each named field gets its new name; a row without the field is left as it is.
- `map({order, segment, products})`: plain jq. A field a row lacks comes out as `null`, which is how order 4 gets `segment: null`.

### Stage 4: one row per order and product

```jq
# after: orders
# name: lines
unnest(.products; "product")
| map({order, segment, product: .product.attributes.name, price: .product.attributes.price})
```

```json
[
  {"order": "1", "segment": "small business", "product": "Label printer", "price": 150},
  {"order": "1", "segment": "small business", "product": "Paper, case", "price": 50},
  {"order": "2", "segment": "enterprise", "product": "Scanner", "price": 300},
  {"order": "3", "segment": "enterprise", "product": "Scanner", "price": 300},
  {"order": "4", "segment": null, "product": "Toner", "price": 100},
  {"order": "5", "segment": "small business", "product": "Toner", "price": 100}
]
```

`unnest(.products; "product")` gives one row per element of the list, the element in the field `product`; the `map` keeps its name and price. Six rows: order 1 has two products and is on two of them. From here on a row is an order line, so "orders" has to be counted as distinct order ids, not as rows.

### Stage 5: revenue per segment, with its share

```jq
# after: lines
rollup(["segment"];
  {orders: measure(map(.order) | unique | length),
   revenue: measure(map(.price) | add),
   share: share_of(map(.price) | add; without_filter("segment"))})
```

```json
[
  {"segment": null, "level": "segment", "orders": 1, "revenue": 100, "share": 0.1},
  {"segment": "enterprise", "level": "segment", "orders": 2, "revenue": 600, "share": 0.6},
  {"segment": "small business", "level": "segment", "orders": 2, "revenue": 300, "share": 0.3},
  {"level": "all", "orders": 5, "revenue": 1000, "share": 1}
]
```

- `rollup(dimensions; cell)`: one row per value of `segment`, then one row for everything, marked by `level`. The second argument says what to compute in each of those cells.
- `measure(f)`: `f` run on the cell's own rows. `revenue` is the sum of their prices; `orders` is the number of distinct order ids among them.
- `share_of(f; change)`: `f` on the cell's rows, divided by `f` on the rows of a changed cell. `without_filter("segment")` removes the cell's restriction to one segment, so the divisor is the total, 1,000. In the last row the cell is already everything, and the share is 1.

## What plain jq does with this reply

An index of the included records by id, and a lookup per pointer:

```jq
# input: tests/fixtures/cases/side_loaded.json
(.included | map({key: .id, value: .}) | from_entries) as $by_id
| [.data[]
   | {segment: $by_id[.relationships.customer.data.id].attributes.segment,
      price: $by_id[.relationships.products.data[].id].attributes.price}]
| group_by(.segment)
| map({segment: .[0].segment, revenue: (map(.price) | add)})
```

```json
[
  {"segment": null, "revenue": 700},
  {"segment": "small business", "revenue": 300}
]
```

The total is right, 1,000, and the split is wrong: the enterprise segment has disappeared, and 700 sits under `null`.

- `included` lists customer `7` and then product `7`. An index by id alone keeps one record per id, the later one, so `$by_id["7"]` is the Label printer. Orders 2 and 3 look up their customer, get a printer, and a printer has no segment.
- Order 4's customer is missing, which also gives `null`. The row cannot say that 600 of its 700 is a lookup gone wrong and 100 is a customer the reply left out.
- Had `included` listed the products first, the customers would have won instead, and the price of the Label printer would have been `null`: the same program, a different wrong answer.

## The whole program

```jq
# input: tests/fixtures/cases/side_loaded.json
# name: whole
.included as $included
| .data
| resolve_refs($included; "unresolved") as $orders
| {by_segment: ($orders
     | flatten_fields(".")
     | rename_fields({id: "order",
                      "relationships.customer.data.attributes.segment": "segment",
                      "relationships.products.data": "products"})
     | map({order, segment, products})
     | unnest(.products; "product")
     | map({order, segment, product: .product.attributes.name, price: .product.attributes.price})
     | rollup(["segment"];
         {orders: measure(map(.order) | unique | length),
          revenue: measure(map(.price) | add),
          share: share_of(map(.price) | add; without_filter("segment"))})),
   unresolved: ($orders | map(select(.unresolved != []) | {order: .id, unresolved}))}
```

```json
{
  "by_segment": [
    {"segment": null, "level": "segment", "orders": 1, "revenue": 100, "share": 0.1},
    {"segment": "enterprise", "level": "segment", "orders": 2, "revenue": 600, "share": 0.6},
    {"segment": "small business", "level": "segment", "orders": 2, "revenue": 300, "share": 0.3},
    {"level": "all", "orders": 5, "revenue": 1000, "share": 1}
  ],
  "unresolved": [
    {"order": "4", "unresolved": [{"type": "customers", "id": "9"}]}
  ]
}
```

The same answer is computed in SQL by `tests/sql/case_side_loaded.sql`, and the test run compares the two on five engines (case `case_side_loaded` in `tests/cases.json`).

## What this page does not cover

- **Pointers inside the included records.** `resolve_refs` does not search a record it has just put in place. When an order points to a line item and the line item points to a product, resolve the line items against the products first, then the orders against the result.
- **An order with no products.** `unnest` drops a row whose list is empty, and its order would leave the count; `unnest_outer` keeps it once with a null product. Case 2 shows the difference.
- **Quantities.** A relationship says which products, not how many. An API that sells more than one of a thing has a line-item record with a quantity, and revenue is then price times quantity per line.

## The functions used

| Function | What it did here | How it is written | Tutorial chapter |
|---|---|---|---|
| `type_outline` | showed where the pointers are and that `included` mixes record types | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_outline-type_outline) | 2 |
| `resolve_refs` | replaced each pointer by its record, keyed on type and id; listed the pointer with no record | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_is_ref-resolve_refs) | 2 |
| `flatten_fields` | nested objects to columns named by path | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_flat-flatten_fields) | 2 |
| `rename_fields` | short names for the long paths | [reshape](../90-reference/05-families/40-reshape.md#rename_fields) | 7 |
| `unnest` | one row per order and product | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_unnest_arr-unnest-unnest_outer) | 2 |
| `rollup` | a row per segment and a row for all | [measures in a context](../90-reference/05-families/60-measures-in-a-context.md#rollup) | 11 |
| `measure`, `share_of`, `without_filter` | revenue and distinct orders per cell, and the cell's share of the total | [measures in a context](../90-reference/05-families/60-measures-in-a-context.md#measure-measure_with-share_of), [the context changes](../90-reference/05-families/60-measures-in-a-context.md#without_filter-only_filters-with_filter) | 11 |

The chapters are those of the [tutorial outline](../../steering/tutorial-outline.md). The other cases are listed in the [index](index.md).
