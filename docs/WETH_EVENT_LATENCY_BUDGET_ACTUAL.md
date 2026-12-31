# Actual historical event-arrival budget: narrow WETH/USDC research scope

This is a **retrospective** filter of the actual archived 14-pool dedicated WSS capture, not a newly executed two-pool experiment. The source capture ran 117.080 seconds, with 570 unique eligible heads and 569 observed successor-bounded intervals. The terminal head is right-censored. The two frozen standard Uniswap V3 WETH/native-USDC pools, fees 100/500 pips, are `0xb4cb800910b228ed3d0834cf79d697127bbb00e5` and `0xd0b53d9277642d899df5c87a3966a349a798f224`.

| Actual receiver observation | Count / duration |
|---|---:|
| Successor-bounded heads | 569 |
| Both scoped addresses excluded by reconstructed header bloom | 451 (79.26%) |
| Possible bloom membership | 118 |
| Observed nonempty scoped heads | 113 |
| Scoped logs in bounded intervals | 170 (149 Swap, 21 other) |
| Heads with Swap | 106 |
| Heads with other events | 11 (102 heads entirely Swap-only) |
| First retained log after matching head, median / p95 | 4 / 18 ms |
| Last retained log after matching head, median / p95 | 4 / 32 ms |
| Remaining interval after last retained log, min / median / p95 / max | 61 / 190 / 240 / 304 ms |

The matching header and log must both have arrived before any shadow calculation. All 113 nonempty intervals had their last retained log before the next observed head. Header-bound bloom exclusion does not prove the pool state remained unchanged; it simply lets us screen addresses for a given observed header. We did not skip actual reads in this retrospective analysis. A positive bloom is not proof that a matching event exists, and no log set completeness is established.

| Assumed fixed processing after last retained log | Fits strictly before next observed head |
|---:|---:|
| 25 ms | 113 / 113 |
| 50 ms | 113 / 113 |
| 100 ms | 106 / 113 |
| 150 ms | 101 / 113 |
| 200 ms | 36 / 113 |
| 290.234 ms | 2 / 113 |

The last value is the prior distinct actual three-attempt live aggregate acquisition median (not a stopwatch measurement of this WETH scope); its local CPU arithmetic median was 1.437 ms, and all six resulting quote rows had already been superseded by a more recent observed head. The table above is a counterfactual budget, not live feasibility: the receiver cannot know in real time that it saw the last log or the next head time. A 25ms hypothetical does not mean state synchronization and provenance validation can be completed in 25ms.

## Engineering decision

Prioritize a bounded provisional event-driven state shadow. Retain verified anchor state, exact source-specific deltas, event/head order and reorg invalidation; report preliminary calculations separately from candidate-admissible evidence. Validate later against independently acquired exact-hash state, without smuggling later state into earlier decisions. Unknown event shapes, missing ticks, fee changes or gaps must withhold or invalidate. Existing delta proof is narrower than this two-pool scope. The two-pool historical aggregate parity and prospective fresh-head timing study establish different gates; one cannot replace the other. A production-quality same-head proof would need complete receipt/state evidence, source-semantic transitions and explicit reorg handling; current observed remote multi-stage acquisition is slower than the usual head interval. No trading, current net opportunity or inclusion probability follows.

Reproduce from existing actual archives:

```
node monitor/v3-weth-stream-latency-budget.mjs
node --test monitor/test/v3-weth-stream-latency-budget.test.mjs
```

Three tests passed. The module verifies compressed and decoded source digest, calls the archived stream verifier, reconstructs each relevant header's bloom and preserves source trial and counterfactual labels. No new RPC activity.
