# Frozen receipt-pattern census and deterministic controls: actual results

**No qualifying candidate patterns** in the fixed 10-block, 24-key scope. This is a scoped receipt-pattern observation, not a finding that Base had no arbitrage opportunities.

The predeclared cohort was the first ten exact contiguous historical WSS heads, blocks 77,428,676–77,428,685. The 31/31 read-only study independently replays the 10 header reconstructions and receipt-content commitments (roots, blooms, gas and ordering); the RPC-provided transaction-hash lists were not independently verified against transaction tries. There were 389 receipts and 1,303 emitted logs. The pool-key registry was identified later and is not historical venue/token identity proof. No quote, trace, transaction replay, trade or later block substitution was used.

## Fixed denominators and observed categories

- **N = 369 nondeposit receipts** (311 successful + 58 reverted), with another 20 deposits excluded.
- **P = 0 qualifying pattern receipts**, out of both 369 nondeposit receipts and 311 successful nondeposit receipts. The frozen rule requires at least two recognized canonical directional scoped Swap shapes across at least two different exact pool keys in one successful nondeposit receipt.
- Eight recognized canonical directional shapes, in eight different successful nondeposit receipts, one per receipt. Zero repeated-single-key multi-shape receipts; zero canonical nondirectional-only successful receipts; zero unrecognized scoped Swap shapes.
- 176 receipts emitted no logs. Another 205 emitted logs but none at a frozen pool key. The eight remaining receipts had frozen-key logs. The 1,303 emitted logs contain eight frozen-key logs; 18 watched-address logs including ten unselected V4 manager logs, and 1,295 outside-frozen-key logs (the ten manager logs are included in the latter). Nine successful receipts had unselected manager logs and 213 successful receipts had outside-frozen-key logs. These overlapping categories are not opportunity labels.
- Among successful nondeposit receipts, **303** had zero recognized canonical scoped Swap shapes. Select the first five by deterministic rank per block: **50** controls. Among the **58** reverted nondeposit receipts, select the same first-five rule: **42** controls. All 92 selected control transaction hashes are distinct. These are scoped pattern-negative and reverted controls, not independently adjudicated economic negatives.

| Block | All receipts | Deposits | N | Successful N | Reverted N | P | Canonical-zero success pool | Selected success controls | Selected revert controls | Directional shapes |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 77,428,676 | 49 | 2 | 47 | 37 | 10 | 0 | 36 | 5 | 5 | 1 |
| 77,428,677 | 58 | 2 | 56 | 44 | 12 | 0 | 41 | 5 | 5 | 3 |
| 77,428,678 | 44 | 2 | 42 | 35 | 7 | 0 | 35 | 5 | 5 | 0 |
| 77,428,679 | 33 | 2 | 31 | 26 | 5 | 0 | 26 | 5 | 5 | 0 |
| 77,428,680 | 35 | 2 | 33 | 29 | 4 | 0 | 29 | 5 | 4 | 0 |
| 77,428,681 | 30 | 2 | 28 | 25 | 3 | 0 | 24 | 5 | 3 | 1 |
| 77,428,682 | 39 | 2 | 37 | 30 | 7 | 0 | 29 | 5 | 5 | 1 |
| 77,428,683 | 41 | 2 | 39 | 34 | 5 | 0 | 34 | 5 | 5 | 0 |
| 77,428,684 | 24 | 2 | 22 | 21 | 1 | 0 | 20 | 5 | 1 | 1 |
| 77,428,685 | 36 | 2 | 34 | 30 | 4 | 0 | 29 | 5 | 4 | 1 |
| **Total** | **389** | **20** | **369** | **311** | **58** | **0** | **303** | **50** | **42** | **8** |

Ranking is ascending SHA-256 of UTF-8 `cohort-v1|<lowercase transaction hash>`, then transaction hash as deterministic tie-break. Use all eligible controls if fewer than five per block.

## Reproduce the complete dataset without network

`node monitor/base-receipt-census-controls.mjs > census-controls.json` reconstructs every receipt classification, per-key directional counts, reason codes, all sampled control hashes/ranks, and the fixed block/aggregate counts after exact frozen archive replay. `node --test monitor/test/base-receipt-census-controls.test.mjs` includes synthetic fixture controls/mismatch tests and exact real denominators, independent SHA-rank control verification and dataset digest.

Pre-acquisition rule/source SHA-256: `e35d39c9f0e90f3d61b711528775dd1af36759694b7e3a6b4009a427aa5a15ec`. Only the complete real archive pins were activated after actual archive replay. Pinned classifier source SHA-256: `8f5a69b9a6a5384c8140aea4fa687f42b350862cd05fca7ef8993181b260bef0`.

| Input archive part | SHA-256 |
|---|---|
| Manifest | `9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5` |
| Result gzip | `dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d` |
| Result decompressed | `9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487` |
| Journal gzip | `d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23` |
| Journal decompressed | `38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232` |
| Reproduced dataset JSON | `e2606adbd83da34150cdd9b364c8cbd59228e31e7dc00d0504d2abf21bcd762e` |

This fixes a reproducible scope and control denominator; it does **not** establish an actual net-positive eligible opportunity denominator, actual net-positive count, market-wide recall, missed profitable opportunities or all-in profitability. These remain unknown, not zero. No broader block range, relaxed criterion, later token identity or fabricated economic label was used to replace this zero-pattern result.
