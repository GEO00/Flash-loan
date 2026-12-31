# System design: evidence-first Base arbitrage research

**Scope.** A functioning read-only research engine, not a trading bot ready to
deploy. The design is judged by correct end-to-end decisions and repeatable
observations, not by features or test counts. The original contracts and legacy
automation are preserved, but the active monitor package is a separate,
loopback-only, read-only boundary. No wallet, live execution, or paid provider
action is authorized. This audit covers the active pipeline and its transition
to local proof; it is not a full independent security audit of the legacy tree.

## System goal and operational constraints

- Find candidate paths dynamically among supported, independently registered
  pools, with exact raw token arithmetic and bounded search.
- Optimize size against observed pool state and real cost assumptions, not
  nominal price differences or a single fixed amount.
- Admit only coherent evidence: exact chain, block identity, ordered distinct
  pools, exact chained output/input, observed lender fee and liquidity,
  explicitly measured or conservative cost basis. Never derive opportunity
  status from a stale quote, missing value, assumed zero or a dashboard number.
- A positive estimate is a reason to evaluate a **disposable local** fork,
  not to transmit a transaction. All active result schemas remain non-executable.

Actual starting constraints: 144/144 frozen path-size holdout quotes were
gross-negative, all negative under estimated costs and even the zero-fee
counterfactual. A 40-head dedicated Alchemy sample measured 200 ms median
notification interval. Three event-triggered fixed-path observations took
535/484/484 ms, each superseded by two later heads. No profitable candidate
or sustained live scan has been established.

## Active subsystem map

| Layer | Current responsible code | Boundary and missing integration |
|---|---|---|
| Provider/transport | `scanner.mjs:createRpc`, bounded reads, canonical-head-sample, event-quote-freshness | Read-only exact calls, sanitized provider limits; bounded experiments, not continuous operation. |
| Canonical head/state | `canonical-invalidation.mjs`, `event-pool-state.mjs`, candidate-head-policy | Generation invalidates every old receipt; caller-attested registry reread required. Historical replay alone does not populate live cache. |
| Pool discovery/quotes | `venues/`, `market-matrix.mjs`, `triangle-market.mjs`, `triangle-search.mjs` | Fixed supported venue/asset registry, bounded actual route search and exact chaining; broad serial scans are too slow. |
| Sizing/research | `size-holdout.mjs`, `triangle-size-research.mjs` | Exact predeclared historical size comparisons; no extrapolation or new mining of the frozen holdout. |
| Net assessment | `candidate-gate.mjs`, `triangle-candidate-gate.mjs`, `loan-availability.mjs`, `costs.mjs` | Shared head policy; separate route schemas and partially separate cost references. No borrowed amount or execution gas inferred. |
| Replay | `fork-candidate.mjs`, local proof contracts/config | Local 31337 replay of supported two-leg historical matrix records only. Three-leg and event receipts not automatically compatible. |
| Surfaces | `server.mjs`, `history.mjs`, `public/`, operations read model | Loopback read-only; private static hosted progress. Historical and live observations remain distinct; never display transactions or P&L without actual settlement. |
| Legacy | `src/`, `services/`, `scripts/`, older frontends/contracts | Root npm legacy trading/deploy scripts disabled. Direct legacy entry points, dependencies, tests and contract permissions still need explicit quarantine and independent review; do not run them. |

### Target ingestion-to-decision boundary

```text
Authorized read-only provider
      ↓ exact canonical identity / generation / observed timestamp
Verified pool registry + exact block-pinned quote receipts
      ↓ bounded dynamic path and size search (raw units only)
Evidence consistency + shared head freshness
      ↓ observed fee, loan availability, explicit gas/margin basis
Withheld / unavailable / superseded / nonpositive / positive estimate only
      ↓ supported historical candidate + exact identity / admissibility
Isolated local atomic replay and measured execution evidence
      ↓ no actual trade connection
Archive / history / operator projection
```

The head interval is not the quote TTL. Same latest **observed** head means
the final observed number, hash and timestamp match; it is not a finality
or execution guarantee. If any newer head arrived, reject live assessment
even when both headers share the same integer-second timestamp. A
superseded observation may retain an archival quote with its original source,
but cannot retain a current positive candidate label. Missing, contradictory
or regressed data is unavailable, not a fresher estimate. A valid historical
quote is useful even when the current head is newer, with archival semantics.

## Reproduced architecture defect and correction

The two-leg candidate gate originally checked wall-clock freshness alone;
the triangle gate checked final head identity. The two-leg matrix classified
against its starting head before the final pinned-number check. The basic
scanner similarly checked only its pinned block and labeled supplied-cost
arithmetic as a positive estimate, even though actual borrowing availability
was unknown. This is unsafe as a system design: Base can move five heads
within one timestamp second. Direct regression reproduced a timestamp-fresh
positive estimate despite absent or advanced completion head. Three matrix
regressions and three scanner/API regressions reproduced the same boundary
failure. All inputs were synthetic regression fixtures; the actual event
archive independently substantiates the same-second supersession risk.

Corrections: both gates now use one `candidateHeadRejection` implementation.
Live matrix reserves two final checks, defers classification, compares the
final latest head and withholds any superseded result. In the basic
scanner, final height, hash and timestamp are verified and carried through
HTTP, history, and the rendered view. Arithmetic using supplied costs stays
a non-executable what-if, never a current candidate. Old history lacking
completion proof remains readable as legacy/unverified. No historical
holdout receipt or original denominator was rewritten.

## Priorities and measurable integration gates

| Order | Deliverable | Acceptance and stop condition |
|---|---|---|
| P0 | Same head policy across supported entry points | Equal-second next head withheld; absent, conflicting and regressed heads rejected; historical replay unchanged; no positive live label in API/history/UI. |
| P0 | Isolated monitor dependency closure | Fresh monitor-only install (no root legacy packages) can import and exercise WS and HTTP research entry points. Lock explicit and npm registry audit disclosed, not security certification. |
| P1 | Versioned normalized route evidence envelope | Exact ordered path, pool/venue/fee context, block hash/height, source receipt, integer amounts, current observed head, lender availability and cost basis. Reject different blocks, unknown fields and unsupported routes rather than silently converting. Compare actual historical receipt data through both path lengths. |
| P1 | Reduce read round trips | First demonstrate a single-call research quote lens or local state quote arithmetic matches existing actual pinned receipts exactly; then predeclare bounded live timing experiment. No deployment, arbitrary target or clearance from elapsed time alone. If slower or inaccurate, reject instead of expanding it. |
| P1 | One event-triggered dynamic search path | Integrate canonical generation token, block-pinned receipt cache, supported dynamic search and shared gate. One bounded in-flight attempt; no queue of obsolete heads. On each newer head invalidate every old ticket. Match actual receipts, measure same-head completion, stale rate, and failures. |
| P2 | Cost-aware sizing and execution feasibility | Evaluate exact same-path multiple sizes only, current same-block lender and fee evidence incl Base data/operator costs. Use a separate local proof for each supported route/lender type; unsupported route is explicitly blocked. |
| P2 | Operator visibility | Same projection of decision/reason/evidence across CLI, history, local API and private dashboard. Zero actual trades, no inferred profit/security/AI accuracy. |
| P3 | Commercial readiness | Sustained out-of-sample paper observations, independent smart-contract and operations/security reviews, budget/risk authorization. Gate remains closed until real economic and execution evidence exists. |

These steps should advance in dependency order. A faster quote is not useful
if it bypasses the same identity and cost checks; additional venues or assets
are justified by measured opportunity coverage, not a desire for bigger
search counts. Existing historical observations are immutable, not new
training labels. Local replay does not prove successful mainnet execution.

### Actual coherent scanner evidence

After the fixes, a one-off predeclared dedicated Base read-only scanner run
at 00:59 UTC pinned 77,441,962 and observed completion head 77,441,968.
Both $1,000 fixed WETH paths were quoted, gross -8.104183 and -9.422673 USDC,
and after supplied 5 bps fee and $0.05 gas hypotheses -8.654183 and -9.972673
USDC. Both were marked superseded, borrowing availability unverified,
and explicitly non-executable. No raw RPC journal for this older scanner
entry point; archive is the actual CLI output, not an independent receipt
replay. Regression persists the same report into an isolated history file
and confirms its superseded status survives reopening.

Declaration SHA256 `7329a6add642c4e6fecf9f3056d1bae1b88394d2989141670ed8a246c2654b82`;
actual scanner archive SHA256 `1e573bad8e4042f2d988827ade3008a43e0e24a47a65ec4032b77739cd78c80f`,
in `docs/evidence/base-2026-12-31-scanner-coherence-{declaration,result}.json`.

### Dependency boundary verification

The isolated monitor used to declare only ethers despite its newer transport
importing ws and https-proxy-agent. Corrected direct dependencies and the
lock after reproducing an isolated import failure. The registry audit also
reported two high entries for ethers' nested ws 8.23.1 (the same underlying
WebSocket advisories), so pinned a narrow ethers 6.18.0 → ws 8.23.4 override
in both package manifests and regenerated locks. An isolated clean monitor
install resolved all three active libraries from its own node_modules,
36/36 targeted tests passed, and `npm audit --package-lock-only` reported
zero entries at this check. A separate fresh root install resolved ethers'
ws to 8.23.4 and preserved all unrelated lock entries. Root/legacy audit still
reports 78 vulnerability entries: 13 low, 16 moderate, 41 high, 8 critical.
This is not a security certification; legacy production release stays blocked.

### Versioned archive-to-gate boundary (first P1 integration)

`monitor/route-evidence.mjs` is the internal v1 envelope for two- and
three-leg route evidence: source archive digest and indexes, original mode,
verified block and final observed head, ordered raw integer legs, exact
descriptor/factory identity, deterministic registry scope digest, observed
loan fee/reference, explicit gas reserve, loan availability (unknown when
missing), and existing gate assessment. No local replay authorization is
granted by the envelope. SHA-bound archive adapters independently validate
the source and replay available raw receipts; the common helper cannot
authenticate a caller-provided archive or pool registry by itself, and
is not a public arbitrary-input endpoint. Stale live remains live-mode
withheld; raw observed amounts can still be archived without showing a
current estimated net. Source-local counts and original assessment mismatch
flags are retained.

The new local read-only `GET /api/route-evidence-review` and
`npm run --silent routes:evidence` expose fixed projections only, no
caller path, route, endpoint, signer, transaction or write. All three
fixed holdout archives (144 rows) and four triangle archive lanes
(59,22,21,32 raw quoted rows, including overlap) normalize through the
existing gates without a positive assessment. The 22 archived/current
assessment mismatches remain explicit. Three actual event attempts replay
all 24 raw receipts through the same envelope, each live-mode withheld
by newer observed head with no current estimated net. This is a verified
offline interoperation layer, not a live dynamic event scanner or local
replay admission. Next connect the real state acquisition/generation
boundary and bounded dynamic search using the same evidence projection.
See [quote latency design](QUOTE_LATENCY_DESIGN.md) for the measured
bottleneck and reason to prefer exact local state research over an
undocumented provider state override.

### First actual exact-state arithmetic feasibility

The fixed V3 state acquisition and local quote model now reproduce 6/6
actual historical legs (the same three event-attempt blocks) exactly in
raw amount, final sqrt price and initialized tick endpoint count. The
verified 103-read historical snapshot acquisition took 67.874 s at
conservative pacing. The 90-run local two-leg CPU-only benchmark had
234 μs median and 655 μs p95. These are different denominators and stages,
not evidence that the bot can trade within a 200 ms head window. Next
measure safe state acquisition aggregation and canonical invalidation.
Details, hashes, limitations and explicit gates are in
[QUOTE_LATENCY_DESIGN.md](QUOTE_LATENCY_DESIGN.md).

### New measured state acquisition boundary

A fixed 28-getter deployed interface multicall reduced the three
historical cohort's 103 raw state requests to 13 origin requests;
84/84 actual getter result bytes match. A separate size/direction
holdout established 5/7 new complete paths, two explicit abstentions
(unknown bitmap) and no arithmetic mismatch; actual initialized
crossing parity was observed. New bounded local route graph discovers
both ordered pool paths from exact snapshots; complete local amount
rows have unknown current quoter/loan/gas and no candidate eligibility.

The subsequent actual live aggregate trial collected 3/3 exact state
batches in 12 total origin requests including controls; all six local
two-order route rows were superseded (296–414 ms completion).
Current live admission remains closed. The next design stage is
incremental canonical state delta and independent state reconciliation,
not less rigorous freshness or a broader expensive scan. See
`QUOTE_LATENCY_DESIGN.md` for all sample limitations and exact archives.

### State synchronization research boundary

The V3 delta projector consumes a verified-source envelope but outputs
a prediction, not a current tradable state. A fixed five-block historical
log cohort yielded five empty responses; replay matched covered fields at
four independently acquired pool checkpoints. This validates only empty
event reconciliation. Actual nonempty transition parity remains required;
synthetic event tests do not satisfy that gate. Retain independent
snapshot anchors and withhold on uncovered or unsupported transitions.
Do not feed predicted amounts into the candidate gate.

### Header-bloom hint, not a state authority

Reconstruct the fixed known header encoding and bind the bloom to
the expected observed block hash. Negative address membership can
identify blocks needing no additional address-log query in a
counterfactual read-only scheduler. Positive membership may be a
false positive; never treat it as a complete event receipt. Keep the
current admission gate independent: canonical observation identity,
provider gaps, unknown event/contract semantics and independently
verified state anchors remain decisive. Hash binding is not consensus
validation and missing logs do not prove unchanged pool state.
Across two actual stablecoin cohorts, 42/42 header responses matched
their recorded hashes and 21/21 blocks excluded both watched addresses
and returned empty scoped receipts. No live log reads were avoided.
The next measured lane uses a separately declared WETH/native USDC
pair and retains all historical observations separately.

### First observed changing-pool delta (separate WETH research profile)

One predeclared WETH/native USDC historical cohort had 23 actual scoped
logs in 12/16 blocks. The first observed Pancake Swap crossed an
initialized tick and the numerical projection matched covered fields
of both independently acquired pre/post pools; a 499 ms preflight
gap fails the strict 500 ms acquisition contract and is explicitly
retained, so cohort qualification is withheld. Hash-bound header
negative/possible memberships also agreed with all returned logs in
this cohort. Keep research profiles fixed and immutable; consolidate
reusable state decoders and transports only with equivalent replay,
not by weakening source, fee, token or scope constraints.

Eight exact WETH historical path/size/block rows match local graph
arithmetic (16/16 direct quote legs); every observed gross spread
is negative. This is a useful non-stable-pair widening of the amount
engine, not a new current execution path. Current quote, fees, loan
availability, security review, independent event completeness and
strict state acquisition remain gates. Next measurement: bounded
head + address-log stream on a separately declared active scope,
with hash reconstruction and raw notification timing, explicit
unknown/gap states, independent pre/post state/quote reconciliation,
and no candidate promotion from a mere projected state.

### Scoped live notifications and deterministic profile validation

A dedicated WETH two-pool dual subscription returned 12 scoped logs
across six contiguous selected heads; independently querying the same
historical block hashes reproduced all 12 payloads across all six blocks
(same provider, not consensus proof). Log receipt offsets 2–8 ms after
matching header receipt show the local trigger can be timely in this
sample, not end-to-end fresh state or execution. Four logs during the
unsubscribe interval were retained. The bounded coordinator buffers
out-of-order hints, treats exact duplicates idempotently, withholds
receipt completeness until a separate exact lookup, and clears on
reorg/gap/removal/transport loss/capacity failure. Use independent
same-hash snapshots before covered-field state comparison. No use
of stream-only data as admission. See `V3_STATE_PROFILE_V2.md` for
a pure reviewed profile/schedule contract reconstructing 207 actual
historical reads without duplicating arithmetic or pretending a
caller-supplied registry is trusted; propagates strict upstream
pacing failure. No new live trading dependency.

The first nonempty block's three ordered live-received historical
events also matched independently rechecked before/after covered fields
for both pools under a new strict 520 ms preflight/state pacing cohort.
Local projection plus four loaded-state route estimates took 5.337 ms
median, 15.471 ms p95 across 60 repetitions; this is a CPU-only
replay of exact historical receipts and not a live freshness
measurement. Separate actual quoter checks and current loan/cost
and final-head gates remain required. A general production state
feed is not demonstrated.

Widened protocol scope must not mutate V1 frozen arithmetic: pure
reviewed topology ledger derives 24 historical registrations and
fixed ordered route sets, without pricing or caller-created markets.
A four-pool direct research pass at the first nonempty dual head
completed 24/24 routes; 100-only local state/quote parity 4/4 routes
and 8/8 legs, all 20 non100 rows locally unvalidated. All 24 direct
quotes gross-negative before costs. A separate versioned reviewed
500-pip engine can be experimentally compared only with verified
independently captured state and the immutable direct observations.

A versioned four-pool candidate subsequently matched all 24 direct
historical routes at the same block, including sixteen fee500
independent quote legs. Strict same-block raw state capture was
66 reads; frozen fee500 bitmap scope, existing fee100 reference.
V2 imports immutable V1 TickMath and uses the same amount loop
outside stricter reviewed identity/fee/spacing; byte-diff tests
protect the shared algorithm. Keep V1 artifact compatibility and
V2 isolated from live admission. Before production consolidation,
prove historical replay equivalence and isolate immutable artifacts
from the one shared active implementation. Do not elevate one
sample's local arithmetic parity to a validated current quote,
guaranteed liquidity, or a commercial trading engine.

### Reviewed runtime dependency guard

The new static check (see RUNTIME_BOUNDARIES.md) preserves five
entrypoint module boundaries independently of research growth;
new experimental route models and acquisition plans cannot become
transitive runtime pricing dependencies silently. Build now checks all
monitor JavaScript source/test files dynamically rather than relying
on an ever-growing manual syntax list. This guards design consistency,
not security certification; actual runtime and test behavior remains
the primary verification.

The twelve-pool, three-token direct-quote acquisition now accounts
for all 304 predeclared ordered rows at the same historical event
head, with 288 measured quotes and 16 dependency-blocked price-limit
unavailable rows. No hidden pruning or treating unknown as zero.
Prior exact-hash quote seeds are reused only after revalidating fixed
same-head identities and original receipt keys. All actual gross
quoted routes are negative. Broader local candidate remains isolated
and requires independently observed eight additional pool states
and strict exact row/leg comparisons.

The separately acquired bitmap-limited twelve-pool candidate matches
204 historical rows and explicitly withholds 100 (including 16 also
unavailable on the direct path), with zero compared-quote mismatch.
Its 303/341 distinct exact actual leg comparisons are not full-state
coverage. Unknown words remain unknown. The five-pool cross-family
cohort also obtained 20/20 historical direct quotes, all gross
negative. Its new-Aero formula observations are a narrow local
comparison, not authorization to integrate mixed live routes.

### Separate conditional-screening research pipeline

The fixed historical prepared V4 amount engine removes repeated parsing
without touching the frozen V3 price math or changing 304-row graph
outputs. Independent review found stale-context argument acceptance
and shared mutable reason arrays; the subsequent scoped wrapper
requires exact pool/block context and detaches cached presentation
reasons. Prepared closures are per-search, not global. The conditional
marginal bound is a different research operation, not an amount
quote: 266/304 gross ceilings nonpositive, 38 inconclusive; V2
prepares the starting price/fee ratio once and binds exact receipt
identities. The combined screen retains null returns and all path IDs,
and runs amount math on non-screened paths only. Under the measured
single historical cohort this reduces distinct exact local amount
computations from 287 to two, loaded CPU from 24.436 to 4.133 ms
median; different workload, no network savings or live eligibility.
Do not move research modules into live runtime without verified
current source and guard semantics. The spot-only event terminal
research and active-bitmap-bound intake are intentionally distinct;
joining them requires a reviewed exact-source observation contract
without fabricated state. See V3_SCREENING_PIPELINE.md.

### Versioned spot-only evidence intake

The fixed historical spot-only V3 research adapter reconstructs 12 exact
raw slot0 getter receipts from independently replayed historical sources and
regenerates all 304 previously sealed conditional route bounds, without
accepting bitmap or liquidity fields. It does not widen the fixed scope.
Its prepared per-pool closure binds expected head, pool and metadata/state/
slot0 receipt digests. The separate pure arithmetic API accepts caller
attestation, so its syntactically valid inputs are not a provenance proof:
an independent mutation test demonstrates a fabricated same-head price
with valid ABI/digest is still conditional and never eligible. Only
independently replayed pinned archives can establish actual historical
observations. The complete source module remains outside all five existing
runtime boundary closures. Never use caller-supplied attestation in admission.

Historical spot aggregate planning separates exact getter bytes from full
liquidity and explicitly marks decoded-only fields unverified. The older
actual same-head stable-pool aggregate independently matched 48 of 48
selected spot getter bytes across three heads, but did not independently
re-observe each pool runtime; the smaller proposed calls were not emitted.
The cost ceiling experiment replays the original pinned source and applies
the historical loan fee and explicitly assumed gas budget as scenario
arithmetic. Generic gross ceiling evidence is not weakened by pretending
an assumed budget is a measured cost floor. See V3_COST_CEILING_RESEARCH.md,
V3_SPOT_ONLY_BOUND_V3.md, V3_SPOT_AGGREGATE_PLAN.md and the separate
predeclared V3_TEMPORAL_CANDIDATE_POLICY.md.

The separately sealed actual temporal aggregation uses 64 origin reads,
264 exact-hash child getters, 45 runtime code checks and canonical header
reconstruction across three previously determined chronological heads.
Only the middle head has independently matched raw direct getter results
(88/88). Two outer heads remain aggregate-only. The subsequent no-arguments
pinned temporal screen independently replays exact child and runtime
receipt associations and retains 912 conditional route-size results,
821 nonpositive gross and 91 inconclusive. This is neither amount quoting
nor production admission. A predeclared candidate-selection policy preserves
the full denominator and requires independent direct historical quote
evidence before any hypothetical net result. The observed 51.786-second
capture is not competitive on live 200 ms block cadence.

The follow-up direct research cohort applies the frozen candidate policy
to all 53 gross-positive inconclusive bound rows at the two new heads;
87 actual origin reads with exact chained input/cache, canonical recheck
and quoter fingerprints. Of these rows, 47 were directly quoted and six
unavailable, none gross positive, and zero conditional bound violations.
The 555 conditional exclusions and prior middle-head results remain
separate. Do not promote an optimistic positive ceiling to a quote or
economically actionable result. See V3_TEMPORAL_DIRECT_FOLLOWUP.md.

The predeclared newer Aero registry cohort separates factory lookup
identity from metadata, liquidity, fee/hook semantics and execution
admission. On one exact historical head, all 45 Basic/CL lookup slots
at seven enabled CL spacings were accounted for, 14 nonzero and 31 zero
returns, with 59 actual origin requests. No pool runtime or quote was
verified from registry lookup alone. Preserve the old quote graph and
avoid applying standard V3 ceiling math to dynamic/hooked CL pools.
A separate historical structural ledger reconciles 1,400 source row
occurrences across six pinned actual research archives into 1,066
distinct route-size-head keys. Only 457 have consistent numeric direct
observations; none gross-positive. It preserves 58 direct-unavailable
and 551 conditional-only keys; no source-context equivalence, current
market or execution permission follows.

A separate identity-only Basic Stage B lane binds the 4 nonzero lookup
addresses and 6 zero slots from the exact Stage A archive, then observes
89 fixed exact-hash chain, code, membership, configuration, token
scale, reserve/metadata, and token balance receipts. Two Basic states
are empty or dust; two volatile ones have sizable historical balances,
which still do not establish executable depth. Raw override zero,
factory default and max are not the effective caller-specific loan or
swap cost. No quote or runtime promotion from this evidence alone.

The newer volatile cbBTC lane is a separate conditional non-atomic
direct-view cohort, not a promotion into active pricing. For all
16 fixed route-size rows, 143 real origin requests validated
historical code/identity, 16 standard V3 quote views, and ten
amount-specific Aero fee/output contexts (three fee and three
output views each). All exact tested Aero whole-unit fee-first
comparisons matched; all 16 conditional round trips were gross
negative. This is neither independent observed token consumption
nor atomic transaction. The exact 48-row historical shock quote
follow-up likewise reconciles all 24 before/after route-size pairs
but has zero positive returns under every observed scenario.
Maintain separate proof of data quality, price observation, costs,
actual input consumption, and admission; no live trading here.
