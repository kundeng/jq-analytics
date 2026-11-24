"""reference_examples: run every example of README.md and write its program and output into the README.

Usage (from the repository root): python tools/reference_examples.py <jq binary> [<jq binary> ...]

Each example is a jq program run with `-c -L src/jq_analytics 'include "analytics"; <program>'`, either on
SAMPLE (the four made-up incidents) or with `-n`. Every listed engine must print the same output, or
the script stops without writing. The README's `<!-- example: id -->` … `<!-- /example -->` blocks are
replaced by the program in a jq block and the output in a json block, one array element per line.
Prints {example id: "same on N engines"}.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "src" / "jq_analytics"
README = ROOT / "README.md"

SAMPLE = [
    {"number": "REQ0001", "opened_at": "2026-08-12 13:30:00", "resolved_at": "2026-08-12 16:00:00", "group": "access"},
    {"number": "REQ0002", "opened_at": "2026-08-14 23:10:00", "resolved_at": "2026-08-15 10:40:00", "group": "access"},
    {"number": "REQ0003", "opened_at": "2026-08-17 15:00:00", "resolved_at": "", "group": "devices"},
    {"number": "REQ0004", "opened_at": "2026-11-02 14:00:00", "resolved_at": "2026-11-02 15:00:00", "group": "access"},
]

PREP = ('map(.opened = (.opened_at | parse_ts) | .resolved = (.resolved_at | parse_ts)'
        ' | .hours = hours_between(.opened; .resolved))')
FLAG = (PREP + ' | map(select(.resolved != null) | (.opened | local_time($det)) as $o'
        ' | .in_hours = ($o.weekday >= 1 and $o.weekday <= 5 and $o.hour >= 8 and $o.hour <= 16))')
ANSWER = 'tz("America/Detroit") as $det | ' + FLAG + ' | group_agg({in_hours}; map(.hours) | {n: length, median: quantile_disc(0.5)})'

LEFT = '[{id: 1, k: "a"}, {id: 2, k: "b"}, {id: 3, k: "z"}, {id: 4, k: null}]'
RIGHT = '[{rk: "a", rv: "A1"}, {rk: "b", rv: "B1"}, {rk: "b", rv: "B2"}, {rk: "y", rv: "Y1"}, {rk: null, rv: "N1"}]'

# id -> (program, uses SAMPLE as input, show the program)
EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "sample_rows": (".", True, False),
    "trace_answer": (ANSWER, True, False),
    "trace_parse": (PREP + " | map({number, opened, resolved, hours})", True, True),
    "trace_local": ('tz("America/Detroit") as $det | map(.opened_at | parse_ts | local_time($det) | {date, weekday, hour, minute, offset_s})', True, True),
    "trace_flag": ('tz("America/Detroit") as $det | ' + FLAG + " | map({number, hours, in_hours})", True, True),
    "trace_answer_code": (ANSWER, True, True),
    "null_rule": ("[1, null, 3] | {plain_add_over_length: (add / length), mean: mean, count_nonnull: count_nonnull, length: length, sum_nonnull: sum_nonnull, mean_of_nulls: ([null, null] | mean)}", False, True),
    "min_max": ('[null, 3, 1] | {plain_min: min, min_nonnull: min_nonnull, max_nonnull: max_nonnull, nothing: ([null] | min_nonnull), first_lowest: ([{id: 1, x: null}, {id: 2, x: 5}, {id: 3, x: 2}] | min_by_nonnull(.x) | .id)}', False, True),
    "variance": ("[2, 4, 4, 4, 5, 5, 7, 9] | {var_samp: var_samp, var_pop: var_pop, stddev_samp: stddev_samp, stddev_pop: stddev_pop, one_value_var_samp: ([3] | var_samp)}", False, True),
    "quantiles": ("[40, 10, null, 30, 20] | {disc: quantiles_disc([0.1, 0.25, 0.5, 0.9]), cont: quantiles_cont([0.1, 0.25, 0.5, 0.9]), median: median, none: ([null] | quantiles_disc([0.5]))}", False, True),
    "round": ("[1.005, 2.675, 0.125, -0.5, 1.5, null] | map(round_to(2)), map(round_to(0))", False, True),
    "parse_ts": ('["2026-08-12 13:05:00", "2026-08-12T13:05:00Z", "2026-08-12T09:05:00-04:00", "2026-08-12T18:35:00+0530", "2026-08-12 13:05:00.250", "", null] | map(parse_ts | if . == null then null else {epoch: ., utc: (floor | todate)} end)', False, True),
    "cast": ('[{n: "12.5", t: "2026-08-12 13:05:00", b: "true"}, {n: "", t: "", b: "false"}, {n: "1e3", t: null, b: null}] | cast_columns({n: "number", t: "timestamp", b: "boolean"})', False, True),
    "cast_error": ('[{n: " 12"}] | try cast_columns({n: "number"}) catch .', False, True),
    "quality_report": ('[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}] | (check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "missing marker") + check_where("temp"; (tonumber? // null) as $n | $n != null and $n != 9999 and ($n < -60 or $n > 60); "out of range") + check_rows(.opened == "" and .temp != ""; "reading without a time")) | quality_report | map(.values |= map(if type == "object" then .id else . end))', False, True),
    "replace_where": ('[{id: 1, temp: "21.5", opened: "2026-08-12 13:05:00"}, {id: 2, temp: "N/A", opened: "2026-02-30 00:00:00"}, {id: 3, temp: "9999", opened: ""}, {id: 4, temp: " 12", opened: "NA"}, {id: 5, temp: "-80", opened: "2026-08-13 09:00:00"}] | check_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); "replaced"), replace_where(["temp", "opened"]; one_of(["N/A", "NA", "9999"]); null)', False, True),
    "local_time": ('tz("America/Detroit") as $det | ["2026-03-08 06:59:59", "2026-03-08 07:00:00", "2026-11-01 05:59:59", "2026-11-01 06:00:00"] | map(parse_ts | local_time($det) | {date, hour, minute, weekday, offset_s})', False, True),
    "group_agg": ('[{g: "a", x: 1}, {g: "b", x: 5}, {g: null, x: 7}, {g: "a", x: null}, {g: "a", x: 3}] | group_agg({g}; map(.x) | {rows: length, n: count_nonnull, mean: mean})', False, True),
    "joins": (LEFT + " as $l | " + RIGHT + " as $r | {inner: ($l | join_inner($r; .k; .rk) | map([.id, .rv])), left: ($l | join_left($r; .k; .rk) | map([.id, .rv])), full: ($l | join_full($r; .k; .rk) | map([.id, .rv])), semi: ($l | join_semi($r; .k; .rk) | map(.id)), anti: ($l | join_anti($r; .k; .rk) | map(.id))}", False, True),
    "several_tables": ("[{t: \"100\", ip_address: \"10.1.1.55\", user: \"bsmith\", src_ip: \"\", event_type: \"dhcp\"}, {t: \"300\", ip_address: \"10.1.1.55\", user: \"jdoe\", src_ip: \"\", event_type: \"dhcp\"}, {t: \"10\", ip_address: \"10.1.1.99\", user: \"olduser\", src_ip: \"\", event_type: \"dhcp\"}, {t: \"400\", ip_address: \"\", user: \"\", src_ip: \"10.1.1.55\", event_type: \"firewall\"}, {t: \"1000\", ip_address: \"\", user: \"\", src_ip: \"10.1.1.99\", event_type: \"firewall\"}] | split_by(.event_type) as $by_type | ($by_type.dhcp | map({ip: .ip_address, user, lease_t: (.t | tonumber)})) as $leases | ($by_type.firewall | map({ip: .src_ip, t: (.t | tonumber)})) as $hits | {split: ($by_type | shape | map_values(.rows)), answer: (($leases | intervals_from_events(.ip; .user; .lease_t; \"hold\"; 600)) as $held | $hits | join_within($held; .ip; .resource; .t; .start; .end) | map({t, ip, user: .holder}))}", False, True),
    "join_on": ("[{id: 1, region: \"east\", amount: 5}, {id: 2, region: \"east\", amount: 60}, {id: 3, region: \"west\", amount: 5}] as $orders | [{region: \"east\", lo: 0, hi: 10, band: \"small\"}, {region: \"east\", lo: 10, hi: 100, band: \"medium\"}, {region: \"east\", lo: 50, hi: 100, band: \"upper\"}] as $bands | $orders | join_on($bands; .region; .region; .l.amount >= .r.lo and .l.amount < .r.hi; \"left\") | map({id, amount, band})", False, True),
    "join_shared_field": ("[{host: \"web01\", site: \"N\", owner: \"ann\"}, {host: \"db01\", site: \"S\", owner: \"bo\"}] as $hosts | [{id: 1, host: \"web01\", site: \"N\"}, {id: 2, host: \"db01\", site: \"N\"}, {id: 3, host: \"zz09\", site: \"S\"}] | {joined: join_left($hosts; .host; .host), sites_differ: (join_inner($hosts; .host; .host) | map(select(.site != .site_right) | .id))}", False, True),
    "join_nest": ("[{id: 1, region: \"east\", amount: 5}, {id: 2, region: \"east\", amount: 60}, {id: 3, region: \"west\", amount: 5}] as $orders | [{region: \"east\", lo: 0, hi: 10, band: \"small\"}, {region: \"east\", lo: 10, hi: 100, band: \"medium\"}, {region: \"east\", lo: 50, hi: 100, band: \"upper\"}] as $bands | $orders | join_nest($bands; .region; .region; .l.amount >= .r.lo and .l.amount < .r.hi; \"bands\") | map({id, bands: (.bands | map(.band))})", False, True),
    "lookup": ("[{id: 1, gid: \"g1\"}, {id: 2, gid: \"g9\"}, {id: 3, gid: null}] | lookup([{gid: \"g1\", name: \"Access\"}, {gid: \"g2\", name: \"Devices\"}]; .gid; .gid; \"group\")", False, True),
    "join_asof": ("[{q: 100, k: \"a\", qt: 2}, {q: 101, k: \"a\", qt: 10}, {q: 102, k: \"a\", qt: 10}, {q: 103, k: \"a\", qt: 14}] as $quotes | [{id: 1, k: \"a\", t: 1}, {id: 2, k: \"a\", t: 10}, {id: 3, k: \"a\", t: 12}, {id: 4, k: \"a\", t: 30}, {id: 5, k: \"b\", t: 30}] | {latest_at_or_before: (join_asof($quotes; .k; .k; .t; .qt) | map({id, q})), no_older_than_3: (join_asof($quotes; .k; .k; .t; .qt; 3) | map({id, q}))}", False, True),
    "join_overlap": ("[{shift: 1, host: \"a\", start: 0, end: 10}, {shift: 2, host: \"a\", start: 10, end: 20}] | join_overlap([{outage: \"x\", host: \"a\", ostart: 8, oend: 12}, {outage: \"y\", host: \"a\", ostart: 20, oend: 25}]; .host; .host; .start; .end; .ostart; .oend) | map({shift, outage})", False, True),
    "state_blocks": ("[{ticket: \"T1\", t: 0, status: \"New\"}, {ticket: \"T1\", t: 600, status: \"Open\"}, {ticket: \"T1\", t: 4200, status: \"Open\"}, {ticket: \"T1\", t: 6000, status: \"InReview\"}, {ticket: \"T1\", t: 9600, status: \"Closed\"}] | state_blocks({ticket}; .t; .status)", False, True),
    "state_others": ("[{ticket: \"T1\", t: 0, status: \"New\"}, {ticket: \"T1\", t: 600, status: \"Open\"}, {ticket: \"T1\", t: 4200, status: \"Open\"}, {ticket: \"T1\", t: 6000, status: \"InReview\"}, {ticket: \"T1\", t: 9600, status: \"Closed\"}] | {transitions: transitions({ticket}; .t; .status), sessions: sessions({ticket}; .t; 3000), runs: (map(.status) | runs(.))}", False, True),
    "tree_rollup": ("[{id: 1, parent: null, name: \"CEO\", cost: 100}, {id: 2, parent: 1, name: \"Engineering\", cost: 50}, {id: 3, parent: 1, name: \"Sales\", cost: 40}, {id: 4, parent: 2, name: \"Backend\", cost: 30}, {id: 5, parent: 2, name: \"Frontend\", cost: 20}, {id: 6, parent: 4, name: \"Platform\", cost: 10}] | tree_rollup(.id; .parent; .cost) | map({name, depth, ancestry, subtree})", False, True),
    "graphs": ("[{a: 1, b: 2}, {a: 2, b: 3}, {a: 3, b: 1}, {a: 4, b: 5}] | {reachable_from_1: reachable(.a; .b; 1), components: components(.a; .b)}", False, True),
    "windows": ('[{i: 1, g: "a", t: 3, v: 5}, {i: 2, g: "a", t: 1, v: 2}, {i: 3, g: "a", t: 3, v: 7}, {i: 4, g: "a", t: 2, v: null}, {i: 5, g: "b", t: 1, v: 4}] | window(.g; .t; "rn"; row_number) | window(.g; .t; "rank"; rank_by(.t)) | window(.g; .t; "prev_v"; lag(.v; 1)) | window(.g; .t; "running"; running_sum(.v)) | window(.g; .t; "mean2"; moving_mean(.v; 2)) | map({i, g, t, v, rn, rank, prev_v, running, mean2})', False, True),
    "rename": ('[{host: "db01", owner: "ann"}, {host: "web01", owner: "cy"}] as $hosts | [{host: "db01", owner: "bo", team: "dba"}] as $registry | {renamed_after: ($hosts | join_left($registry; .host; .host) | rename_fields({owner_right: "registry_owner"})), prefixed_before: ($hosts | join_left($registry | prefix_fields("reg_"); .host; .reg_host))}', False, True),
    "reshape": ('[{id: 1, a: 10, b: null}, {id: 2, a: 11, b: 21}] | unpivot(["id"]; "col"; "val") as $long | {long: $long, wide_again: ($long | pivot(["a", "b", "c"]; {id}; .col; .val; add))}', False, True),
}


SALES = ('[{region: "east", product: "A", month: "2026-01", amount: 30}, {region: "east", product: "A", month: "2026-02", amount: 50}, '
         '{region: "east", product: "B", month: "2026-01", amount: 20}, {region: "west", product: "A", month: "2026-02", amount: 60}, '
         '{region: "west", product: "B", month: "2026-01", amount: 40}]')
REVENUE = "def revenue: map(.amount) | add; "
SHAPE_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "shapes_nested": ('[{id: "REQ1", user: {name: "Avery", dept: {code: "RAD"}}, tags: ["vpn", "laptop"]}, {id: "REQ2", user: {name: "Bo", dept: {code: "LAB"}}, tags: []}] | flatten_fields(".") | {inner: (unnest(.tags; "tag") | map(del(.tags))), outer: (unnest_outer(.tags; "tag") | map({id, tag}))}', False, True),
    "shapes_tree": ('{id: "ceo", children: [{id: "ops", children: [{id: "desk"}]}, {id: "fin"}]} | nodes_from_nested(.id; .children) as $nodes | {nodes: $nodes, depths: ($nodes | tree_paths(.id; .parent) | map({id, depth})), nested_again: ($nodes | nested_from_nodes(.id; .parent; "children") | .[0].children | map(.id))}', False, True),
    "shapes_map": ('{web01: {site: "North"}, db01: {site: "South"}} | rows_from_map("host") as $rows | {rows: $rows, map_again: ($rows | to_map(.host) | keys)}', False, True),
    "shapes_grid": ('[{site: "North", hour: 0, requests: 3}, {site: "North", hour: 7200, requests: 1}, {site: "South", hour: 3600, requests: 2}] | fill_grid(["site"]; "hour"; 3600; {requests: 0})', False, True),
    "shapes_out": ('[{from: "web01", to: "db01", port: 5432}, {from: "web01", to: "cache01", port: 6379}] | node_link(.from; .to), ([{id: "REQ1", site: "South, annex", hours: null}] | to_csv(["id", "site", "hours"]))', False, True),
}
EXAMPLES.update(SHAPE_EXAMPLES)

LEASES = '''[{res: "A", who: "m1", t: 0, kind: "hold", ttl: 100}, {res: "A", who: "m1", t: 60, kind: "hold", ttl: 100}, {res: "A", who: "m1", t: 120, kind: "release"}, {res: "A", who: "m2", t: 200, kind: "hold", ttl: 100}, {res: "A", who: "m3", t: 350, kind: "hold", ttl: 100}, {res: "A", who: "m4", t: 400, kind: "hold", ttl: 100}]'''
TRACE_IV = ('[{ip: "10.0.0.5", mac: "aa", t: 1000, msg: "ACK", lease: 3600}, {ip: "10.0.0.5", mac: "aa", t: 2800, msg: "ACK", lease: 3600}, {ip: "10.0.0.5", mac: "aa", t: 5000, msg: "RELEASE"}, '
            '{ip: "10.0.0.5", mac: "bb", t: 9000, msg: "ACK", lease: 3600}] as $dhcp'
            ' | [{sid: "s1", mac: "aa", user: "avery", t: 1010, status: "Start"}, {sid: "s1", mac: "aa", user: "avery", t: 2810, status: "Interim"}, {sid: "s1", mac: "aa", user: "avery", t: 4990, status: "Stop"}, '
            '{sid: "s2", mac: "bb", user: "bo", t: 9020, status: "Interim"}] as $radius'
            ' | [{hit: 1, src: "10.0.0.5", t: 3000}, {hit: 2, src: "10.0.0.5", t: 7000}, {hit: 3, src: "10.0.0.5", t: 9500}] as $hits'
            ' | ($dhcp | intervals_from_events(.ip; .mac; .t; (if .msg == "ACK" then "hold" else "release" end); .lease)) as $leases'
            ' | ($radius | intervals_from_events(.sid; .sid; .t; (if .status == "Start" then "open" elif .status == "Stop" then "release" else "hold" end); null)'
            ' | lookup($radius | map({sid, mac, user}) | unique; .resource; .sid; "who") | map({mac: .who.mac, user: .who.user, s_start: .start, s_end: .end})) as $sessions')
INTERVAL_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "intervals_build": (LEASES + ' | intervals_from_events(.res; .who; .t; .kind; .ttl)', False, True),
    "intervals_within": (LEASES + ' | intervals_from_events(.res; .who; .t; .kind; .ttl) as $iv | [{res: "A", t: 100}, {res: "A", t: 130}, {res: "A", t: 320}, {res: "A", t: 420}] | {within: (join_within($iv; .res; .resource; .t; .start; .end) | map({t, holder})), asof_no_limit: (join_asof($iv; .res; .resource; .t; .start) | map({t, holder}))}', False, True),
    "intervals_ops": ('[{k: "a", s: 0, e: 10}, {k: "a", s: 5, e: 12}, {k: "a", s: 12, e: 20}, {k: "a", s: 30, e: 31}] | {merged: merge_intervals(.k; .s; .e), open_over_time: concurrency(.s; .e), peak: (concurrency(.s; .e) | max_by(.open))}', False, True),
    "trace_leases": (TRACE_IV + ' | {leases: ($leases | map({resource, holder, start, end, ended_by})), sessions: $sessions}', False, True),
    "trace_who": (TRACE_IV + ' | $hits | join_within($leases; .src; .resource; .t; .start; .end) | map({hit, t, mac: .holder}) | join_within($sessions; .mac; .mac; .t; .s_start; .s_end) | map({hit, t, mac, user})', False, True),
}
EXAMPLES.update(INTERVAL_EXAMPLES)

SALES_GAP = '[{region: "east", month: "2026-01", amount: 30}, {region: "east", month: "2026-03", amount: 40}]'
CALENDAR_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "calendar_new_year": ('calendar("2020-12-31"; "2021-01-04") | map({date, weekday, iso_year_week, us_week, year_quarter})', False, True),
    "calendar_days": ('calendar("2026-03-07"; "2026-03-09"; "America/Detroit") as $days | {hours: ($days | map({date, hours: ((.end - .start) / 3600)})), events_by_day: ([{id: 1, at: "2026-03-08 04:30:00"}, {id: 2, at: "2026-03-08 05:30:00"}, {id: 3, at: "2026-03-09 03:59:59"}] | map(.t = (.at | parse_ts) | .zone = "x") | join_within($days | map({zone: "x", date, start, end}); .zone; .zone; .t; .start; .end) | map({id, at, date}))}', False, True),
    "calendar_previous": ("def revenue: map(.amount) | add; " + SALES_GAP + ' | (calendar("2025-12-01"; "2026-03-31") | map(.year_month) | unique) as $months | rollup(["month"]; {revenue: measure(revenue), previous_with_rows: measure_with(revenue; shift("month"; -1)), previous_month: measure_with(revenue; on_calendar("month"; $months) | shift("month"; -1))}) | map(select(.level == "month") | del(.level))', False, True),
}
EXAMPLES.update(CALENDAR_EXAMPLES)

SHOP = ('[{u: "u1", t: 0, step: "view"}, {u: "u1", t: 100, step: "cart"}, {u: "u1", t: 200, step: "pay"}, {u: "u2", t: 0, step: "view"}, {u: "u2", t: 50, step: "pay"}, {u: "u2", t: 60, step: "cart"}, '
        '{u: "u3", t: 0, step: "view"}, {u: "u3", t: 5000, step: "cart"}, {u: "u4", t: 0, step: "view"}, {u: "u4", t: 4000, step: "view"}, {u: "u4", t: 4100, step: "cart"}, {u: "u4", t: 4200, step: "pay"}, {u: "u5", t: 10, step: "cart"}]')
PATH_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "funnel": (SHOP + ' | {per_entity: funnel_steps(.u; .t; .step; ["view", "cart", "pay"]; 3600), per_step: (funnel(.u; .t; .step; ["view", "cart", "pay"]; 3600) | map(.from_previous |= (if . == null then null else round_to(4) end)))}', False, True),
    "retention": ('[{u: "a", m: "2026-01"}, {u: "a", m: "2026-02"}, {u: "a", m: "2026-03"}, {u: "b", m: "2026-01"}, {u: "b", m: "2026-03"}, {u: "c", m: "2026-02"}] | ["2026-01", "2026-02", "2026-03"] as $months | {cohorts: cohorts(.u; .m; $months), retention: retention(.u; .m; $months)}', False, True),
}
EXAMPLES.update(PATH_EXAMPLES)

BUILD = ('[{from: "fetch", to: "compile", minutes: 1}, {from: "compile", to: "test", minutes: 1}, {from: "test", to: "package", minutes: 1}, '
         '{from: "fetch", to: "lint", minutes: 5}, {from: "lint", to: "package", minutes: 5}, {from: "docs", to: "package", minutes: 2}]')
GRAPH_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "graph_paths": (BUILD + ' | {order: topo_order(.from; .to), hops_from_fetch: hops(.from; .to; "fetch"), fewest_steps: shortest_path(.from; .to; "fetch"; "package"), fewest_minutes: shortest_path(.from; .to; .minutes; "fetch"; "package")}', False, True),
}
EXAMPLES.update(GRAPH_EXAMPLES)

HOSTS_OLD = '[{host: "web01", site: "North", ram: 16, os: "linux"}, {host: "db01", site: "South", ram: 64, os: "linux"}, {host: "old01", site: "North", ram: 8, os: ""}]'
HOSTS_NEW = '[{host: "web01", site: "North", ram: 32, os: "linux"}, {host: "db01", site: "South", ram: 64, os: "linux"}, {host: "new01", site: "", ram: 16, os: null}]'
PROFILE_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "distributions": ('[{x: 16, y: 1, label: "a"}, {x: 32, y: 2, label: "b"}, {x: 64, y: 5, label: "b"}, {x: 64, y: 4, label: null}, {x: 8, y: 1, label: "c"}] | {mode: (map(.label) | mode), counts: (map(.label) | value_counts), histogram: (map(.x) | histogram(bin_edges(0; 64; 4))), corr: (corr(.x; .y) | round_to(4))}', False, True),
    "profile": (HOSTS_NEW + " | profile", False, True),
    "diff_tables": (HOSTS_OLD + " as $yesterday | " + HOSTS_NEW + " | diff_tables($yesterday; .host) | map({key, change, fields, was: (.old.ram // null), now: (.new.ram // null)})", False, True),
    "format_local": ('[1772946000, 1772949600, 1772953200] | map(format_local("America/Detroit"; "%Y-%m-%d %H:%M %z"))', False, True),
    "text_out": ('[{id: 1, host: "web01", tags: ["disk", "p2"]}, {id: 2, host: "db01", note: "said \\"restart\\""}] | [to_csv(null)], [to_table(["id", "host", "note"])]', False, True),
    "csv_in": ('"id,host,opened_at\\r\\n1,\\"web01, annex\\",2026-03-08 06:30:00\\r\\n2,db01,\\r\\n" | from_csv | cast_columns({id: "number", opened_at: "timestamp"})', False, True),
    "flatten_drop": ('[{id: 1, tags: ["disk", "p2"], owner: {team: "ops"}}] | flatten_paths(".") | ., unflatten_fields("."), ({host: "web01", tags: ["", null, "p2"], owner: {team: ""}, ok: false} | drop_empty)', False, True),
    "api_pages": ('[{result: [{sys_id: "a1", number: "INC001"}, {sys_id: "a2", number: "INC002"}]}, {result: [{sys_id: "a3", number: "INC003"}]}, {result: []}] | rows_from_pages(.result; .sys_id) | map(.number)', False, True),
    "api_connection": ('{data: {repository: {issues: {edges: [{cursor: "c1", node: {number: 1, title: "Crash on start"}}, {cursor: "c2", node: {number: 2, title: "Add export"}}]}}}} | rows_from_connection(.data.repository.issues)', False, True),
    "api_refs": ('{data: [{type: "articles", id: "1", title: "Joins", author: {type: "people", id: "9"}}, {type: "articles", id: "2", title: "Windows", author: {type: "people", id: "10"}}], included: [{type: "people", id: "9", name: "Ada"}]} as $d | $d.data | resolve_refs($d.included; "unresolved") | map({title, author: (.author.name // null), unresolved})', False, True),
    "api_buckets": ('{by_site: {buckets: [{key: "North", doc_count: 5, by_month: {buckets: [{key: "2026-01", doc_count: 3, avg_hours: {value: 4.5}}, {key: "2026-02", doc_count: 2, avg_hours: {value: 6}}]}}, {key: "South", doc_count: 4, by_month: {buckets: [{key: "2026-01", doc_count: 4, avg_hours: {value: 2}}]}}]}} | rows_from_buckets(["site", "month"])', False, True),
    "api_calls": ('[{request: {method: "GET", host: "web01"}, response: {result: [{id: "d1", name: "nic0"}, {id: "d2", name: "nic1"}]}}, {request: {method: "GET", host: "db01"}, response: {result: [{id: "d3", name: "eth0"}]}}] | rows_from_calls(.response.result) | map({name, host: .request_host})', False, True),
    "api_outline_merge": ('{result: [{sys_id: "a1", priority: 2, closed_at: null}, {sys_id: "a2", priority: "3", closed_at: "2026-01-03", note: "x"}]} | type_outline, ({name: "web", ports: [80, 443], labels: {env: "prod"}} | merge_docs({name: "web-eu", ports: [443], labels: {region: "eu"}}; "union"))', False, True),
    "open_join_plain": ('[{host: "web01", site: "N"}, {host: "db01", site: "S"}] as $hosts | [{id: 1, host: "web01"}, {id: 2, host: "app07"}] as $reqs | ($hosts | map({key: .host, value: .}) | from_entries) as $ix | $reqs | map(. + ($ix[.host] // {}))', False, True),
    "open_join_lib": ('[{host: "web01", site: "N"}, {host: "db01", site: "S"}] as $hosts | [{id: 1, host: "web01"}, {id: 2, host: "app07"}] as $reqs | $reqs | join_left($hosts; .host; .host)', False, True),
    "open_case_plain": ('[{result: [{id: "a1", group: "net", days: "2"}, {id: "a2", group: "net", days: "4"}, {id: "a3", group: "net", days: "10"}]}, {result: [{id: "a3", group: "net", days: "10"}, {id: "a4", group: "desk", days: "N/A"}, {id: "a5", group: "desk", days: "3"}]}] | [.[].result[]] | map(select(.days != "N/A")) | group_by(.group) | map({group: .[0].group, typical_days: (map(.days | tonumber) | add / length)})', False, True),
    "open_case_lib": ('[{result: [{id: "a1", group: "net", days: "2"}, {id: "a2", group: "net", days: "4"}, {id: "a3", group: "net", days: "10"}]}, {result: [{id: "a3", group: "net", days: "10"}, {id: "a4", group: "desk", days: "N/A"}, {id: "a5", group: "desk", days: "3"}]}] as $first | [{result: [{id: "a1", group: "net", days: "2"}, {id: "a2", group: "net", days: "4"}, {id: "a3", group: "net", days: "10"}]}, {result: [{id: "a4", group: "desk", days: "N/A"}, {id: "a5", group: "desk", days: "3"}, {id: "a6", group: "desk", days: "1"}]}] as $again | ($first | try rows_from_pages(.result; .id) catch .), ($again | rows_from_pages(.result; .id) | replace_where("days"; . == "N/A"; null) | cast_columns({days: "number"}) | group_agg({group}; {closed: (map(.days) | count_nonnull), median_days: (map(.days) | median)}))', False, True),
    "open_held_plain": ('[{ip: "10.0.0.5", mac: "aa", start: 0, end: 100}, {ip: "10.0.0.5", mac: "bb", start: 150, end: 300}] as $leases | [{ip: "10.0.0.5", t: 50}, {ip: "10.0.0.5", t: 120}, {ip: "10.0.0.5", t: 200}] | map(. as $e | . + {mac: ([$leases[] | select(.ip == $e.ip and .start <= $e.t and $e.t < .end) | .mac][0])})', False, True),
    "open_held_lib": ('[{ip: "10.0.0.5", mac: "aa", start: 0, end: 100}, {ip: "10.0.0.5", mac: "bb", start: 150, end: 300}] as $leases | [{ip: "10.0.0.5", t: 50}, {ip: "10.0.0.5", t: 120}, {ip: "10.0.0.5", t: 200}] | join_within($leases; .ip; .ip; .t; .start; .end) | map({ip, t, mac})', False, True),
    "time_bucket": ('[1772953200, 1773039600, 1793511000, 1793514600] | map(time_bucket("day"; "America/Detroit") | {start: ., label: format_local("America/Detroit"; "%Y-%m-%d %H:%M")})', False, True),
    "duration": ('["1h30m", "90 s", "2d 3h", "1.5h", "250ms", "PT1H30M"] | map(parse_duration), ([5400, 7199, 0, -90, 172800, 90061.5] | map(format_duration)), ([90061.5] | map(format_duration(3)))', False, True),
    "time_between": ('[{id: 1, opened: "2026-08-12 23:00:00", resolved: "2026-08-13 01:00:00"}, {id: 2, opened: "2026-01-01 00:00:00", resolved: "2026-01-15 00:00:00"}, {id: 3, opened: "2026-08-12 13:00:00", resolved: null}] | map((.opened | parse_ts) as $a | (.resolved | parse_ts) as $b | {id, minutes: time_between($a; $b; "m"), days: time_between($a; $b; "d"), weeks: time_between($a; $b; "w")})', False, True),
    "split_duration": ('(694861.5, -90 | split_duration), (694861.5 | split_duration(["d", "h", "m"]))', False, True),
    "rolling_fill": ('[{t: 0, v: 1}, {t: 5, v: null}, {t: 5, v: 3}, {t: 20, v: 10}, {t: 21, v: null}] | window(.t >= 0; .t; "mean10"; rolling(.t; 10; .v; mean)) | window(.t >= 0; .t; "down"; fill_down(.v)) | window(.t >= 0; .t; "up"; fill_up(.v)) | map([.t, .v, .mean10, .down, .up])', False, True),
    "table_checks": ('[{id: 1, n: 5, c: "x"}, {id: 1, n: 250, c: "q"}, {id: 2, n: null}] as $t | ($t | check_unique(.id)), ($t | check_columns({n: {type: "number", nullable: false, max: 100}, c: {required: true, in: ["x", "y"]}}))', False, True),
    "business_calendar": ('business_calendar("2026-09-29"; "2026-10-09"; {fiscal_start: 10, holidays: ["2026-10-05"]}) as $c | ($c[:8] | map([.date, .fiscal_year, .fiscal_quarter, .fiscal_month, .is_business_day])), [business_days_between("2026-09-29"; "2026-10-06"; $c), add_business_days("2026-10-02"; 1; $c), add_business_days("2026-10-06"; -2; $c)]', False, True),
    "window_more": ('[{g: "a", t: 1, v: 4}, {g: "a", t: 2, v: 2}, {g: "a", t: 3, v: 4}, {g: "b", t: 1, v: 7}, {g: "a", t: 4, v: 9}] | window(.g; -.v; "dense"; dense_rank_by(.v)) | window(.g; .v; "share"; cume_dist_by(.v)) | window(.g; .v; "half"; ntile(2)) | window(.g; .t; "peak"; running_max(.v)) | window(.g; .t; "first"; first_of(.v)) | window(.g; .t; "last"; last_of(.v)) | map([.g, .t, .v, .dense, .share, .half, .peak, .first, .last])', False, True),
    "diff_docs": ('{host: "web01", tags: ["disk", "p2"], owner: {team: "ops"}} | diff_docs({host: "web01", tags: ["disk"], owner: {team: "net", lead: "kim"}})', False, True),
}
EXAMPLES.update(PROFILE_EXAMPLES)

FUZZY_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "fuzzy": ('[{name: "Radiology North", site: "N"}, {name: "Pharmcy", site: "N"}, {name: "Billing", site: "S"}, {name: "Surgery", site: "S"}] | join_fuzzy([{dept: "radiology-north", site: "N"}, {dept: "pharmacy", site: "N"}, {dept: "Biling Office", site: "S"}]; .site; .site; (.name | ascii_downcase); (.dept | ascii_downcase); 0.5; "match") | map({name, matched: (.match.row.dept // null), similarity: (.match.similarity | if . == null then null else round_to(3) end)})', False, True),
}
EXAMPLES.update(FUZZY_EXAMPLES)

CONTEXT_EXAMPLES: dict[str, tuple[str, bool, bool]] = {
    "context_rollup": (REVENUE + SALES + ' | rollup(["region", "product"]; {revenue: measure(revenue), share_of_region: share_of(revenue; without_filter("product")), share_of_all: share_of(revenue; only_filters([]))})', False, True),
    "context_time": (REVENUE + SALES + ' | rollup(["month"]; {revenue: measure(revenue), prior: measure_with(revenue; shift("month"; -1)), to_date: measure_with(revenue; to_date("month")), east_only: measure_with(revenue; with_filter({region: "east"}))})', False, True),
    "context_levels": (REVENUE + SALES + ' | rollup_levels([["region"], ["product"], []]; {revenue: measure(revenue), rows: measure(length)})', False, True),
    "context_cell": (REVENUE + SALES + ' | rollup(["region"]; {context_at: .at, context_level: .level, rows_here: (.rows | length), rows_in_all: (.all | length), months_known: .members})', False, True),
}
EXAMPLES.update(CONTEXT_EXAMPLES)


def run(binary: str, program: str, uses_sample: bool) -> str:
    args = [binary, "-c", "-L", str(LIB), 'include "analytics"; ' + program]
    out = subprocess.run(args if uses_sample else args[:1] + ["-n"] + args[1:],
                         input=json.dumps(SAMPLE) if uses_sample else None, capture_output=True, text=True)
    if out.returncode != 0:
        raise RuntimeError(f"{binary}: {out.stderr.strip()}")
    return out.stdout


def as_lines(stdout: str) -> str:
    # each output value on its own; an array of objects or arrays gets one element per line
    blocks = []
    for line in stdout.splitlines():
        value = json.loads(line)
        if isinstance(value, list) and value and all(isinstance(v, (dict, list)) for v in value):
            blocks.append("[\n" + ",\n".join("  " + json.dumps(v) for v in value) + "\n]")
        elif isinstance(value, dict) and len(json.dumps(value)) > 100:
            blocks.append("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in value.items()) + "\n}")
        else:
            blocks.append(json.dumps(value))
    return "\n".join(blocks)


def main() -> None:
    engines = sys.argv[1:]
    text = README.read_text()
    report = {}
    for ex_id, (program, uses_sample, show) in EXAMPLES.items():
        outputs = {b: run(b, program, uses_sample) for b in engines}
        canonical = {b: [json.loads(l) for l in o.splitlines()] for b, o in outputs.items()}
        first = canonical[engines[0]]
        bad = [b for b in engines if canonical[b] != first]
        if bad:
            raise SystemExit(f"{ex_id}: {bad} differ from {engines[0]}")
        block = (f"```jq\n{program}\n```\n\n" if show else "") + f"```json\n{as_lines(outputs[engines[0]])}\n```"
        pattern = re.compile(rf"(<!-- example: {ex_id} -->\n).*?(<!-- /example -->)", re.S)
        if not pattern.search(text):
            raise SystemExit(f"{ex_id}: no marker in README.md")
        text = pattern.sub(lambda m: m.group(1) + block + "\n" + m.group(2), text)
        report[ex_id] = f"same on {len(engines)} engines"
    README.write_text(text)
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
