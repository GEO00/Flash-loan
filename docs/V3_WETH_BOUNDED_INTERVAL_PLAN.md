# Corrected bounded historical WETH/USDC study — separate planned acquisition

The original [actual dense-word aggregate](V3_WETH_TWO_POOL_AGGREGATE_ACTUAL.md) stopped on two 2M-gas TickLens subcalls (250 and 256 initialized ticks). Preserve that failed observation. This separate corrective scope lowers phase-B query work, not safety or profitability standards.

The exact same historical anchor and five runtime byte witnesses remain fixed, as do the two directions and $10/$1,000 sizes. Phase A retains 20 exact getter responses. Phase B requires only five selected child calls: fee100 `tickBitmap`/`getPopulatedTicksInWord` for words −791 and −790, and one fee500 bitmap for word −80. The other seven phase-B children are omitted, including four TickLens enumerations; 5.5M nominal summed child gas, 10M outer gas (old 18M). No per-child gas cap is increased. This is justified by prior actual direct evidence for these four historical amounts; it is not a new holdout, and this specific word selection is not a live selector.

For the fee500 pool, the complete active bitmap establishes neighboring initialized ticks −202260 and −202250. The exact integer amount model refuses a quote that reaches either boundary, missing neighbors, unsupported rounding or unknown state. All four historical fee500 legs stay strictly between those limits, so no unknown liquidity-net terms are needed. The independent quoter's count of one on these negative same-tick quotes is separately reproduced using signed truncation semantics, not treated as an actual initialized boundary crossing. Fee100 retains complete known tick rows for the two necessary words and abstains beyond coverage. The new offline comparator exactly reproduces all four historical route rows and eight legs; all gross negative. Prior direct archive equality is not a new aggregate result.

The independent reviewed corrected runner freezes a separate window 23:10–23:40 UTC, ten exact read-only origins, 1,200 ms wait, 1,190 ms minimum, 12s timeout, 180s wall limit, 1MiB response, 12MiB journal and 16MiB result. Shared exclusive and permanent distinct attempt locks; no retry or fallback. All five runtime bytes, 20+5 child bytes and final reconstructed header must agree before the four historical arithmetic rows are emitted. Source restrictions, provider origin, no-live/settlement/eligibility flags and fixture labels remain explicit. This is not a live speed measurement, candidate admission or execution authorization.

Offline reproducibility:

```
node monitor/v3-weth-two-pool-interval-plan.mjs --plan
node --test monitor/test/v3-weth-two-pool-interval-plan.test.mjs monitor/test/v3-weth-two-pool-interval-runner.test.mjs
```

Five plan checks and seven runner checks passed independently. Actual acquisition pending at this checkpoint; fixture wrappers are not provider evidence.
