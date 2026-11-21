# Spec 70: samples made from each API's documented shape, not from live replies

Status: decided by the agent; the owner may reverse. 2026-11-21.

## Decision

The spec's design step says to collect one real reply of each kind the owner uses (ServiceNow, Microsoft Graph, Splunk) and reduce it to a made-up sample. The samples in `docs/design/05-shapes.md`, "Replies from APIs", and in `tests/fixtures/api_*.json` were written from the shapes the APIs' documentation gives, with made-up values, and no live system was read.

## Why

- The session that took over the work runs without the work credentials (`.env` is not loaded in a Paseo agent), and the gateway route to ServiceNow and Splunk is a read of the estate that the owner has not asked for in this work.
- The shapes in question are stable and public: an envelope with `result` or `value`, a GraphQL connection with `edges`, `node` and `cursor`, JSON:API's `included`, Elasticsearch's `buckets`. A real reply would add field names, not a different shape, and no real field names may enter a public repository anyway.
- The functions refuse input that does not have the shape, with a message naming where it differs, so a reply that differs from the sample fails loudly.

## What would change this

A reply of a kind the functions refuse. Then one real reply is reduced to a sample and added as a case. The feature matrix says "not checked against live replies" until that is done.

## Options not taken

| Option | Why not now |
|---|---|
| Read one real reply from each system through the gateway first | needs the owner's environment and sign-off on the reads; reversible later |
| Wait for the owner | the shapes are public and the check is cheap to add afterwards |
