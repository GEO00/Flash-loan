# Eight additional common-tier V3 pool states (offline preflight plan)

The reviewed 12-pool topology includes four WETH/native-USDC pools with retained same-block state evidence and eight additional cbBTC pools (WETH/cbBTC and USDC/cbBTC; both Uni/Pancake at 100/500 fee pips). Selection is topology only, not price/profit/liquidity. The proposed new cohort is fixed at historical block 77474371, exact hash `0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723`.

## Direct acquisition budget

| Work | Preflight | Independent state |
|---|---:|---:|
| Chain and number/header recheck | 3 | 3 |
| Three token decimals and Aave fee | 4 | 4 |
| Two distinct lens runtime code and four venue/fee spacing | 6 | 6 |
| Eight pool registrations and code reads | 16 | 16 |
| Eight getter bundles (factory, tokens, fee, spacing, slot0, liquidity) and four LM getters | 60 | 60 |
| Three bitmap words + three lens calls per accepted pool | 0 | up to 48 |
| **Maximum** | **89** | **137** |

Direct mode is preferred here until same-block aggregate vs independent direct parity is established for this broader mixed-pair scope. Deduplication avoids repeated token/lens/spacing reads. Total bound 226 origin reads, 520ms post-completion sleep, required observed minimum gap 500ms, 600kB maximum per response, 12s timeout, zero retries. A real run must stop on provider transport failure, preserve partial records, and never extend the declared cohort. No arbitrary targets, raw commands, live trading or current-state output.

Stage 1 reads only identity, slot and liquidity at the pinned block. It does not assume any positive/nonzero liquidity. Stage 2 derives per-pool word center from independently observed slot0 and spacing and freezes adjacent words before requesting any bitmap/lens reads. All eight remain in the coverage denominator, including unavailable pools; a failed/uncovered preflight pool has null snapshot and no extra word reads. Independent state rechecks all identities/slot/runtime and verifies complete bitmap words with the existing frozen word validator.

## Outstanding gate

This is an offline plan, not a live acquisition declaration. Bind both exact quote reference source bytes/digest and separate preflight origin bytes/digest before any future authorized run. The planner intentionally returns `quoteSourceSHA256:null` and `networkAuthorized:false`. Synthetic getter fixtures validate schedule, no hidden zeros, withheld/changed snapshots and source/pace scope; no actual new cbBTC state or activity was measured. Any same-block quoter parity, broader quote model and stage-2 pricing approval are separate review gates.

Run `node --test monitor/test/v3-multipool-state-plan.test.mjs`.
