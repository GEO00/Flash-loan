# Timing, persistence and inclusion: evidence from fixed archived cohorts

## Main finding

The measured live research bottleneck was obtaining fresh, verified input state, not the small local route arithmetic. In two separate bounded live trials, **all 3/3 direct quote attempts and all 3/3 aggregate-state attempts were superseded by an observed newer head before completion**. The aggregate trial's six computed rows were all withheld on this basis. This proves a freshness failure in those small measured samples, not a network-wide speed limit or a probability of winning a trade.

Reproduce offline: `node monitor/historical-latency-and-inclusion.mjs`. It replays pinned archives through the existing verifiers, separately runs the pinned historical V4 optimizer, and emits statistics with denominators. `node --test monitor/test/historical-latency-and-inclusion.test.mjs` covers the historical numeric contracts and non-inferences. No live RPC, order, destination, wallet or submission is required.

## Actual head and log arrivals

All measurements below are local observed monotonic arrival intervals, not absolute sequencer publication times. "No gap" means adjacent observed numbers and parents matched; it does not prove delivery completeness, canonical consensus, or access to unseen order flow. p95 uses nearest rank.

| Actual archived cohort (UTC Dec 31) | Wall observation | Retained heads | Adjacent transitions | Median / p95 / max arrival interval | Watched log notifications |
|---|---:|---:|---:|---:|---:|
| Fixed direct quote, 00:46:32 | 4.316 s | 9 | 8/8 contiguous | 198 / 246 / 246 ms (n=8) | not subscribed |
| Aggregate V3 state, 01:50:47 | 3.933 s | 7 | 6/6 contiguous | 196.5 / 286 / 286 ms (n=6) | not subscribed |
| 5-pool cross-family stream, 03:29:22 | 5.681 s | 10 | 9/9 contiguous | 208 / 263 / 263 ms (n=9) | 6 |
| 14-pool V3 pressure stream, 04:52:37 | 117.080 s | 570 | 569/569 contiguous | 199 / 253 / 410 ms (n=569) | 551 |

In these retained head intervals: zero missing block numbers, parent conflicts, reordered or duplicate transitions. The two log subscriptions observed zero duplicate/removed log notifications and both acknowledged/unsubscribed. No unseen logs or opportunities are counted. The 14-pool stream selected exactly two provisional native-USDC large swap-pressure anchors; the 5-pool stream selected the first two nonempty chronological anchors. They are not labels for profitable opportunities.

The cohorts are different scopes, dates/times and stop rules. Do not add their notification counts as an economic sample or infer market-wide frequency from the retained log counts.

## Live decision timing

| Trial | Measured attempts | Exact data receipts / all requests incl controls | Completion durations | Same observed head at completion |
|---|---:|---:|---|---:|
| Direct quote | 3 | 24 / 27 | 535, 484, 484 ms | 0/3 |
| Aggregate state and local arithmetic | 3 | 9 / 12 | 296, 414, 297 ms | 0/3 |

For the direct quote attempts, pinned head to latest observed completion head: +2, +2, +2 blocks. For aggregate: +1, +2, +1 blocks. These are differences in observed block number, not measured inclusion delays.

The aggregate trial measured acquisition durations **286.237, 292.831, 290.234 ms** and local arithmetic **1.923, 1.437, 1.210 ms** (n=3 each). Acquisition median **290.234 ms** versus arithmetic median **1.437 ms**. Complete attempt wall includes other work and does not equal the sum of these medians. Neither trial compared current actual all-in costs or submitted a transaction. No live inclusion, win probability, competitors' latency or profitable misses are measured.

## Historical V4 alternative: two snapshots, not a lifetime experiment

The distinct hookless alternative closing key is **not** the original published hooked route. Verified parent block 31,132,550 and event-end block 31,132,551 differ by two seconds in historical header timestamps. Conditional fee-adjusted forward infinitesimal factor above one: parent **0.8181298%**, event-end **0.2838847%**. Separate finite quote rows: **4/6** positive nominal gross at parent, **3/6** at event end.

These are two endpoint observations. They do not establish continuous positivity for two seconds, an opportunity's start/end, transaction-immediate prestate, whether any competing transaction closed the spread, or when these historical data were available to a live system. Acquisitions occurred much later. Actual persistence duration is null.

| Historical offline study | Requests | Wall elapsed | Per-request elapsed median / p95 | Finish-to-next-start minimum |
|---|---:|---:|---:|---:|
| Parent/event state | 43 | 31.638 s | 117 / 217 ms (n=43) | 550 ms (n=42) |
| 12 nominal three-leg rows | 45 | 33.242 s | 119 / 208 ms (n=45) | 549 ms (n=44) |

The 36 nominal quote calls alone measured 123.5 ms median / 208 ms p95 request elapsed (n=36). The twelve three-leg row spans measured 1,558.5 ms median / 1,668 ms p95 from first leg request start to third leg completion, including intentional inter-request pacing (n=12). Per-request elapsed includes transport and local processing; not a pure provider service time. Sequential research pacing was deliberately enforced to protect the authorized free read budget; it is not a proposed live latency path.

## Local arithmetic comparison

The separately verified V4 local parity/optimizer module replays initial and adjacent bitmap evidence, matching **36/36** nominal legs, **12/12** complete nominal rows and **21/21** separate local-fork swap comparisons within the fixed observed scope. In a fresh run here, 20 repeated complete optimizer sweeps (110 evaluations per run) had median **35.40 ms**, p95 **74.66 ms**, with identical answers. An earlier measured run was around 25 ms median; CPU times vary by host/load. The command reports its own measurement, not a fixed expected latency.

This is frozen-state CPU only. It excludes archive load, RPC, state synchronization, candidate freshness checks, live cost and loan availability, submission, builder/sequencer processing and settlement. It therefore cannot establish that the engine can win a live race merely because 35 ms is below a roughly 200 ms observed head interval. Local arithmetic is necessary but not sufficient.

## Future shadow acceptance (no submission)

Before a larger observational run, prospectively freeze one or more exact market/route families, provider allowance, sample interval and maximum read counts. Use the local engine only for authenticated state with explicit bitmap/fee/context coverage. The next useful experiment is bounded read-only shadow monitoring; no signing or transaction submission is part of this plan.

1. Record every retained head, scoped log, invalidation, snapshot block/hash, and monotonic arrival/processing markers. Keep raw notifications and failures for audit. Distinguish candidate state from changes outside available scope.
2. For each scheduled eligible event/head, record all stages: notification → invalidation → state available → local search → cost/loan data available → final observed-head check. Keep every attempted and unavailable row, including timeouts and unsupported or stale state. Measure p50/p95 per stage and end-to-end, with exact sample counts and skipped/failed reasons.
3. Report same-observed-head-at-decision, advanced/unknown-head counts and elapsed blocks, separately for each scope and freshness regime. Reject every stale or unqualified state; require zero such admissions. Do not claim these are inclusion estimates. A fast local quote without verified all-in cost and loan bounds remains a shadow observation.
4. For positive conditional/gross intervals only under a fixed predeclared model, record first and last observed qualifying head; evaluate every consecutive *eligible and covered* head until the condition disappears. Report interval censoring when sampling gaps, provider errors or scope exclusions occur. Never count unsampled or missing values as negative. Only then can a scope-specific observed persistence distribution be computed, which still would not be market-wide or execution profitability.
5. Compare no-lookahead shadow decisions against later independently scoped receipts only when causal sequence and relevant state can be established. Record unresolved competitors, missing traces and non-admitted economic models instead of guessing why a candidate disappeared. Predefine denominators and thresholds; do not pick windows after seeing positive output.

If future live evidence confirms end-to-end state sync frequently outruns head changes, focus on verified event-driven state caching, incremental invalidation and batched/parallel **read-only** acquisition with exact block and receipt semantics before increasing graph breadth. If it does not, the measured CPU benefit is not enough to establish a viable live path.

Market-wide opportunity lifetime, competitor participation or profitability, missed profitable opportunities, private order flow, inclusion probability, builder/sequencer acceptance, live end-to-end execution latency, and live net profit distribution are **unknown**. Inclusion requires separate direct evidence; do not invent it from observed cadence, archival positive nominal outputs or local fork settlement. No external trades were placed in this analysis.
