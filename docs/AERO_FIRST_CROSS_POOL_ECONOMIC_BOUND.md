# Actual-archive-derived conditional economics: initial cross-pool event

**Offline mathematical ceiling, not an actual quote or opportunity.** The [actual historical endpoint archive](AERO_FIRST_CROSS_POOL_STATE_ACTUAL.md) is the only market input. Its 63 read-only requests are complete and consumed; this pass obtained zero new chain observations, fees, trades or transactions. Both endpoints are stored block-end state, not transaction-local state.

## Result

The best case under the ordinary, zero-cost, zero-fee model is only **4.426365 USDC** of gross integer gain at E, despite a raw 27.8813-bps coordinate difference. This is a mathematical upper bound under explicitly stated assumptions, not a measured gross return or executable loan size. Real costs can only reduce this bound within that model. Actual fee, token and hook behavior are unresolved; the bound is not an absolute guarantee about actual protocol execution.

| Measurement / conditional calculation | P 77,556,266 | E 77,556,267 |
|---|---:|---:|
| Raw Basic-over-CL difference (bps; observed coordinates) | 27.3142647310 | 27.8812748600 |
| Maximum combined proportional loss for nonnegative continuous marginal product (bps) | 27.2398610534 | 27.8037544480 |
| Zero-fee ideal maximizing USDC principal (floor, USDC) | 3,113.046632 | 3,177.364375 |
| Zero-fee global gross integer ceiling (USDC) | 4.248629 | 4.426365 |
| Earliest possible CL tick boundary, USDC input | 9,518.336123 | 9,744.511506 |
| Ideal maximizing AERO principal (floor, AERO) | 7,152.045526363224474337 | 7,300.594910707564797364 |
| Zero-fee global gross integer ceiling (AERO) | 9.760982437590561641 | 10.170410501531247386 |
| Earliest possible boundary, AERO principal | 21,875.485976 | 22,397.927942 |

The AERO-denominated result is not a USDC conversion or profit. The reverse orientation has a coordinate product less than one even without fees within the ordinary monotone model.

## Proof and limits

In raw integer units, define Basic reserves X (AERO) and Y (USDC), CL sqrt price S, Q=2^96, active liquidity L, virtual reserves x=LQ/S, y=LS/Q. For the favorable roundtrip USDC→CL→AERO→Basic→USDC, the continuous fee-free return in the first possible tick interval is f(u)=g*u/(1+h*u), with g=Y*x/(X*y) and h=(X+x)/(X*y). For favorable AERO→Basic→USDC→CL→AERO, h=(Y+y)/(X*y) with the same g. No hook rebate, token fee/credit, extraneous balance donation, price-affecting side effect, partial input consumption, or unusual settlement is allowed in this model. CL marginal price must move monotonically in the ordinary direction; Basic must remain ordinary constant product. Standard tick-grid behavior and downward output rounding are assumptions, not independent source equivalence.

The module brackets the exact maximizer by the sign of (1+h*u)^2−g, using BigInt rational binary search, and certifies the smallest integer m that upper-bounds continuous excess with the discriminant of h*u²+(1+h*m−g)*u+m. It does not rely on floating-point price/fee decisions. Both optima occur before the earliest *possible* initialized tick (−284600), with exact TickMath boundary sqrt52381518747141538580330. At that boundary the upper marginal route product is Basic initial price divided by CL boundary price, <1 (P ~0.9964288223; E ~0.9963356372). In the assumed ordinary monotone model all subsequent ticks, even with unknown future positive liquidity, cannot increase the incremental gain. This is why the fee-free conditional ceiling does not require guessing the remaining depth. It does not establish actual tick-range liquidity for a finite executable quote.

The combined continuous proportional loss cutoff is exactly 10000*(g−1)/g, not 10000*(g−1). A Basic total fee floor of **28 bps** on every eligible AERO input would suffice to eliminate positive integer gains for both starting tokens *under the same assumptions*, even with zero CL fee. Basic's actual source floors the deduction: net input < (1−f)*gross+1 AERO wei. For USDC principal u the optimistic raw return < g*(1−f)*u+Y/X < u+1; integer output therefore ≤u. For AERO principal a, a positive integer return would require a<(g−1)/(1−g*(1−f)); at 28 bps this allows only fewer than 36 (P) or 142 (E) raw AERO units, too small for even one integer raw USDC intermediate unit. The math accounts for whole-unit fee rounding rather than silently treating it as continuous.

At a **different later block**, 77,557,033, [four exact Basic read-only contexts](AERO_SMALLEST_BUNDLE_COORDINATE_GAP_ACTUAL.md) observed 31 bps. This observation cannot be assigned to P/E. It suggests the cheapest next evidence gate, not a conclusion that P/E had this fee.

## Next actual decision

The [new 10-read E-only configuration scope](AERO_FIRST_CROSS_POOL_BASIC_FEE_FLOOR_SCOPE.md) would reuse verified same-hash identity and reserves, observe only the known Basic fee module code and fixed configuration getters, and verify a same-anchor conditional lower bound without fee dispatch, arbitrary caller/discount probing, CL hook, quote, fork or transaction. If matched source and both override-success/default-fallback branches show a floor at least 28 bps, this candidate can be withheld under the ordinary model before costly CL depth/fee studies. A lower/unknown bound is not positive evidence; then full source, fee, balance, token and settlement context remain necessary. The configuration scope is proposed, not approved or implemented. P is not covered. No further provider request is authorized by this report.

## Reproduce

```sh
node monitor/aero-first-cross-pool-economic-bound.mjs
node --test monitor/test/aero-first-cross-pool-economic-bound.test.mjs
```

The actual journal, scope, replay source and TickMath source hashes are pinned. Independent reviewers reproduced the equations, exact integer ceilings, monotone tail proof and fee-floor dust argument. The focused actual-archive regression passed; no full suite claim and no new external RPC, execution, profit or inclusion evidence. Existing admission gates remain unchanged and hard closed.
