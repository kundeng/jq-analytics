# Three questions: which time zones, what the alpha contains, and the order of the new specs

Status: open. Raised 2026-11-21 while planning specs 95 to 110.

## Q1. Which time zones does the one file hold?

The tables hold six zones: America/Detroit, New_York, Chicago, Denver, Los_Angeles and Europe/London (UTC is a plain offset). `time_bucket`, `local_time` and `format_local` refuse any other name. The file is 27 KB for those; every IANA zone with its transitions from 1970 to 2100 is about 600 zones and, at the same density, roughly 1 MB. The decision of 2026-11-18 was one file with no separate module.

| Option | What it is | Cost |
|---|---|---|
| A. Keep six | the zones of the author's own work, and the common US and UK zones | a user in Berlin or Tokyo cannot use any local-time function |
| B. About thirty common zones in the one file | the zones of the largest cities by population and the US, EU and Asia-Pacific zones | the file grows to about 150 KB; the zone table is rebuilt on each mention of a zone (0.8 ms now), so slower per call |
| C. A second generated file with every zone, loaded when asked: `include "analytics_zones"` | no cost to those who do not need it | reverses "one file, no separate module", and two files to pin |

Recommendation: B for the alpha (a visible limit of six zones is the first thing a reader abroad meets), C only if B's cost shows. This needs your yes because it changes the one-file decision.

## Q2. What does the alpha contain?

Specs 70, 75, 95, 100, 105 and 110 (0.16.0 to 0.20.0) are committed after what was last pushed. Options: tag the alpha at 0.16.1, the state described in the announcement drafts, and ship 0.17.0 to 0.20.0 after it; or tag at 0.20.0. Recommendation: tag at the state you have reviewed; The functions of 0.17.0 to 0.20.0 are small and independent, so the first is safe. The commit of 0.16.1 is `173ab5d` plus the repairs after it (see `git log`).

## Q3. Order of the drafted specs

Drafted 2026-11-21: 95 durations and time buckets (implemented, 0.17.0), 100 rolling windows and fill-down (implemented, 0.18.0), 105 table checks (implemented, 0.19.0), 110 fiscal years and business days (implemented, 0.20.0). The order is the agent's guess at value for the library's own use; none of the four is asked for in the survey (see each spec's Scope). Say if any should be dropped or moved.

## Meanwhile

Q1 is not acted on: no zone is added. Q2: nothing is tagged. Q3: all four drafted specs are implemented; the next specs are for you to choose, from the survey and what you find in the review.
