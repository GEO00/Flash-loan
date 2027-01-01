# First AXIS/USDC Uniswap V3 emitted-prefix endpoint state protocol

**Proposed, not acquired.** This is a fixed, no-transaction research protocol. Existing actual archives supply the only current observations. The new getter values in tests are synthetic fixtures. No claim of historical or current executable profit is made.

## Question and prior evidence

The first identified candidate is receipt block 77,428,676, transaction index 47, transaction hash `0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891`. Its root-verified receipt block contains exactly one emitted event from V3 pool `0xe1bfc5ada1125718b53b2affc638ba9981f6070f`: Swap at log 84, no earlier or later event at that address. This is prior emitted event evidence, not proof of no intervening storage writes or independently verified transaction body identity. Prior historical identity and hooked nominal archives already verified pool/factory registration, code/source reference, fee 500 pips, spacing 10 and parent/event code comparisons; do not reacquire those getters or quotes. The module replays the two prior root-bound receipt/endpoint studies, pinned archive digests, exact older identity source, and independently reconstructs both prior header hashes.

The existing conditional inversion requires starting sqrtPriceX96 in [21826880832565971565394, 21826880832565971565395], starting tick −302110, unchanged active liquidity 3247963796927878 and mandatory bitmap-word boundary −302090. It requires uninitialized ticks −302100, −302090 and −302080. Both exact-input and exact-output conditional arithmetic can reproduce the observed two-step final tuple, not prove the historical mode. No new quoted or executable route is needed to check the narrower endpoint hypothesis.

## Frozen transport plan

Window 2027-01-01 01:10–01:40 UTC; at most 19 sequential read-only origins, 1200 ms pacing (1190 ms minimum), 12-second per origin timeout, 240-second total cap, one attempt only. Canonical dedicated Base Mainnet HTTPS; no fallback, redirects, batches, retries, dynamic selectors, transaction execution, logs or traces. Existing archived code/quote/receipt content reused. Source module has no live transport. Independent transport review and exact manifest hash approval are prerequisites for any new acquisition.

| Role | Count | Method/anchor |
|---|---:|---|
| Chain | 1 | eth_chainId exactly 8453 |
| Headers before and after | 4 | eth_getBlockByNumber exact parent/event numbers, false transaction-body parameter |
| slot0 | 2 | pool getter |
| liquidity | 2 | pool getter |
| tickBitmap(int16) | 4 | signed −119, −118 at each anchor |
| ticks(int24) | 6 | signed −302100, −302090, −302080 at each anchor |

Parent block 77,428,675 (0x49d77c3), hash `0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980`. Event block 77,428,676 (0x49d77c4), hash `0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1`. Every eth_call uses EIP-1898 exact `{blockHash, requireCanonical:true}` and the fixed pool only; fail closed on provider unsupported error, no numeric fallback. Both headers must match prior exact archived header content and locally reconstructed hash; verify both again at completion. Header rechecks do not verify the getter values through state-root proofs.

The selected tick positions are word −119 bits 254 and 255, word −118 bit 0, using signed floor compression with tick spacing 10. The tick records independently check initialized boolean, gross/net liquidity and bitmap consistency. These are precisely the three positions the existing conditional arithmetic assumed absent, not a search selected after observing the endpoint. The 19-origin sequence is frozen in `docs/evidence/base-2027-01-01-first-v3-prefix-state-manifest.json`.

## Offline projector

Verify all exact schedule IDs, parameters, bounded result lengths, chronological pacing, canonical ABI roundtrip (including signed words/ticks), timestamps, endpoint prior header identity, source pins, tick/bitmap consistency and the actual prior emitted Swap tuple. Retain partial journal on a failed read; withhold the projection before complete final rechecks. Provider error details are discarded in favor of a safe terminal status. A completed endpoint observation can legitimately contradict the conditional two-step branch; record the read values and mark compatibility false. Explicitly require parent price interval and tick, parent liquidity, event-end price/liquidity/tick agreement with the emitted tuple, equal complete selected bitmap words at the two endpoints and all three selected ticks uninitialized at both ends. This conservative branch check does not select any alternative path if it fails.

The actual getter evidence, if gathered, is only provider-returned selected block-end data. Even full agreement with the conditional arithmetic and root-verified emitted history is not a storage proof, complete tick bitmap inventory, all unlogged changes ruled out, independent historical transaction prestate, proof of actual swap mode, token balances, transfer behavior, hook state, settlement, or net profit. No execution, candidate eligibility, or current status is admitted. The original hooked V4 leg is untouched.

## Repeatability

Generate manifest with `node --input-type=module -e "import {buildManifest,bytes} from './monitor/base-first-v3-prefix-state.mjs'; process.stdout.write(bytes(buildManifest()))"`. Compare exact retained bytes before any separately reviewed transport run. Offline test: `node --test monitor/test/base-first-v3-prefix-state.test.mjs`. Fixture-derived endpoint values deliberately match the arithmetic branch; this tests projector bookkeeping, not market evidence. Mutation tests exercise wrong signed scope/params, invalid header or ABI, partial journal, unsafe RPC responses, pacing violations, changed price/bitmap, initialized bit and contradictory tick getter. No network was used to prepare or test this protocol.
