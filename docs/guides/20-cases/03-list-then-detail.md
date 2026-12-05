---
audience: readers with an API reply in hand and a question to answer from it
status: review
written_from:
  - src/jq_analytics/analytics.jq@f041e54
  - docs/design/05-shapes.md@f041e54
  - docs/specs/124-tutorial-cases-from-api-replies/spec.md@f041e54
checked_by: tools/check_primer.py --library
---

# Case 3: a list call, a call per item, and a second system, to a count per device model

Many questions need more than one call. A list call returns ids and little else; a detail call per id returns the record; and the thing the question groups by lives in another system with its own API. This page takes the replies of all three to an answer. The data is made up. Every output below is written by a run of the program above it on three jq engines (`tools/check_primer.py`); nothing is typed in.

## The question

**How many tickets are there per device model; and which tickets could not be given a model, and why?**

The model is not on the ticket. A ticket's detail record holds a device serial number, and the inventory system knows which model a serial number is. So the answer is a join across two systems, and each step that can fail to match is a reason a ticket ends up without a model.

## The replies, as kept

The caller made ten calls (one list call, seven detail calls, two inventory pages) and kept the replies in one document, one field per kind of call:

```jq
# input: tests/fixtures/cases/list_then_detail.json
.
```

```json
{
  "ticket_list": {
    "total": 7,
    "tickets": [
      {"id": 501, "subject": "Screen flickers"},
      {"id": 502, "subject": "Battery drains"},
      {"id": 503, "subject": "Dock not detected"},
      {"id": 504, "subject": "Password reset"},
      {"id": 505, "subject": "Keyboard key stuck"},
      {"id": 506, "subject": "Screen flickers again"},
      {"id": 507, "subject": "Fan noise"}
    ]
  },
  "ticket_details": [
    {"request": {"method": "GET", "path": "/tickets/501"}, "response": {"ticket": {"id": 501, "status": "open", "device_serial": "SN-1001"}}},
    {"request": {"method": "GET", "path": "/tickets/502"}, "response": {"ticket": {"id": 502, "status": "closed", "device_serial": "SN-1002"}}},
    {"request": {"method": "GET", "path": "/tickets/503"}, "response": {"ticket": {"id": 503, "status": "open", "device_serial": "SN-1003"}}},
    {"request": {"method": "GET", "path": "/tickets/504"}, "response": {"ticket": {"id": 504, "status": "closed", "device_serial": null}}},
    {"request": {"method": "GET", "path": "/tickets/505"}, "response": {"error": {"code": 404, "message": "Ticket 505 not found"}}},
    {"request": {"method": "GET", "path": "/tickets/506"}, "response": {"ticket": {"id": 506, "status": "open", "device_serial": "SN-1001"}}},
    {"request": {"method": "GET", "path": "/tickets/507"}, "response": {"ticket": {"id": 507, "status": "open", "device_serial": "SN-9999"}}}
  ],
  "inventory_pages": [
    {"value": [{"serialNumber": "SN-1001", "model": "Laptop 14", "site": "North"}, {"serialNumber": "SN-1002", "model": "Laptop 14", "site": "South"}], "@odata.nextLink": "https://inventory.example/v1/devices?$skiptoken=p2"},
    {"value": [{"serialNumber": "SN-1003", "model": "Dock D2", "site": "North"}, {"serialNumber": "SN-1004", "model": "Monitor 27", "site": "South"}]}
  ]
}
```

- `ticket_list` is the reply to the list call: seven tickets, an id and a subject each, under `tickets`.
- `ticket_details` holds one record per detail call, in the form `{request, response}`: what was asked beside what came back. The reply is under `response.ticket`. The call for ticket 505 came back with an `error` instead; the ticket was deleted after the list call.
- `inventory_pages` is the other system. Its envelope is different: the rows are under `value`, and a page that has a successor carries a link to it.
- Ticket 504 has `device_serial: null`. Ticket 507 has a serial number, `SN-9999`, that is on neither inventory page.

## Look before unwrapping

```jq
# input: tests/fixtures/cases/list_then_detail.json
type_outline
```

```json
{
  "inventory_pages": [
    {"@odata.nextLink?": "string", "value": [{"model": "string", "serialNumber": "string", "site": "string"}]}
  ],
  "ticket_details": [
    {"request": {"method": "string", "path": "string"}, "response": {"error?": {"code": "number", "message": "string"}, "ticket?": {"device_serial": "null|string", "id": "number", "status": "string"}}}
  ],
  "ticket_list": {"tickets": [{"id": "number", "subject": "string"}], "total": "number"}
}
```

The outline shows the three envelopes side by side, and two things to plan for: `response` has `error?` or `ticket?`, neither of them in every reply, and `device_serial` is `null|string`.

## The answer this page builds toward

<!-- output: whole -->
```json
{
  "by_model": [
    {"model": "Laptop 14", "tickets": 3},
    {"model": "Dock D2", "tickets": 1}
  ],
  "no_device": [
    {"id": 504, "why": "no device on the ticket"},
    {"id": 505, "why": "the detail call failed"},
    {"id": 507, "why": "device SN-9999 is not in the inventory"}
  ]
}
```

`by_model` counts the tickets whose device is in the inventory. `no_device` lists every other ticket of the list call with the step at which it fell out. 3 + 1 tickets with a model and 3 without are the 7 of the list.

## A hand check

| Ticket | Detail call | Serial on the ticket | In the inventory as | Counts toward |
|---|---|---|---|---|
| 501 | ok | SN-1001 | Laptop 14 | Laptop 14 |
| 502 | ok | SN-1002 | Laptop 14 | Laptop 14 |
| 503 | ok | SN-1003 | Dock D2 | Dock D2 |
| 504 | ok | none | | no device on the ticket |
| 505 | failed | | | the detail call failed |
| 506 | ok | SN-1001 | Laptop 14 | Laptop 14 |
| 507 | ok | SN-9999 | not there | device not in the inventory |

Laptop 14: three tickets, two of them about the same laptop. Dock D2: one. The inventory's fourth device, a Monitor 27, has no ticket and is not in the answer, which counts tickets.

## The program, stage by stage

```mermaid
flowchart LR
  L["ticket_list"] --> L2["2. listed tickets<br/>plain jq"]
  D["ticket_details<br/>{request, response}"] --> D2["3. ticket rows<br/>rows_from_calls"]
  I["inventory_pages"] --> I2["4. device rows<br/>rows_from_pages"]
  D2 --> J["5. tickets with their device<br/>join_left"]
  I2 --> J
  J --> M["6. tickets per model<br/>group_agg"]
  D2 --> N["7. tickets with no device<br/>join_anti, twice"]
  I2 --> N
  L2 --> N
  M --> A["the answer"]
  N --> A
```

Three tables come out of the document, one per kind of call. Two joins connect them: tickets to devices on the serial number, and the listed tickets to the detail rows on the id.

### Stage 2: the listed tickets

```jq
# input: tests/fixtures/cases/list_then_detail.json
.ticket_list.tickets
```

```json
[
  {"id": 501, "subject": "Screen flickers"},
  {"id": 502, "subject": "Battery drains"},
  {"id": 503, "subject": "Dock not detected"},
  {"id": 504, "subject": "Password reset"},
  {"id": 505, "subject": "Keyboard key stuck"},
  {"id": 506, "subject": "Screen flickers again"},
  {"id": 507, "subject": "Fan noise"}
]
```

One reply, one envelope, no pages: the path is the whole unwrap, and no function is needed.

### Stage 3: the detail calls as ticket rows

`rows_from_calls(rows)` takes an array of `{request, response}` records; `rows` says where a record's rows are. A record whose rows value is one object gives one row. On all seven records it stops:

```jq
# input: tests/fixtures/cases/list_then_detail.json
.ticket_details | try rows_from_calls(.response.ticket) catch .
```

```json
"rows_from_calls: call 5 has no rows at that path: Ticket 505 not found"
```

It names the call and quotes the error the response carried. A failed call is not an empty one, so the function does not skip it; the program has to say what happens to it. Here the failed calls are set aside by a plain `select`, and stage 7 finds out which tickets that leaves without a detail row:

```jq
# input: tests/fixtures/cases/list_then_detail.json
.ticket_details | map(select(.response.error == null)) | rows_from_calls(.response.ticket)
```

```json
[
  {"id": 501, "status": "open", "device_serial": "SN-1001", "request_method": "GET", "request_path": "/tickets/501"},
  {"id": 502, "status": "closed", "device_serial": "SN-1002", "request_method": "GET", "request_path": "/tickets/502"},
  {"id": 503, "status": "open", "device_serial": "SN-1003", "request_method": "GET", "request_path": "/tickets/503"},
  {"id": 504, "status": "closed", "device_serial": null, "request_method": "GET", "request_path": "/tickets/504"},
  {"id": 506, "status": "open", "device_serial": "SN-1001", "request_method": "GET", "request_path": "/tickets/506"},
  {"id": 507, "status": "open", "device_serial": "SN-9999", "request_method": "GET", "request_path": "/tickets/507"}
]
```

Six rows. Each carries the fields of its request as `request_method` and `request_path`, so a row can always be traced to the call that produced it, and a detail call that does not repeat the id in its reply can still be joined to the list on what was asked.

### Stage 4: the inventory pages as device rows

```jq
# input: tests/fixtures/cases/list_then_detail.json
.inventory_pages | rows_from_pages(.value; .serialNumber)
```

```json
[
  {"serialNumber": "SN-1001", "model": "Laptop 14", "site": "North"},
  {"serialNumber": "SN-1002", "model": "Laptop 14", "site": "South"},
  {"serialNumber": "SN-1003", "model": "Dock D2", "site": "North"},
  {"serialNumber": "SN-1004", "model": "Monitor 27", "site": "South"}
]
```

The same function as for any paged envelope: where the rows are, and what makes a row the same row. A serial number on two pages would stop it. That matters for the join in the next stage, where a device listed twice would give every one of its tickets twice.

### The three tables, named

The later stages need all three tables at once, so the program binds each to a name. This block prints nothing by itself; the stages below continue it.

```jq
# input: tests/fixtures/cases/list_then_detail.json
# name: tables
.ticket_list.tickets as $listed
| (.ticket_details | map(select(.response.error == null)) | rows_from_calls(.response.ticket)) as $tickets
| (.inventory_pages | rows_from_pages(.value; .serialNumber)) as $devices
```

### Stage 5: each ticket with its device

```jq
# after: tables
# name: joined
$tickets | join_left($devices; .device_serial; .serialNumber)
```

```json
[
  {"id": 501, "status": "open", "device_serial": "SN-1001", "request_method": "GET", "request_path": "/tickets/501", "serialNumber": "SN-1001", "model": "Laptop 14", "site": "North"},
  {"id": 502, "status": "closed", "device_serial": "SN-1002", "request_method": "GET", "request_path": "/tickets/502", "serialNumber": "SN-1002", "model": "Laptop 14", "site": "South"},
  {"id": 503, "status": "open", "device_serial": "SN-1003", "request_method": "GET", "request_path": "/tickets/503", "serialNumber": "SN-1003", "model": "Dock D2", "site": "North"},
  {"id": 504, "status": "closed", "device_serial": null, "request_method": "GET", "request_path": "/tickets/504"},
  {"id": 506, "status": "open", "device_serial": "SN-1001", "request_method": "GET", "request_path": "/tickets/506", "serialNumber": "SN-1001", "model": "Laptop 14", "site": "North"},
  {"id": 507, "status": "open", "device_serial": "SN-9999", "request_method": "GET", "request_path": "/tickets/507"}
]
```

- `join_left(right; left key; right key)`: every row of the input, with the fields of the matching right row added.
- Tickets 501 and 506 both match `SN-1001` and both get its model: a right row can serve many left rows.
- Ticket 504's key is `null`, and a null key matches nothing, as in SQL. Ticket 507's key matches no device. Both rows are kept, without the device's fields.

### Stage 6: tickets per model

```jq
# after: joined
map(select(.model != null)) | group_agg({model}; {tickets: length})
```

```json
[
  {"model": "Laptop 14", "tickets": 3},
  {"model": "Dock D2", "tickets": 1}
]
```

The `select` drops the two rows without a device; `group_agg` gives one row per model, in order of first appearance.

### Stage 7: the tickets with no device, and why

`join_anti` is the join that keeps the left rows with no match. It is used twice, once per place where a ticket can fall out:

```jq
# after: tables
($tickets | join_anti($devices; .device_serial; .serialNumber)
 | map({id, why: (if .device_serial == null then "no device on the ticket"
                  else "device \(.device_serial) is not in the inventory" end)}))
+ ($listed | join_anti($tickets; .id; .id) | map({id, why: "the detail call failed"}))
| sort_by(.id)
```

```json
[
  {"id": 504, "why": "no device on the ticket"},
  {"id": 505, "why": "the detail call failed"},
  {"id": 507, "why": "device SN-9999 is not in the inventory"}
]
```

- First `join_anti`: ticket rows whose serial number matches no device. That covers both the null key and the unknown serial; the `if` tells them apart.
- Second `join_anti`: listed tickets with no detail row. That is ticket 505, set aside in stage 3.
- `+` joins the two lists and `sort_by(.id)` puts them in ticket order.

## What plain jq does with these replies

An index of the devices by serial number, a lookup per ticket, and a count:

```jq
# input: tests/fixtures/cases/list_then_detail.json
(.inventory_pages | map(.value[]) | map({key: .serialNumber, value: .}) | from_entries) as $dev
| [.ticket_details[].response.ticket | {id, model: $dev[.device_serial // ""].model}]
| group_by(.model)
| map({model: .[0].model, tickets: length})
```

```json
[
  {"model": null, "tickets": 3},
  {"model": "Dock D2", "tickets": 1},
  {"model": "Laptop 14", "tickets": 3}
]
```

The two model counts are right. The third row is the problem: three tickets under `null`.

- One of the three is not a ticket. The failed call has no `response.ticket`, so `.response.ticket` is `null`, and `null | {id, model: ...}` is a row with a null id. The error message was never read.
- The other two are there for different reasons, a ticket with no device and a device the inventory does not know, and the row cannot say which is which or which tickets they are.
- The `// ""` was added after the first run stopped on `$dev[null]`. It made the error go away by making the three cases look the same.
- A serial number on two inventory pages would have replaced the earlier device in the index without a word.

## The whole program

```jq
# input: tests/fixtures/cases/list_then_detail.json
# name: whole
.ticket_list.tickets as $listed
| (.ticket_details | map(select(.response.error == null)) | rows_from_calls(.response.ticket)) as $tickets
| (.inventory_pages | rows_from_pages(.value; .serialNumber)) as $devices
| {by_model: ($tickets | join_left($devices; .device_serial; .serialNumber)
              | map(select(.model != null)) | group_agg({model}; {tickets: length})),
   no_device: (($tickets | join_anti($devices; .device_serial; .serialNumber)
                | map({id, why: (if .device_serial == null then "no device on the ticket"
                                 else "device \(.device_serial) is not in the inventory" end)}))
               + ($listed | join_anti($tickets; .id; .id) | map({id, why: "the detail call failed"}))
               | sort_by(.id))}
```

```json
{
  "by_model": [
    {"model": "Laptop 14", "tickets": 3},
    {"model": "Dock D2", "tickets": 1}
  ],
  "no_device": [
    {"id": 504, "why": "no device on the ticket"},
    {"id": 505, "why": "the detail call failed"},
    {"id": 507, "why": "device SN-9999 is not in the inventory"}
  ]
}
```

The same answer is computed in SQL by `tests/sql/case_list_then_detail.sql`, and the test run compares the two on five engines (case `case_list_then_detail` in `tests/cases.json`).

## What this page does not cover

- **Making the calls.** The loop over the ids, following the inventory's next-page link, and keeping each reply with its request are the caller's.
- **Keys that differ between systems.** Here both systems write a serial number the same way. When one writes `sn-1001` and the other `SN-1001`, the key arguments of the join are where to say so (`.device_serial | ascii_upcase`), and `join_fuzzy` is for names that are only similar.
- **Devices with no ticket.** The question counts tickets. For "which devices have none", swap the tables: `$devices | join_anti($tickets; .serialNumber; .device_serial)`.

## The functions used

| Function | What it did here | How it is written | Tutorial chapter |
|---|---|---|---|
| `type_outline` | showed the three envelopes, and `error?` beside `ticket?` | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#_outline-type_outline) | 2 |
| `rows_from_calls` | one ticket row per detail call, with the request's fields; refused the failed call | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#rows_from_calls) | 2 |
| `rows_from_pages` | the inventory's pages as one table of devices | [shapes in and out](../90-reference/05-families/65-shapes-in-and-out.md#rows_from_pages) | 2 |
| `join_left` | each ticket with its device, tickets without one kept | [joins](../90-reference/05-families/30-joins.md#join_inner-join_left-join_full-join_semi-join_anti) | 5 |
| `join_anti` | the tickets with no device, and the listed tickets with no detail | [joins](../90-reference/05-families/30-joins.md#join_inner-join_left-join_full-join_semi-join_anti) | 5 |
| `group_agg` | one row per model | [grouping](../90-reference/05-families/20-grouping.md#group_agg) | 4 |

The chapters are those of the [tutorial outline](../../steering/tutorial-outline.md). The other cases are listed in the [index](index.md).
