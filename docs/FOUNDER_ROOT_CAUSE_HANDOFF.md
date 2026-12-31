# Founder root-cause investigation — engineering checkpoint

## Executive result

All **seven** previously gross-positive historical nominal rows now executed against the actual V4 Manager and Morpho contracts on isolated historical Base forks, with exact per-leg outputs and repayment verified. All **21/21** actual swap events and **36/36** nominal quote legs match independent exact integer V4 arithmetic. This is a substantial correctness milestone, not a profitable trading strategy. The seven are sizes of one alternate hookless path at two related snapshots, not seven independently realized live arbitrages.

Best observed gross is 680 micro-USDC ($0.000680) for 0.25 USDC. Local measured gas 367900 and historical base-fee-only reference 2360 micro-USDC imply loss 1680 micro-USDC before other costs. The bounded dynamic optimizer finds a slightly higher **modeled** gross 765 micro-USDC at 0.185937 USDC, still negative under the cost reference. The evidence points to liquidity capacity and competition timing, not a missing multiplication or financing fee. Do not optimize live execution of this route on gross alone.

## Founder acceptance matrix

| Directive | Verified result | Remaining boundary |
|---|---|---|
| 1. Actual contract execution | 7/7 local atomic flash cycles; 21/21 exact nominal outputs; zero measured Morpho premium; balance and snapshot restore verified. Local receipt hashes in [fork report](V4_LOCAL_FORK_BENCHMARK_ACTUAL.md). | No public/testnet trades or live funds. Five nonpositive nominal controls not run as flash cycles; expressly retained. |
| 2. Limiting pool | Fixed native ETH/USDT V4 fee200 spacing4 leg dominates 12/12 residuals; virtual active input scale ~0.017304 ETH. Raw fee-adjusted residual rises from ~557 ppm at 0.025 USDC to ~21305 ppm at 1 USDC (parent). | Virtual reserve is not actual pool balance; residual includes rounding, curvature and evidence limits. |
| 3. Gross/net size curves | Exact 12-row observed quote grid; seven actual local execution rows; per-leg data, historical base/priority/fee-model sensitivity and zero-financing scenario. [Capacity analysis](V4_HISTORICAL_CAPACITY_ANALYSIS.md), [cost analysis](V4_LOCAL_FORK_BENCHMARK_ACTUAL.md). | Unmeasured larger sizes have nominal/model output only, not actual gas. |
| 4. Exact dynamic sizing | V4 step arithmetic from pinned source, explicit directional fees/rounding/bitmap; complete traversed coverage for 36/36 historical legs and 21/21 actual events. 110/110 bounded search evaluations covered, no positive base-cost scenario, median ~25 ms CPU after state loaded. | No global integer optimum claim; hook/dynamic fee/unknown tick abstention. Other protocol math separate. |
| 5. Cost components | Actual local gas and debit; observed zero lender premium; exact historical currency oracle; base and historical priority sensitivity; 22 actual gas-price-oracle reference reads including L1 upper bound and operator getters. [Fee reference](V4_HISTORICAL_FEE_REFERENCE_ACTUAL.md). | 128 unsigned bytes is an assumption, not actual serialized size. Local receipt omitted fee split. Actual live submission, operator charge, all-in total unknown. |
| 6. Transaction-level reconstruction | Exact historical parent and event-end headers, two-second block separation. Original tx index 190; parent vs end are different contexts. | Pinned Anvil predates source-header replay fix; free archive endpoint lacks trace APIs; no exact immediate prestate certified. See [scope](ARB_HISTORICAL_BENCHMARK_SCOPE.md). |
| 7. Actual case dataset | Frozen 11 published examples, 45 actual reads and independent receipt replay; controls plus gross-associated patterns, signed-quote, custom token and hook blockers. | No verified market-wide per-transaction successful net dataset available from source releases. |
| 8. Recall/misses | 11/11 selected receipts observed; original-route economic reconstructions 0; separate alternate 12/12 quotes and 7/7 local executions. No fake recall. | True market-wide profitable opportunity denominator, inclusion and missed count unknown. |
| 9. Two/three/four legs | Generic bounded topology on 13 replay-verified pools: 18 two-leg, 78 three-leg, 24 four-leg; 96→120 paths (25% expansion). | All topology directions remain unquoted; no false liquidity/quote coverage. |
| 10. Persistence and competition | Parent/end snapshots 2 seconds apart; parent 0.25 gross +680 becomes event -644 micro-USDC, best gross across grid 680→85. Local CPU search and previous actual streams recorded separately. | Does not establish continuous persistence, causal attribution, provider completeness, actual inclusion probability or low-latency live strategy. |
| 11. False positives | Exact block/pool/source, integer units, complete input and tick evidence gates, signed delta reconciliation, deterministic size/cost cutoff, strict historical no-lookahead, bounded local-only fork, stale/unknown/unavailable separation. Regression suite and actual artifacts. | Production security, independent audit, current live performance and broader protocol parity not established. |

## Root cause and decisions

The limiting leg is native ETH/USDT in the fixed hookless V4 alternate. Active-liquidity scale and per-step impact extinguish most of the marginal advantage rapidly as input grows. The best measured gross only supports approximately 106,035 gas using historical base fee and price reference, versus actual safety-instrumented harness 367,900 gas — a 71% reduction before priority, L1, and other costs. Reducing validation just to hit this bound would not be acceptable. At the same two snapshots the model can evaluate 110 sizes quickly once exact state is known; the next meaningful speed work is acquisition and event-driven synchronization of **deeper** source-qualified markets, not repeated tiny-size scans.

### Next by impact

1. Use the exact per-protocol solver and deterministic bounded graph on deeper, active, source-qualified paths. Predeclare comparable liquidity/fee constraints and live read-only trigger windows; only nominate full-cost positive observations for independent isolated execution validation.
2. Extend fixed historical case dataset and true transaction-prefix reconstruction with reviewed tooling, known OP system/header handling, exact fee/receipt checks, and explicit unavailable denominators. Do not reuse third-party signed quotes or imply a whole-market recall.
3. Measure end-to-end real event/state acquisition, inference, quote and hypothetical decision latency, with staleness/coverage failure reasons, then paper-test over predeclared periods. Inclusion probability and external priority/submission costs require observed production-style evidence separate from actual trading; no live execution authorized.

## Reproduce

- node --test monitor/test/v4-published-cycle-actual.test.mjs monitor/test/v4-fork-cost-analysis.test.mjs monitor/test/v4-published-local-parity.test.mjs monitor/test/v4-historical-fee-reference-actual.test.mjs monitor/test/published-case-benchmark.test.mjs
- node monitor/v4-fork-cost-analysis.mjs
- node monitor/v4-published-local-parity.mjs --adjacent --benchmark
- node --test monitor/test/bounded-route-discovery.test.mjs
- Exact archived provider evidence and all local receipts/journals/audits are retained under docs/evidence/base-2026-12-31-v4-*. Failed local startup/receipt attempts preserved; subsequent corrected disposable fork isolated each row and restored the baseline. No raw external signed submission, no wallet keys, no production release.

### Timing evidence (actual archived streams)

See [historical latency and inclusion](HISTORICAL_LATENCY_AND_INCLUSION.md): V3 aggregate acquisition median 290.234 ms versus local computation median 1.437 ms; all six aggregate quote rows were already superseded by a newer observed head. Previous direct quote attempts were also superseded. Actual shock-stream and cross-family observed arrival cadence and coverage are reported separately; these are not independent provider completeness or market-wide event measurements. Historical V4 state/quote acquisition was deliberately paced (31.638 s for 43 reads; 33.242 s for 45 reads) and cannot establish live trading readiness. The model's 25 ms median CPU search excludes archive loading, network synchronization, transaction execution and inclusion. End-to-end live candidate freshness is still the priority.

Verification status at this checkpoint: initial full monitor run 1,371 passed, one existing mock transport fixture failed, four optional checks skipped. Independent controlled reproduction showed the mock generated inconsistent timestamps for an unchanged synthetic hash across a clock boundary; production correctly rejected it. Fixture-only deterministic timing fix and explicit mismatch test pass 3/3 in isolation; full rerun underway. Separate 71 local EVM tests, 16 legacy, 5 monitor, 9 Python and 4 latency checks passed. The actual historical forks/receipts/bitmap/fee acquisitions have independent archival verification; the mock suite is not profitability evidence. See REVIEW.md for final rerun status when available.

Completed verification: the full rerun after the fixture fix passed 1,376 monitor tests, zero failures, four optional skips. With 5 separate monitor, 71 local EVM, 16 legacy and 9 Python checks, 1,477 distinct checks passed. Four latency tests were included in the monitor rerun, not counted twice. This supersedes the earlier pending rerun paragraph, not the recorded first-run failure.

### Fixed non-cherry-picked historical receipt sample (separate follow-up)
[Actual census and controls](BASE_FIXED_RECEIPT_CENSUS_CONTROLS_ACTUAL.md): 31/31 exact reads, first ten original WSS heads (not selected on profits), all 10 receipt-content roots/blooms/gas/order recomputed, 389 receipts and 1303 logs. All eight directional scoped swap shapes are in separate successful transactions; zero meet the frozen multi-pool candidate rule. 369 nondeposit denominator (311 success/58 revert), 50 successful scoped-canonical-zero controls and 42 reverted controls selected deterministically. This strengthens a reproducible negative sample but does not establish earlier pool identities, transaction body commitments, full-market recall, or zero profitable market opportunities.

### Later transaction-level and historical fee-reference evidence

- [Conditional original V4 pool-event reconstruction](BASE_TRANSACTION_POOL_EVENT_RECONSTRUCTION.md): 2/2 original hookless legs match actual emitted event tuples and terminal pool observations using parent state; both conditional inverse starting-price intervals are singletons matching parent. Exact transaction prestate and hooked leg remain unverified.
- [Published flash-loan example08 actual fee reference](BASE_PUBLISHED_FLASH_FEE_REFERENCE_ACTUAL.md): historical receipt emits a 63,932 micro-USDC residual; nine additional real archive reads value execution plus L1 fee subset at 895 micro-USDC, leaving a 63,037 micro-USDC arithmetic difference. Operator/private cost, balance settlement, payer identity, feed freshness and signed quote access remain unknown; this is not our trade or an all-in profit claim.

### Deeper-market and latency follow-up

- [Actual retrospective event timing](WETH_EVENT_LATENCY_BUDGET_ACTUAL.md): 569 successor-bounded heads, 113 observed nonempty scoped heads, median remaining time after last retained log 190 ms. Prior distinct actual acquisition median 290.234 ms fits only 2/113 retrospectively; a shadow incremental approach is justified, not proven live. Bloom and last-log inference cannot prove source completeness.
- [Actual deeper-market aggregation](V3_WETH_TWO_POOL_AGGREGATE_ACTUAL.md): nine of ten origins returned, 20/32 child bytes atomically matched; two dense fee500 TickLens subcalls failed at configured gas cap. No final header or route, no retry. [Offline bounded coordinator](V3_WETH_SHADOW_COORDINATOR_OFFLINE.md) does not establish live state or amount admission.
- [Actual fee500 interior-step observation](V3_WETH_FEE500_INTRASTEP_ACTUAL.md) matches one historical event and terminal getter exactly under narrow conditional arithmetic; full adjacent bitmap data missing. [Separate offline amount-only profile](V3_WETH_AMOUNT_ONLY_PROFILE_OFFLINE.md) reproduces 4/4 historical direct route rows and 8/8 legs, all gross-negative. It does not bypass the failed actual aggregate or establish current data provenance.
