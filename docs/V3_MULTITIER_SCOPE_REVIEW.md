# Versioned V3 market scope expansion (research only)

Audit baseline: `2d0078ce6e0d10a44b7dd0ff559e16a469b28e99`. No existing V1 source or evidence changed by this work. `monitor/v3-market-scope.mjs` derives a fixed, non-pricing planning ledger from the complete V3 registration subset of the previous six-family historical observation; `monitor/v3-four-pool-quote.mjs` is a separate, fixed direct quote-only evidence collector. Neither is a trading system or grants scope authority to the existing live monitor.

## Existing evidence and candidate selection

The immutable `base-2026-12-30-six-family-result.json` (SHA-256 `cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701`) records Base block 77189766. All 24 Uniswap/Pancake V3 registry entries for native USDC, WETH and cbBTC were registered: 8 per pair (four standard tiers per venue), no discovery failures. Every one of the 8 WETH/USDC pools appears in at least one retained quoted leg. These retained leg occurrences can repeat; they are not independent read counts. Across all three pairs only 16/24 pools have a retained quoted leg. The full historical search was partial: 104 quote attempts, 14 failures, 32 quoted closures of 36 attempted, 10,240 possible all-family cycles, 8,816 unsearched and 1,388 blocked before closure. Registration does not establish liquidity, current state, executable behavior or complete coverage.

The first widened scope is **both venues' common 100/500 tiers**, selected by config rather than return. Native USDC 6 decimals, WETH 18 decimals, cbBTC 8 decimals in archived identity references. Reverify exact token decimals for all future historical blocks; no cross-asset raw unit comparison. 100 fee pips = 0.01%, 500 = 0.05%. The first-stage pools are:

| Venue | Fee pips | Pool address |
|---|---:|---|
| PancakeSwap V3 | 100 | `0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38` |
| Uniswap V3 | 100 | `0xb4cb800910b228ed3d0834cf79d697127bbb00e5` |
| PancakeSwap V3 | 500 | `0xb775272e537cc670c65dc852908ad47015244eaf` |
| Uniswap V3 | 500 | `0xd0b53d9277642d899df5c87a3966a349a798f224` |

The broader same-pair phase includes the remaining standard fee pips Uniswap 3000/10000 and Pancake 2500/10000. Explicitly do not treat differing tick spacing as interchangeable or infer it from fee. The fixed prior WETH 100-pip state records spacing 1; the review profile initially marks every other spacing unknown pending same-block direct `tickSpacing()` and factory fee/spacing verification where the deployed ABI is independently justified. The prior WETH state has a separate preflight pacing exception; its getter values only are context, not permission.

## Fixed route denominators

| Scope | Pools | Two-hop | Three-hop | Fixed principal sizes | Planned rows |
|---|---:|---:|---:|---|---:|
| WETH/USDC 100+500 both venues | 4 | 12 | 0 | $10 / $1000 | 24 |
| WETH/USDC all standard tiers | 8 | 56 | 0 | $10 / $1000 | 112 |
| WETH/cbBTC/USDC common tiers | 12 | 24 | 128 | $10 / $1000 | 304 |

Two-hop counts are ordered distinct-pool pairs. Three-hop counts include both token permutations; no pool repeated in a path, no repeated intermediate token. The planner explicitly lists stable ordered pool IDs, token orders and fees; no pricing, pruning on economics, or provider calls. Its future research batches of at most 64 rows are deterministic denominator slices, not an assertion that V1 can quote them. Each row begins `planned_not_quoted`. Beyond these scopes remains unknown/unsearched. Full three-pair, eight-pools-each coverage would be 1,136 paths / 2,272 rows at two sizes; do not silently truncate this into V1's 64-row cap.

## Architecture and migration gate

`v3-local-quote.mjs` (SHA-256 `8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b`) already implements parameterized fee arithmetic, precise Q96/Q128 and tick/bitmap traversal, but validates `fee === 100n`. `local-route-search.mjs` (SHA-256 `8d42554b9f07384a795f8feca492aa41c46fc491081588d5790a8f1df4d0e403`) independently refuses non-100 snapshots. Frozen holdouts bind these exact source bytes. Do not spoof fee=100, mutate these hashes unnoticed, or add a second active arithmetic implementation. The existing state delta is also 100-only and must not be repurposed as a general-tier event-state machine by changing its descriptor alone.

Recommended co-owned migration: freeze V1 exact bytes and explicitly redirect old replay/source-digest verification to those immutable artifact locations (compatibility tests prove unchanged historical report bytes); factor one shared active amount engine and graph traversal boundary, with versioned reviewed market profile and immutable source receipt binding. V2's fee and spacing policy comes from independently vetted same-block registry/identity/governance configuration, not arbitrary client input or the amount model. Old replay remains historical-only; only one active production/research pricing responsibility. Use the separate state-profile contract for acquisition provenance/ABI; the market scope here defines denominator and identity only, never duplicates bitmap math or validates raw receipt origin. Unknown coverage remains explicit, no inferred empty bitmap, no generic route approval or transaction path.

Tests before any widening: frozen V1 replay/old hashes, exact fixed scope and stable pool identity, fee500 and venue-specific high fee integer rounding at fee dust, negative-tick non-unit spacing floor versus counter truncation, zero and full crossing including exact boundary final tick, liquidity signed overflow/net and bitmap missing/duplicate/unaligned rows, precision 6→18→6 (and 6→8→18→6), unknown words and overflow abstention, incomplete first leg blocking closure, graph same-token cycle rejection, exact chained integer outputs; compare each actual QuoterV2 returned amount, square-root price, initialized count and input consumption independently. No local amount model predicts success of Pancake LM hooks or transaction execution.

## Future same-block state/quote validation

The pure profile holds prior known WETH blocks 77457376 (primary) and 77457375 (holdout), fixed independently of price. The separately authorized broader quote-only experiment uses event-selected historical block 77474371; it is **not** accepted by this profile's prior-block metadata gate. Its new direct quote declaration binds that exact block hash and topology separately.

For a future local non-100 validation, use the four-pool common-tier cohort at one exact block, first 77457376 then independently 77457375 with unchanged sizes/route orders. No sampling substitutions. Before quotes, an identity/spacing preflight reads chain, before/after pinned header, decimals, Aave fee, each pool registration, pool/lens code, factory/token0/token1/fee/tickSpacing/slot0/liquidity, Pancake LM address; add factory fee-spacing check when verified ABI supports it. Freeze ±1 bitmap-word scope centered on the observed compressed anchor tick; acquire independent full same-block state with direct bitmap and TickLens word responses; reject out-of-window/unknown state rather than seeking additional words after quote outcomes. Aggregate can be assessed later only against direct parity. Budget illustrative preflight ≤52 origin calls/block, full state ≤76, direct quote ≤44 including reserve fee/identity checks; a more detailed availability lane adds fixed declared reads. Always serial ≥520 ms wait and measured ≥500 ms gap if using the dedicated provider; no retries/fallback. Predeclare exact cap and call schedule for every real experiment.

For four pools and two sizes at each block there are 24 path-size rows, 8 unique initial quotes, 24 independent chained closure quotes (32 maximum; caching identical first-leg inputs only). The prior full registry enables later all-tier and triangle cohorts with explicit denominator batches, but not a generic dynamic-price promotion. Record each stage's completed/failed/unavailable/unsearched rows, provenance, code hashes (not source bytecode equivalence), units, gross quote, same-block Aave fee and availability reference separately from estimated gas; no actual economic claim or live execution. A positive gross quote alone is insufficient. No wallet, signing, spending or transaction authorization is involved in this evidence.

## Actual broader quote-only evidence (completed)

The separately frozen `base-2026-12-31-v3-four-pool-quote-declaration.json` (SHA-256 `1c9aa6894c35e2effbb47284b7ab10dbcf8e89caa5b745bc927af8dc57c52346`) pinned the independently event-selected block 77474371. It did not use the earlier profile's target-head gate, or choose pools or amounts from price results.

- 77/77 origin reads, including 32/32 unique direct quote calls, all 24/24 round trips. Canonical hash/parent/time recheck passed; total wall time 52.696 s; smallest recorded gap 519 ms (≥500 ms requirement, 520 ms requested timer).
- All four factory registrations, pool identities, fee pips, token precision and runtime code checks passed. Direct observed tick spacing **1 for both 100-pip pools and 10 for both 500-pip pools**; the 500 runtime code hashes are captured, not asserted source equivalence. This does not establish full state for 500-pip pools.
- Observed same-block Aave V3 fee reference 5 bps, reserve enabled and active, unpaused, reference minimum available liquidity 21,766,013.520072 USDC. The fee estimates are $0.005/$0.50 on the two sizes (conservative ceil); the $0.05 gas reserve is an explicit assumption, not measured. Availability is not execution or guaranteed funding.
- 0/24 gross-positive, 0/24 after assumed fee, 0/24 after assumed fee plus assumed reserve. Best $10 gross -0.002046 USDC (Uni100→Pancake100). Best $1000 gross -0.626362 USDC (Pancake100→Uni500), estimated after reference fee -1.126362, after reference fee plus assumed reserve -1.176362. These observed historical quote estimates do not establish profitability or its absence at other times.
- Strict independently acquired state at 77474371 supports exact 100-only local reconciliation: 4/4 rows, 8/8 leg amounts, final sqrt prices and Quoter tick counters, same full chained inputs. **20/24 direct rows contain 500-pip pools and remain outside local arithmetic validation.** No synthetic promotion, no local fee spoof, no additional RPC, no trading.

The direct result and JSONL journal are retained as deterministic gzip files with explicit raw size/hash and compressed size/hash. `readVerifiedEvidence()` replays exact requests/results without provider access; `verifyPinned100Comparison()` recomputes the independent state/quote subset. The 12 focused tests passed, including direct actual replay, scope tampering, unknown state, non-100 withholding, provenance/code mismatch and frozen V1 source hashes. The full project integration suite remains the integration lead's responsibility.

## Later measured 500-pip candidate (one fixed block only)

After the direct quote sample was frozen, independent exact state
acquisition for the two fee500 pools at block 77,474,371: 27 preflight
and 39 direct same-block state requests, strict observed minima
521/520 ms (>=500), both fee/spacing/runtime identities confirmed.
Frozen scope words [-81,-80,-79] per pool from preflight,
same-block state independently compared. No extra raw duplicate
archives. Reconciliation raw SHA
23436c84d80e2f13b5ce54eba35a82aaaaa4a79c7ef6779ed4193a09dc4fb675.
This establishes known scoped state observations, not all possible
liquidity, source equivalence or current fees.

Candidate V2 is restricted to these four exact reviewed pool IDs,
exact historical block, two token identities, fee100 spacing1 and
fee500 spacing10; preserve V1 source hashes as archival reference.
Shared TickMath imports from archived V1, identical amount-loop
body and integer rounding outside narrow fixed profile validation,
separate exact V2 route denominator that permits same-venue
different-tier paths. Independent synthetic vectors/tests frozen
before consuming fee500 state/quote holdout; no threshold tuning.
V1 remains the existing runtime; V2 a completely separate candidate
without any live or execution admission. Source-lock checks guard
arithmetic drift until an intentional shared engine migration.

Actual exact historical direct quoter comparison for all four
pools: 24/24 routes exact, 32/32 unique direct legs (16 fee100 and
16 fee500) exact raw amount, full input, final sqrt and initialized
crossing count. V1 repeats exactly on 16 fee100 legs. Zero mismatch
and zero abstention; 32 unique local calculations and 16 cache hits
across 48 route-leg occurrences. All 24 actual quotes gross-negative.
Frozen parity report SHA
dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66.
One fixed block, not time/general venue coverage or execution proof.
`npm run --silent v3:four-pool-v2-review` independently replays
direct and both strict state sources, exact arithmetic and graph.
