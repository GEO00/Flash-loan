# Actual exploratory all-emitter receipt layout census

The original [fixed 24-pool receipt census](BASE_FIXED_RECEIPT_CENSUS_CONTROLS_ACTUAL.md) remains unchanged. Its predeclared watch set observed zero multi-key pattern receipts. The new separately frozen rule replays the same ten contiguous blocks, 77,428,676–77,428,685, with receipt-content roots, blooms/gas/order verified from the historical archive. It screens the full retained 1,303 emitted logs across all emitters for six strict canonical ABI layouts (standard V2, indexed-address-pair unsigned, standard/extended V3 variants, V4). Opposing nonzero directions and valid fields required; distinct key is emitter for non-V4, manager+pool ID for V4. This is a layout-only exploratory expansion, not a new holdout or proof any emitter belongs to a specific venue, any token identity, or any profitable cycle.

| Actual retained cohort classification | Count |
|---|---:|
| Receipts | 389 |
| Deposits excluded | 20 |
| Reverted nondeposit | 58 |
| Successful nondeposit | 311 |
| All emitted logs | 1303 |
| Plausible recognized directional swap layouts | 74 (55 standard V3, 11 extended uint128 V3, 8 V4) |
| Other / unsupported logs | 1229 (126 topic buckets) |
| Known malformed / nondirectional swap layouts | 0 / 0 |
| Successful nondeposit no directional layout | 248 |
| Successful nondeposit one directional layout | 54 |
| Repeated directional layouts for only one key | 2 |
| Multi-distinct-key candidate-pattern receipts | 7 |

The pre-run rule source SHA `e23e3955950962cc7372d9f495fb5d26e1fd03beff79fed4461424330ffd2cbe` and rule SHA `1bc15cebd9ecc20f05616363b26c6726e6119430aefc28659cbf74b7593d457d` were fixed before inspecting outcomes. The seven retained candidates, not confirmed arbitrages:

| Block | Index | Transaction hash |
|---:|---:|---|
| 77428676 | 47 | `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891` |
| 77428677 | 39 | `0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86` |
| 77428678 | 27 | `0x978bd04bd9da8169c6478f16310fd414aae4d2fbf98f107da851cf4e4330a763` |
| 77428679 | 8 | `0xc28b82c079ce2c996e77a7d5f36aa689f8b684818ac1b86e06bb384da9f33a96` |
| 77428681 | 18 | `0xa938c35d239d2b128dbdd491572bf00bea8a66c056668262f30307cedd57a7fe` |
| 77428684 | 14 | `0x00bcdb591b33f2b8cb5825ffd40f26dd228e3d7e8a876e8411954f865400f20b` |
| 77428684 | 17 | `0x99b8446bc1119a4213cf61ac265faa380e3133c889fdead6e8300b5bd14b9856` |

Every candidate's exact raw topics/data, emitter/key, sign/amount words, log index and provider-reported gas/fee metadata are retained in the replay projection. Transaction-hash lists and fee metadata not independently committed by the receipt-content root remain separately flagged. Raw number cancellation may suggest a candidate chain but does not establish matching token units, ownership, liquidity, transfer settlement, all-in net profit or executable eligibility. A pattern may also be an aggregator, route split, non-cyclic swap, or unrelated logs. Unknown/unsupported event layouts remain counted. No market-wide detection recall, precision, opportunity count or failure rate is inferred. The original 0 fixed-scope result remains valid for its original rule; do not call the 7 a count of missed profitable trades.

```
node monitor/base-broad-receipt-layout-census.mjs
node --test monitor/test/base-broad-receipt-layout-census.test.mjs
```

Four tests passed, with actual prior archive replay, ABI fixture negatives and seven exact transaction IDs. This analysis made no new provider calls or trades.
