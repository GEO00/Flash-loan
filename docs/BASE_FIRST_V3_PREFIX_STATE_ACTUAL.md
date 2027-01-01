# Actual first-candidate V3 endpoint state comparison

The frozen 19-origin historical read-only study completed 19/19 at 2027-01-01 01:14:59.518–01:15:25.379 UTC (25.861 seconds, minimum completion-to-next-start pacing 1,208 ms). No retry, fallback, signing, wallet or transaction. All four canonical header comparisons passed. Each getter used its precise EIP-1898 historical block-hash object, with `requireCanonical:true`.

Original [transaction](https://basescan.org/tx/0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891), block 77428676 index47/log84, V3 pool `0xe1bfc5ada1125718b53b2affc638ba9981f6070f`, source fee tier 500 pips and tick spacing 10. These are prior verified source/runtime observations; not new discoveries from the endpoint reads.

## Exact observed endpoint values

| Getter | Parent block 77428675 | Event block 77428676 |
| --- | --- | --- |
| sqrtPriceX96 | 21826880832565971565395 | 21863430750007020914836 |
| Tick | −302110 | −302076 |
| Active liquidity | 3247963796927878 | 3247963796927878 |
| Observation index | 246 | 247 |
| Observations cardinality/current next | 334 / 334 | 334 / 334 |
| feeProtocol packed byte | 68 | 68 |
| Unlocked | true | true |
| Bitmap word −119 | 11417981541647679048466287755595961091095527424 | Same |
| Bitmap word −118 | 52656145834278593348959013841835216159447547700274555627155554304 | Same |

The packed feeProtocol byte 68 is hexadecimal 0x44; it is distinct from the 500-pip swap fee tier. The observed bitmap and tick getters agree on **all three** required uninitialized ticks: −302100 (word−119, bit254), −302090 (word−119, bit255), and −302080 (word−118, bit0). At both endpoints, every retained ancillary field in those tick tuples was zero and initialized false. Both bitmap words were equal across endpoints.

The parent price equals the upper integer of the earlier conditional inverse interval [21826880832565971565394, 21826880832565971565395], without selecting a new interval from this result. Parent tick/liquidity match the previous conditional branch; the event-end price, liquidity and tick match the actual committed Swap tuple 3/3. Actual emitted amounts are −19709117344370735360 raw AXIS and +1499117 raw USDC. The preceding root-verified receipt history contains no other log from this exact V3 pool in the event block. The frozen projector therefore returns `branchEndpointCompatible:true`. That is actual endpoint corroboration of the previously declared branch, not a complete storage proof, transaction prestate, full invocation mode, token balance or settlement proof. Only two bitmap words and three ticks are observed, not the complete bitmap or tick set.

The preceding V4 event in the same block was independently observed in the [receipt-prefix projection](BASE_CANDIDATE_PREFIX_OBSERVATIONS_ACTUAL.md). Receipt log emission order is not the invocation stack or proof of actual financing; notably, V4's target log index80 precedes V3's target log index84. No reordering or claiming trade execution from that observation.

## Independently recalculated forward arithmetic

Two independent offline reviewers used the actual parent price, bitmap and liquidity, not a fitted price. Both ordinary exact-input and exact-output modes reproduce the same amounts and terminal tuple under the observed conditional path.

| Step | Boundary/terminal price | Net USDC raw input | Fee raw | Gross raw input | AXIS raw output |
| --- | ---: | ---: | ---: | ---: | ---: |
| First mandatory uninitialized word boundary −302090 | 21847741569485378063081 | 855188 | 428 | 855616 | 11256987458951129281 |
| Second step, stops before initialized tick −301920 (word−118/bit16) | 21863430750007020914836 | 643179 | 322 | 643501 | 8452129885419606079 |
| Total | | 1498367 | 750 | 1499117 | 19709117344370735360 |

All numerical differences with observed gross input, output and terminal tuple are zero. In the exact V3 source math the token1-to-token0 direction uses the high feeProtocol nibble, observed 4 at each block endpoint. Conditional integer fee allocation gives protocol floor(428/4)+floor(322/4)=187 raw USDC and LP 563. This splits, not adds to, the 750 total fee. It is source-conditional modeled fee allocation, not an observed payout or proven transaction-level fee state. No initialized crossing, complete bitmap coverage, invocation mode, real token settlement or profitability is established.

## Reproduction

Frozen [protocol](BASE_FIRST_V3_PREFIX_STATE_PROTOCOL.md); actual raw/gzip result and journal retained under `docs/evidence/base-2027-01-01-first-v3-prefix-state-*`. Both gzip archives decompress consistently, and raw/decompressed archives and lock were checked for configured credential absence. Permanent attempt marker retained; no re-acquisition.

```sh
node monitor/base-first-v3-prefix-state-runner.mjs --replay \
  5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02 \
  c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690 \
  aeb698a92eb38ba14c0aaa47c7fa9dd174f52ee80ea5e1817d06c3eab3741466 \
  c38ffec519b396af85d9d956540b2f3f0b835d16570d969bd1a9ab9065badd24
node --test monitor/test/base-first-v3-prefix-state{,-runner,-actual}.test.mjs
```

The exact preflight 13/13 offline checks passed in the recovered checkout, and the new actual archive regression passed 1/1. The three sets of software checks do not imply additional actual transactions. The observed route is not admitted for live or local execution on the strength of endpoint evidence alone.
