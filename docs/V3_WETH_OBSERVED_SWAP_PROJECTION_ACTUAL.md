# Actual stream, offline provisional event projection

The [actual prospective state-only timing archive](V3_WETH_ADAPTIVE_SHADOW_TIMING_ACTUAL.md) demonstrated that all three remote getter waves were stale before phase B. We now independently replay that exact real provider stream, consuming ordered observed head/log messages only. A canonical directional Swap layout supplies a provisional **post-event** spot tuple (sqrt price, tick, active liquidity) for the fixed Uniswap fee100/500 addresses, independently of later RPC results. The reducer requires an observed matching reconstructed head, validates ABI and bloom evidence, rejects conflicting orders/removals/gaps/reorgs, and clears provisional observations on a later head, unmodeled event for that pool, replacement or transport stop. It does not reconstruct unknown tick liquidity or assert completeness/current state, and outputs no amount quotes.

| Actual archived observation | Count / time |
|---|---:|
| Heads / logs | 573 / 59 |
| Directional post-tuples | 53 (fee100 30, fee500 23) |
| Other/unmodeled layouts | 6 |
| Directional observations invalidated by a later event/head/close | 53/53 |
| Retrospective time to next observed head after matched event | min107 / median188 / max238ms |
| Independent later exact same-hash phase-A fee100 checks, applicable | 3/3 exact price/tick/liquidity |
| Fee500 getter comparisons without a matched observed swap on that head | 3 unavailable, not mismatches |

On one loaded offline reducer run, median local processing was **1.057ms**, max3.272ms for 59 log calls (including ABI checks, header and bloom validation); this varies with execution environment, excludes archive loading/network and is **not** a measured live end-to-end latency. The 188ms counterfactual window is known only after seeing the next retained head, not a prospective guarantee. Later exact same-hash getter comparison is a separate retrospective corroboration, not input to the provisional computation. Both source completeness and full tick state are unknown; no candidate/amount/profit inference is permitted. Even perfect spot parity on three heads cannot prove all events were delivered or all relevant storage updated.

This supports a next experiment: a provisional spot/delta shadow lane operating immediately on ordered head/log events, with independent exact state checkpoint reconciliation and explicit missed/gap categories. Never rebind later source data to claim a decision known earlier. A complete, independently reconciled amount-state model with source-specific fee and tick logic is required for pricing; fee500 full adjacent bitmap verification is currently missing. The user has not authorized actual live trading.

```
node monitor/v3-weth-observed-swap-projection.mjs
node --test monitor/test/v3-weth-observed-swap-projection.test.mjs
```

Four tests passed independently; a separate raw archive decode also reproduced counts, timing and three exact getter comparisons. No new acquisition or trades were performed.
