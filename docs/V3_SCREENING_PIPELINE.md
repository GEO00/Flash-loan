# Historical route-search efficiency experiment

Research only. This checkpoint does not place trades, establish a
current opportunity, or authorize a runtime dependency change. The
canonical registry, V1–V3 quote math, historical archives and review
lanes remain frozen. The primary motivation is avoiding repeated
parsing and doing less work before an independent current quote.

## Baseline and per-search preparation

An exploratory load of the 12 actual snapshots took about 2.2 seconds
(including original archive replay and decoding, not network), followed
by 67–93 ms for 20 loaded full V3 graph searches. Up to 680 initialized
ticks existed in a three-word snapshot. V3 validated/reparsed a pool
on each unique quote. V4 (historical profile only) creates a private
parsed closure once per search, retaining the same graph, integer
swap body, validator, budgets, reason codes and 304 retained rows.
All 204 locally quoted and 100 withheld rows match the prior frozen
V3 graph exactly, with 287 unique amount calls and 479 cache hits.
No cross-search or cross-head caching is introduced.

Predeclared alternated paired 40-run CPU measurement (5 warmups per
arm), identical graph validated outside each timed interval:

| Loaded full graph | Median | P95 |
|---|---:|---:|
| Frozen V3 | 77.605 ms | 140.217 ms |
| Prepared V4 | 20.935 ms | 29.228 ms |

All 80 timed graph computations were compared to the fixed expected
graph; this measures loaded CPU/wall time including per-search
preparation, excluding archive decoding, network, state synchronization,
or any execution. Preliminary timing disclosed before freeze. Full graph
digest f84abb078a9484c007c5462734aa65eb8023264cb0d8198ef35d962c6e7a06f5.
Declaration ac0b3304b21500a5adb165f1a7115321f8a318e9cd94251eaa73b33e45cca16b,
result 2e8e502aa7a431604862ae3670a9ddc30efdfa714baae929f7ff80db8a9189b6.
See v3-twelve-prepared-benchmark.mjs, fixed evidence and replay tests.

An independent AI review reproduced two flaws in the frozen
experimental V4 API: extra snapshot/observation arguments were silently
ignored by prepared quote closure, and repeated leg keys shared
mutable reason-code arrays. These do not change V3 parity or archived
amounts, but could cause stale-context or presentation integrity errors.
The new scoped wrapper `v3-reviewed-prepared-safe.mjs` refuses unexpected
arguments and requires matching pool and all four block fields, exposes
immutable copied provenance, and detaches per-leg reason arrays from
the graph cache. Existing V4 archived benchmark stays untouched; the
new full-safe graph is retimed in a distinct cohort below. The wrapper
does not establish provider origin, current state, or independent
same-hash receipt consistency when input attestations conflict.
The prepared quote handle is historical-only, and no runtime uses it.

## Conditional marginal-price ceiling

`V3_SPOT_BOUND_RESEARCH.md` details the integer proof: standard exact
input V3 price movement is adverse per direction, step fees round
against the trader, and distinct unchanged pools permit monotonic
composition of their initial marginal gross upper bounds. The bound
cannot establish obtainable amounts or liquidity. Under these explicit
conditions at the single historical scope:

| Retained cohort | Rows | Nonpositive conditional gross ceiling | Positive/inconclusive |
|---|---:|---:|---:|
| All planned | 304 | 266 | 38 |
| Direct quoted | 288 | 254 | 34 |
| Direct unavailable | 16 | 12 | 4 |
| Direct quoted but exact local withheld | 84 | 50 | 34 |

No conditional ceiling was withheld in this fixed cohort. All 341
distinct quoted legs, 288 directly complete routes and all local exact
rows were below or equal to their ceilings. Four directly unavailable
unique legs remain separately unavailable. Positive ceiling does not
prove positive actual output. Under incomplete evidence or mismatched
scope, no bound may silently substitute a value or gate a live route.

An additional frozen four-arm balanced CPU experiment measured the
cost of marginal bounds, including new per-search preparation:
32 timed rounds and 8 warmups, all 128 outputs individually matched.
V1 median 51.178 ms (p95 71.750), prepared bound V2 median 2.887 ms
(p95 8.555), full graph V3 98.264 (p95 248.993) and V4 22.069
(p95 30.027). This compares distinct work, not a scanner speedup.
All 304 bound rows and all 341 quoted plus four unavailable direct-leg
ceilings are identical. V2 prevalidates per pool, binds subsequent
calls to exact head, pool, metadata/state receipt identifiers,
and never caches across searches. Declaration
078946586ef0ffc136839f7f5fac27cab44f6c15d98e768e2ee8ffe364d494ef;
result 9584dc570dc7e07b9863e93a4cf3e26745b10a5b163018a37bfe9dba008b5f0b.

## Combined conditional screen, then exact local research

The experimental `v3-screened-research.mjs` pipeline consumes the
verified fixed bound projection. Nonpositive gross ceilings are
conditionally screened and carry explicit null returns; positive
or unavailable ceilings go to exact prepared-state calculation if
possible. Missing/unsupported state remains unavailable. No screened
row is a read-only quote, zero return, actual loss, or live exclusion.
All rows are retained; the original observed/direct denominator and
the earlier local parity remain untouched.

In the frozen scope, the initial V1 bound + screened search exploratory
run took ~51 ms loaded; therefore using the slow V1 before V4 was not
an improvement. The prepared V2 bound is used for the separate,
predeclared 40-pair experiment comparing the whole safe V4 graph with
conditional screening then exact local attempts. All 80 timed output
objects matched their own reference, not one another (different work).

| Loaded CPU experiment | Full safe graph | Screen then exact |
|---|---:|---:|
| Retained rows | 304 | 304 |
| Conditional screen only, null return | 0 | 266 |
| Exact local amount rows | 204 | 0 |
| Withheld rows | 100 | 38 |
| Distinct exact local amount computations | 287 | 2 |
| Median | 24.436 ms | 4.133 ms |
| P95 | 70.962 ms | 19.048 ms |

The 38 inconclusive routes all depend on sparse state and all remained
locally withheld; 34 already have a separate negative actual direct
return, and four direct observations are unavailable. No opportunity
or net result. 266 screened rows include 12 directly unavailable rows
(not actual observed losses). Full graph expected digest above;
screen digest 036820e561653f5d29684acf768bf266765faed3b743d48d234b94a27d030f0a.
Declaration ec61a1b645a76d759e1af15c2016805514c6e7c1965f24a049082293aa3b7e5b,
result 61286651ac948bafc9c24ba38a3443eac6f0580c1e82950f3abd539df27030db.
The 5.9× median comparison reduces amount work **in this one measured
loaded historical cohort**, not protocol latency or actual provider
requests, and cannot be generalized to other liquidity/price conditions.
Do not use it as proof of real-time viability.

## State acquisition implications

A frozen topology-only ±8 bitmap extension scope for the two sparse
Uni100 pools would require up to 94 origin reads (48.360 sec pacing
alone) and covers at most 4 of 38 missing leg endpoints, at most 12 of
84 affected direct-quoted route rows. These are optimistic necessary
conditions, not predicted parity, and the plan was not executed.
See V3_SPARSE_BITMAP_EXTENSION.md.

A separate exact historical spot-only experiment consumed three scoped
Swap logs at 77474370→77474371. Both terminal sqrt prices/ticks
match independently archived exact slot0 observations; following
empty block 77474372 has no independent post-state and both are
withheld. Derive a candidate spot-only pre/post inventory of 41 of 77
already observed origin rows (not measured savings or second acquisition).
Even 21 exact per-head reads at prior strict pacing imply ~10.4 sec
network pacing, still far slower than incoming blocks. See
V3_SPOT_OBSERVATION.md. A lightweight exact-head spot contract will
require independent metadata/price/source verification. The current
prepared bound's active-bitmap requirement must not be satisfied by
inventing a bitmap. Exact spot-only observations and bounds remain
separate until joined by a reviewed provenance contract and verified
scope with actual source comparisons.

## Reproducibility and next gate

```sh
node --test monitor/test/v3-reviewed-prepared-v4.test.mjs \
  monitor/test/v3-twelve-prepared-benchmark.test.mjs \
  monitor/test/v3-reviewed-prepared-safe.test.mjs \
  monitor/test/v3-spot-bound.test.mjs monitor/test/v3-spot-bound-replay.test.mjs \
  monitor/test/v3-spot-bound-prepared-v2.test.mjs \
  monitor/test/v3-spot-prepared-benchmark.test.mjs \
  monitor/test/v3-screened-research.test.mjs monitor/test/v3-screened-benchmark.test.mjs \
  monitor/test/v3-sparse-bitmap-extension.test.mjs monitor/test/v3-spot-observation.test.mjs
```

Archived measurement tests validate recorded hashes, row scope, numeric
parity and timing aggregation; they do not assert identical timing on
a different machine. The original source fingerprints remain frozen.
No positive actual market result, current borrowing, measured execution
gas, funds, signing, trade, state override, security certification or
runtime activation. The next high-value step is broader predeclared
liquid spot-state coverage over actual time variation and an event-driven
verified source contract, with strict age/independent quoter gates.
