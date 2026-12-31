# Historical V4 capacity: why positive marginal spread did not imply profit

**Offline replay only.** This report uses 43 actual historical state reads, 45 actual nominal quoter reads, and 17 actual oracle-reference reads. It analyzes the fixed forward hookless alternative `USDC → native ETH → USDT → USDC`; it is not the original published hooked route. The parent and event anchors are block 31132550 and 31132551 respectively, historical end-of-block states, not transaction-immediate prestates, not a trade opportunity available now. Reverse remains screened, not quoted. No new chain queries, no trade, no fee/loan/settlement or all-in cost claim.

Reproduce locally:

```sh
node --input-type=module -e 'import {buildCapacityCurve} from "./monitor/v4-capacity-curve.mjs"; console.log(JSON.stringify(buildCapacityCurve(),null,2))'
node --test monitor/test/v4-capacity-curve.test.mjs
```

The projector verifies all five digests (manifest and raw/compressed result/journal) of each of the three independently replayed archives before extracting twelve three-leg nominal rows and all 36 leg amounts, gas observations, initial sqrt prices, active liquidity and directional fee fields. Report references are the three manifest hashes: state `0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367`, quote `086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f`, cost `8adb3d3adbff8b61fbd5ad3387b27526552ae6995c5ed02d3d07262213fbe010`.

## Actual nominal size samples and conditional cost sensitivity

Every monetary result below is in USDC atomic units (1 USDC = 1,000,000 units) except the size column shown in USDC. The receipt reference is actual observed original transaction execution-gas product + L1 fee = 367,961,741,176 wei, converted with each historical Aave oracle pair and rounded upward to **977 USDC atomic units** at both heads. Unknown operator fee, payer association, new route execution cost and actual all-in profit remain unknown. Zero-financing and 5bps rounded-up financing are counterfactuals, not loan quotes or lender availability. Subtracting the original receipt subset is a useful sensitivity, not proof of actual cost or an upper/lower bound for this alternative.

| Head | Size (USDC) | Closing nominal USDC units | Gross units | 0bps minus receipt reference | 5bps minus receipt reference |
|---|---:|---:|---:|---:|---:|
| parent | 0.025 | 25189 | +189 | -788 | -801 |
| parent | 0.05 | 50352 | +352 | -625 | -650 |
| parent | 0.122875 | 123548 | +673 | -304 | -366 |
| parent | 0.25 | 250680 | +680 | -297 | -422 |
| parent | 0.5 | 498663 | -1337 | -2314 | -2564 |
| parent | 1 | 986701 | -13299 | -14276 | -14776 |
| event | 0.025 | 25055 | +55 | -922 | -935 |
| event | 0.05 | 50085 | +85 | -892 | -917 |
| event | 0.122875 | 122894 | +19 | -958 | -1020 |
| event | 0.25 | 249356 | -644 | -1621 | -1746 |
| event | 0.5 | 496033 | -3967 | -4944 | -5194 |
| event | 1 | 981527 | -18473 | -19450 | -19950 |

- 7/12 gross-positive nominal samples; zero of twelve covers even this original-receipt-subset sensitivity with zero or 5bps financing. None covers the separate illustrative $0.05 reserve either.
- Parent best observed gross is 680 units ($0.000680) at $0.25. At 5bps, best observed is instead $0.122875: +673 minus 62 = +611 units, then −977 = **−366 units**. Event best observed gross and both receipt-reference objectives are at $0.05: +85, −892 and −917 respectively.
- These are finite observed maxima. There is no interpolation, global/continuous optimum, or claim that a larger unsampled size cannot perform better.

## Identifying the shallow leg, without mistaking virtual balances for reserves

For single-leg raw atomic-unit input A, output B and initial sqrt price S/Q96 (Q96=2^96), the instantaneous fee-free directional output ratio r is S²/Q192 for currency0→currency1 or its reciprocal for currency1→currency0. For a hookless static pool the reviewed V4 combined directional fee is `f = p + l − floor(p*l/1e6)`, using the directional protocol pips p and LP pips l. Here observed protocol fee = 0, combined pips 500 / 200 / 20. The continuous fee-adjusted marginal reference M = A*r*(1−f/1e6). This is not a finite-size swap calculation: the actual integer fee per step and crossing path require complete tick evidence. We retain nominal B and exact rational fee-free reference, fee penalty, residual shortfall (M−B), normalized ppm = (M−B)*1e6/M, and fee-free total residual. Residual includes curvature, integer rounding, missing consumed-input knowledge and any unobserved crossing; it is not purely measured slippage. For whole-token prices apply explicit 6 / 18 / 6 / 6 decimals, not a float conversion.

The active-liquidity depth proxy is virtual input reserve L*Q96/S for currency0 in or L*S/Q96 for currency1 in. It is a local mathematical scale, **not pool holdings, tradable depth, complete tick liquidity or executable size**. Parent: USDC in ~4.8m virtual units; native ETH in ~0.017304 ETH; USDT in ~124.55m virtual units. The ETH/USDT leg has the largest fee-adjusted relative nominal residual **12/12** times; this is corroborated by the depth proxy rather than comparing incompatible raw L values.

| Head | Size USDC | Leg 1 shortfall ppm | Leg 2 shortfall ppm | Leg 3 shortfall ppm | Leg 2 input/virtual reserve ppm |
|---|---:|---:|---:|---:|---:|
| parent | 0.025 | 20.015 | 557.056 | 39.220 | 544.301 |
| parent | 0.05 | 0.010 | 1093.198 | 38.871 | 1088.623 |
| parent | 0.122875 | 4.606 | 2667.758 | 9.918 | 2675.279 |
| parent | 0.25 | 0.052 | 5412.926 | 4.025 | 5443.116 |
| parent | 0.5 | 0.104 | 10766.926 | 0.182 | 10886.232 |
| parent | 1 | 0.208 | 21305.195 | 0.603 | 21772.461 |
| event | 0.025 | 20.015 | 581.451 | 35.606 | 542.857 |
| event | 0.05 | 0.010 | 1100.385 | 35.267 | 1085.735 |
| event | 0.122875 | 4.606 | 2665.877 | 6.166 | 2668.182 |
| event | 0.25 | 0.052 | 5399.218 | 0.251 | 5428.675 |
| event | 0.5 | 0.104 | 10741.826 | 0.427 | 10857.350 |
| event | 1 | 0.208 | 21250.418 | 0.915 | 21714.697 |

Display values rounded to three decimals; code returns exact numerators and denominators. Leg 2's fee-free initial price decreased from ~2674.61 to ~2660.44 USDT/ETH across the two end-of-block anchors; forward conditional marginal surplus declined from 8181.298 ppm to 2838.847 ppm. This is not a proven event-causal effect or contemporaneously observable opportunity. Leg 2's own nominal Quoter gas estimate rises from roughly 36.9k to 42.3k at larger sizes; other two are fixed at 37,089 and 36,709. This is a simulation indicator, not actual execution gas or proof of tick crossing. The leg-2 adverse size response is ~0.54% at parent $0.25 and ~2.13% at parent $1; it consumes the apparent marginal spread even before financing and cost. Increasing principal magnifies that limitation.

## Bounded optimizer and next evidence

The offline finite search uses exact integer present sample outputs, no monotonicity/convexity assumption, no float, per-head separation, distinct unavailable/missing outcomes, explicit decision timestamp, and deterministic lowest-size tie-break. Oracle-derived sensitivity is not visible before its own acquisition finishes. Both anchors and coefficients were selected with hindsight: this is not a strategy backtest or live detection evidence.

For illustration, the candidate adaptive schedule brackets the best *observed* 5bps-plus-receipt-reference row, returns at most two midpoint proposals within observed neighboring sizes (configurable hard cap eight) and excludes already observed or attempted points. Parent 86,437 and 186,437 units, event 37,500 and 86,437. These are unobserved suggestions, not pending queries, price estimates or validated opportunities. Replaying more nearby tiny sizes is not currently a priority given the cost deficit; seek an independently qualified deeper alternative leg instead.

A future local exact calculation requires canonical same-head complete directional bitmap coverage through the requested price limit or bounded input, every initialized crossed tick liquidity-net value, source/runtime-qualified V4 exact-input signed amount and fee-step math, explicit directional limits, per-step rounding and overflow rules, and comparison against withheld nominal same-head quotes. Unknown/zero active liquidity, holes in bitmap/initialized-tick data, unverified hook or dynamic fee, and unresolved partial-fill semantics must fail closed. Existing V3 local arithmetic is not evidence of V4 parity. Review [archived V4 source provenance](V4_HOOKLESS_SOURCE_REFERENCE.md), including protocol fee library and differing V4 delta signs, before developing an independent V4 step engine. Until those prerequisites exist, the implemented local optimizer gate withholds local quotes and continuous optimum; no route eligibility, settlement or actual profit is inferred.

## Subsequent actual bitmap evidence and independent V4 model (2026-12-31)

The preceding report records the original 12 nominal samples and the then-open full tick/step gate. A new V4-specific amount engine and two bounded historical bitmap acquisitions now resolve the **traversed-interval** arithmetic for this exact finite forward sample and additional modeled sizes. They do not establish arbitrary direction, globally complete liquidity, live quote freshness, a global optimum, real fill or commercial readiness.

- Initial bitmap scope: 11/11 successful read-only requests, both historical headers reconciled. Both heads' initial directional word popcounts: C (native ETH/USDC) 191, A (native ETH/USDT) zero, B (USDC/USDT) eight. Manifest `740d66a9b3243c298bc25ca6b40098fa10383d8a3a1a43c84de0e3fd9f604132`. Whole-word liquidity-net acquisition cap was correctly withheld because 191 exceeds 32.
- Strict interval model uses every observed word's full bitmap but requires a validated liquidity-net row only when that initialized tick is actually reached (including the exact last input unit at a boundary). Unreached bits are never assigned a liquidity value. Missing adjacent word or reached initialized tick with no net evidence withholds the entire affected leg output; prior whole-word coverage mode is preserved.
- Initial replay reproduced 30/30 modeled nominal leg amounts, 9/12 routes; three rows withheld at ETH/USDT word −194 (parent $1, event $0.50 and $1). This is preserved as an exact separate replay mode.
- Adjacent scope: 7/7 successful read-only requests, exact same historical headers, **both ETH/USDT word −194 results genuinely zero**. Manifest `c1072f9fa881ded0e661a4b7a7f38df4a813231268cabb78ba667ba95e0f19e9`; compressed/raw result SHA-256 `b138a28e1ebfdb6d7436e67508d03e61d2d642568cfc2c9870b05be6267e4c28`, `15cb12a0490a11dc95ccecf7b936c64b3a409f39218b84bc7299208cc4427aed`; compressed/raw journal `6b094ec321388725dd87e71f95fb8b541835ed9bc844c2c27e502606543c9dc6`, `cb6a20172fc841d0d5ab062c0c7fd8810ee93ff9a0353de9842b8162f6f88128`.
- On exact pin/replay of those archives, all **36/36** nominal legs, **12/12** complete rows reproduced exactly, with exact model full input consumed and no initialized crossing. Separately, **21/21** actual local fork Swap logs from seven successful disposable fork cycles matched model input, output, ending sqrt price, tick, active liquidity and combined fee exactly. The fork measured no fee for its Morpho loan in that local scope, not a financing promise. All-in Base cost and live profit remain unknown. The five nominal-negative rows were not attempted on the local fork.

Only the Q96 tick indexing arithmetic is reused from the earlier local V3 implementation, after matching pinned official V4 TickMath bounds/rounding. V4 step amount accounting, directional fees, overflow fallback, signed tick traversal, price limits and zero-liquidity gap handling are independent. Exact archived SwapMath, SqrtPriceMath, ProtocolFeeLibrary, TickBitmap and TickMath files matched official core gitlink `e50237c43811bd9b526eff40f26772152a42daba`; archived Pool differed from the official file only in comments. Archived Manager source classification is match, not independently compiled exact_match. V4's final partial step assigns discounted input directly instead of V3's recomputed rounded invariant delta. Source-specific arithmetic tests include four official static test vectors, exact boundary missing-net refusal and adjacent word refusal. No complete global tick-liquidity claim follows from this limited interval.

### Bounded exact integer-size modeling

The dynamic search was prebounded to 10,000–1,000,000 USDC atomic units and up to 80 evaluations per head. A 23-point coarse grid followed by deterministic midpoint refinement around best evaluated gross, zero-financing gas scenario and five-bps gas scenario reports every attempt; no interpolation, convexity assumption, continuous or global optimum. Initial words alone gave 88/110 complete modeled sizes, 22 withheld. With the pinned adjacent observed words, 110/110 evaluated modeled sizes completed exactly; no further unknown word was reached. These new values are **arithmetic models validated against the finite actual historical samples**, not new external quoter observations or measured trade outcomes. Only seven exact original sizes possess measured local fork gas. For all modeled sizes, use a fixed illustrative 367,900 gas × same-head historical **execution base fee only**, converted at actual historical oracle prices with upward integer rounding (2,360 USDC micro-units parent and 2,346 event). This approximates the tested local harness's gas scale, but actual gas for other sizes, priority fee, L1 cost, operator fee, settlement, timing and all-in cost are not established.

| Anchor | Evaluations (all complete) | Gross-positive modeled | Best evaluated gross (USDC units) | Best zero-financing scenario | Best 5bps scenario |
|---|---:|---:|---|---|---|
| parent | 54 | 41 | +765 at $0.185937 | −1595 at $0.185937 | −1687 at $0.175000 |
| event | 56 | 38 | +91 at $0.065331 | −2255 at $0.065331 | −2286 at $0.043603 |

Zero of 110 modeled sizes covers the fixed base-execution-only scenario, even with hypothetical zero financing. The best modeled sizes are not among the seven locally measured settlement sizes. The modeled gross improvement from 680 to 765 micro-USDC does not change the economics. At actual observed parent and event snapshots 2 seconds apart, best nominal gross decreased from $0.000680 to $0.000085; the same $0.25 size went from +680 to −644 micro-USDC. This is a measured difference between two historical snapshots, not a causal assertion about an event, continuous opportunity persistence or a live reaction-time guarantee.

CPU-only benchmark of 20 repeated searches after archive loading: 110 evaluations/run, median 24.919 ms, p95 41.873 ms, identical outputs. Excludes archive load, RPC/state synchronization, event detection, network lookup, signing, execution, settlement and inclusion. It does not measure opportunity-to-trade latency.

Reproduce both separate scopes, tests and timing:

```sh
node monitor/v4-published-local-parity.mjs
node monitor/v4-published-local-parity.mjs --adjacent --benchmark
node --test monitor/test/v4-local-exact-step.test.mjs monitor/test/v4-published-local-parity.test.mjs
```

This strengthens the exact historical math evidence, but additional heads, directions and reached-tick cases still require independent observed bitmap/liquidity-net coverage and held-out parity. No state beyond the explicitly observed words is assumed. All candidate eligibility and execution decisions remain closed.
