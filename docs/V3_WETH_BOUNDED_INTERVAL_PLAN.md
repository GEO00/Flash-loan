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

## Actual corrected historical acquisition, 23:10 UTC

The independently reviewed distinct scope completed **10/10 origins** from 2026-12-31 23:10:08.131 to 23:10:22.640 UTC. All five runtime bytes and **25/25 child return bytes** matched, with exact final historical header recheck. The model reproduced four of four direct historical route rows and eight of eight legs, at the same fixed block, and all four gross results remained negative. The result is historical state acquisition and price arithmetic parity, not a new opportunity or contract execution.

| Amount raw micro-USDC | Returned raw micro-USDC | Gross raw micro-USDC |
|---:|---:|---:|
| 10000000 | 9995039 | -4961 |
| 10000000 | 9992770 | -7230 |
| 1000000000 | 998556349 | -1443651 |
| 1000000000 | 998330185 | -1669815 |

The corrected actual five phase-B subcalls reported 5,643; 283,121; 3,143; 258,890; and 5,645 gas units, totaling 556,442 versus the failed old 12-child wrapper's reported 6,320,892 (includes two failures). Return bytes dropped from 21,184 to 5,152. These are provider-reported subcall / response comparisons, not measured transaction gas or a proven end-to-end live speed improvement. One historical phase-B request took 299ms versus the earlier failed request's 546ms; individual samples are not a controlled latency benchmark, and the deliberate 1.2s pacing makes total run duration inapplicable to live search. The older failed evidence remains unchanged. This validates the narrower historical query approach; future real-time selection must derive words and allowable movement from currently observed state, not the known historical outputs.

Frozen actual archive digests:

- Result gzip `91b0224a93fb5fed701480f00c90a62cb01bca3e8580fa00576c8c8faf3c2200`, raw `0c5ff32bd3f777e04fcfd6ca271021e8e4b7d3dcd6ba03ccd50fbc5ecd35a3c4`
- Journal gzip `7ce5297850aa6ba7755d6f99ea66eb10c6d3b922e85527a0807e23018c2a78cd`, raw `025e4434c0cf753414f711fe0daa4e92720c82d1d34baa387715fe0c7904caea`
- Actual archive reader separately replays exact immutable raw result and journal and refuses fixture archives. To avoid writing into the evidence directory, decompress exact gzip files to temporary files and pass their raw digest to `readVerifiedActual` in `monitor/v3-weth-two-pool-interval-runner.mjs`. The actual archive test repeats these assertions without any provider access.

Full monitor suite on this checkpoint before the actual study: 1,444 passing, 0 failed, 4 skipped (372.651s). The source-specific corrected plan/runner checks were independently run separately; do not count them twice if present in the suite.

Verification addendum: the 1,444-pass full monitor log did not contain any of the 17 later test names from the corrected plan (5), corrected runner (7), actual corrected archive (1), or adaptive selector (4). A focused run of those exact four files passed 17/17, zero failures or skips (7.848s). Combined unique monitor count at this source checkpoint is **1,461** across the full prior discovery run and later focused checks; four optional skips from the full run. The new adaptive selector is documented separately, with no live admission. This is not a single 1,461-test simultaneous rerun.
